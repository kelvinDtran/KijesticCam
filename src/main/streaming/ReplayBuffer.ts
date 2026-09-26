import fs from 'fs'
import path from 'path'
import { BrowserWindow } from 'electron'
import { v4 as uuidv4 } from 'uuid'
import {
  AdvancedSettings,
  VideoSettings,
  AudioSettings,
  IPC,
} from '../../shared/types'
import { EncoderService } from '../encoding/EncoderService'
import { HistoryStore } from '../storage/HistoryStore'
import { buildOutputPaths, getFileSizeBytes, ensureDir } from '../storage/FileManager'
import { logger } from '../logger'

/**
 * ReplayBuffer keeps a rolling window of the last N seconds of recording data.
 *
 * When the user triggers "save replay", it flushes the buffer to a temp file
 * and encodes it to the final output format. This is similar to NVIDIA ShadowPlay
 * or OBS Replay Buffer.
 *
 * Implementation: stores chunks in a circular buffer with timestamps.
 * When save is triggered, the oldest chunks beyond the duration window are dropped,
 * and the remaining chunks are written to a temp file for FFmpeg encoding.
 */
export class ReplayBuffer {
  private chunks: Array<{ data: Buffer; timestamp: number }> = []
  private enabled: boolean = false
  private durationSec: number = 30
  private win: BrowserWindow | null = null
  private video: VideoSettings | null = null
  private audio: AudioSettings | null = null
  private advanced: AdvancedSettings | null = null
  private outputDir: string = ''
  private saving: boolean = false

  setWindow(win: BrowserWindow): void {
    this.win = win
  }

  configure(
    settings: AdvancedSettings,
    video: VideoSettings,
    audio: AudioSettings,
    outputDir: string
  ): void {
    this.enabled = settings.replayBufferEnabled
    this.durationSec = settings.replayBufferDuration
    this.video = video
    this.audio = audio
    this.advanced = settings
    this.outputDir = outputDir

    if (!this.enabled) {
      this.chunks = []
    }
  }

  isEnabled(): boolean {
    return this.enabled
  }

  /** Add a chunk to the rolling buffer. Called from recording chunk handler. */
  addChunk(data: Buffer): void {
    if (!this.enabled) return

    const now = Date.now()
    this.chunks.push({ data, timestamp: now })

    // Evict chunks older than the buffer duration
    const cutoff = now - this.durationSec * 1000
    while (this.chunks.length > 0 && this.chunks[0].timestamp < cutoff) {
      this.chunks.shift()
    }
  }

  /** Save the current replay buffer to a file. */
  async save(): Promise<string | null> {
    if (!this.enabled || this.chunks.length === 0 || !this.video || !this.audio) {
      logger.warn('Replay buffer save requested but buffer is empty or not configured')
      return null
    }

    if (this.saving) {
      logger.warn('Replay buffer save already in progress')
      return null
    }

    this.saving = true
    const replayId = uuidv4()

    try {
      // Build output paths
      const replayDir = path.join(this.outputDir, 'Replays')
      ensureDir(replayDir)

      const paths = buildOutputPaths(
        replayDir,
        'Replay',
        'screen',
        this.video.outputFormat
      )

      // Write all buffered chunks to a temp file
      logger.info(`Saving replay buffer: ${this.chunks.length} chunks, ~${this.durationSec}s`)
      await this.writeChunksToFile(paths.tempFilePath)

      // Transcode
      const hwAccel = EncoderService.selectHwAccel(this.video)
      const approxDurationMs = this.durationSec * 1000

      this.emitStatus('saving')

      await EncoderService.pipeline.transcode({
        inputPath: paths.tempFilePath,
        outputPath: paths.outputFilePath,
        videoSettings: this.video,
        audioSettings: this.audio,
        hwAccel,
        durationMs: approxDurationMs,
        customFfmpegArgs: this.advanced?.customFfmpegArgs,
      })

      // Add to history
      try {
        const info = await EncoderService.pipeline.getVideoInfo(paths.outputFilePath)
        const fileSize = await getFileSizeBytes(paths.outputFilePath)

        HistoryStore.add({
          id: replayId,
          fileName: paths.outputFileName,
          filePath: paths.outputFilePath,
          duration: info.duration,
          fileSize,
          resolution: `${info.width}x${info.height}`,
          codec: info.codec,
          frameRate: this.video.frameRate,
          sourceName: 'Replay Buffer',
          recordedAt: Date.now(),
        })
      } catch (err) {
        logger.warn(`Could not read replay file info: ${err}`)
      }

      // Clean up temp
      await EncoderService.pipeline.cleanupTemp(paths.tempFilePath)

      this.emitStatus('saved')
      logger.info(`Replay saved: ${paths.outputFileName}`)

      return paths.outputFilePath
    } catch (err) {
      logger.error(`Replay buffer save failed: ${err}`)
      this.emitStatus('error')
      return null
    } finally {
      this.saving = false
    }
  }

  clear(): void {
    this.chunks = []
  }

  getBufferDurationSec(): number {
    if (this.chunks.length === 0) return 0
    const oldest = this.chunks[0].timestamp
    const newest = this.chunks[this.chunks.length - 1].timestamp
    return (newest - oldest) / 1000
  }

  private async writeChunksToFile(filePath: string): Promise<void> {
    const dir = path.dirname(filePath)
    ensureDir(dir)

    return new Promise((resolve, reject) => {
      const stream = fs.createWriteStream(filePath)
      stream.on('error', reject)

      for (const chunk of this.chunks) {
        stream.write(chunk.data)
      }

      stream.end(() => resolve())
    })
  }

  private emitStatus(status: 'saving' | 'saved' | 'error'): void {
    if (!this.win || this.win.isDestroyed()) return
    this.win.webContents.send(IPC.REPLAY_STATUS, { status })
  }
}
