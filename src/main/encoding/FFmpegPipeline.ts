import ffmpeg from 'fluent-ffmpeg'
import ffprobeInstaller from '@ffprobe-installer/ffprobe'
import path from 'path'
import fs from 'fs'
import { VideoSettings, AudioSettings } from '../../shared/types'
import { buildTranscodeArgs, getEncoderParams } from './presets'
import { logger } from '../logger'

export interface TranscodeOptions {
  inputPath: string
  outputPath: string
  videoSettings: VideoSettings
  audioSettings?: AudioSettings
  hwAccel: 'nvenc' | 'qsv' | 'amf' | 'none'
  durationMs?: number
  customFfmpegArgs?: string
  onProgress?: (percent: number) => void
}

/**
 * Re-encode a captured WebM file into the target format using FFmpeg.
 *
 * Now supports:
 * - Rate control modes: CRF (quality), CBR, VBR
 * - Custom bitrate targets and ceilings
 * - Keyframe interval, B-frames, encoder profiles
 * - Output resolution downscaling
 * - Audio sample rate and channel configuration
 * - All output formats: MP4, MKV, FLV, MOV, TS, AVI, WebM
 * - Custom FFmpeg arguments
 */
export class FFmpegPipeline {
  constructor(private ffmpegBinaryPath: string) {
    ffmpeg.setFfmpegPath(ffmpegBinaryPath)
    ffmpeg.setFfprobePath(ffprobeInstaller.path)
    logger.info(`FFprobe path: ${ffprobeInstaller.path}`)
  }

  transcode(options: TranscodeOptions): Promise<void> {
    return new Promise((resolve, reject) => {
      const {
        inputPath,
        outputPath,
        videoSettings,
        audioSettings,
        hwAccel,
        durationMs,
        customFfmpegArgs,
        onProgress,
      } = options
      const params = getEncoderParams(videoSettings, hwAccel)
      const totalSecs = durationMs ? durationMs / 1000 : 0

      // Build audio settings with fallback defaults
      const audio = audioSettings ?? {
        audioBitrate: '192' as const,
        sampleRate: 48000 as const,
        channels: 'stereo' as const,
        systemAudioEnabled: true,
        microphoneEnabled: false,
        systemAudioGain: 1.0,
        microphoneGain: 1.0,
        microphoneDeviceId: null,
      }

      const transcodeArgs = buildTranscodeArgs(videoSettings, audio, hwAccel, customFfmpegArgs)

      logger.info(`Transcoding: ${path.basename(inputPath)} → ${path.basename(outputPath)}`)
      logger.debug(`Encoder: ${params.videoCodec} rateControl=${videoSettings.rateControl} ` +
        `bitrate=${videoSettings.videoBitrate}k preset=${params.preset}`)

      let timeoutHandle: ReturnType<typeof setTimeout> | null = null
      const cmd = ffmpeg(inputPath)
        .inputOptions(['-fflags', '+genpts+discardcorrupt'])
        .videoCodec(params.videoCodec)
        .outputOptions(transcodeArgs)
        .output(outputPath)
        .on('start', (cmdLine) => {
          logger.debug(`FFmpeg cmd: ${cmdLine}`)
          const timeoutMs = Math.max(5 * 60_000, (totalSecs / 30) * 10 * 60_000)
          timeoutHandle = setTimeout(() => {
            logger.error(`FFmpeg timed out after ${Math.round(timeoutMs / 1000)}s`)
            cmd.kill('SIGKILL')
            reject(new Error('FFmpeg encoding timed out'))
          }, timeoutMs)
        })
        .on('progress', (progress) => {
          if (!onProgress) return
          let pct = progress.percent
          if ((!pct || isNaN(pct)) && totalSecs > 0 && progress.timemark) {
            const parts = progress.timemark.split(':')
            const secs = +parts[0] * 3600 + +parts[1] * 60 + parseFloat(parts[2] ?? '0')
            pct = Math.min((secs / totalSecs) * 100, 99)
          }
          if (pct && !isNaN(pct)) {
            onProgress(Math.min(pct, 100))
          }
        })
        .on('end', () => {
          if (timeoutHandle) clearTimeout(timeoutHandle)
          logger.info(`Transcode complete: ${path.basename(outputPath)}`)
          resolve()
        })
        .on('error', (err) => {
          if (timeoutHandle) clearTimeout(timeoutHandle)
          logger.error(`FFmpeg error: ${err.message}`)
          reject(err)
        })

      cmd.run()
    })
  }

  /**
   * Copy the WebM file directly without re-encoding (fastest, no quality loss,
   * but stays as WebM). Used as fallback when encoding fails.
   */
  copyToMkv(inputPath: string, outputPath: string): Promise<void> {
    return new Promise((resolve, reject) => {
      ffmpeg(inputPath)
        .videoCodec('copy')
        .audioCodec('copy')
        .output(outputPath)
        .on('end', resolve)
        .on('error', reject)
        .run()
    })
  }

  /**
   * Probe a file to get duration, codec, resolution info.
   */
  probe(filePath: string): Promise<ffmpeg.FfprobeData> {
    return new Promise((resolve, reject) => {
      ffmpeg.ffprobe(filePath, (err, data) => {
        if (err) reject(err)
        else resolve(data)
      })
    })
  }

  async getVideoInfo(filePath: string): Promise<{ duration: number; width: number; height: number; codec: string }> {
    const data = await this.probe(filePath)
    const videoStream = data.streams.find((s) => s.codec_type === 'video')
    return {
      duration: data.format.duration ?? 0,
      width: videoStream?.width ?? 0,
      height: videoStream?.height ?? 0,
      codec: videoStream?.codec_name ?? 'unknown',
    }
  }

  async cleanupTemp(filePath: string): Promise<void> {
    try {
      await fs.promises.unlink(filePath)
      logger.debug(`Deleted temp file: ${filePath}`)
    } catch (err) {
      logger.warn(`Could not delete temp file ${filePath}: ${err}`)
    }
  }
}
