import { ChildProcess, spawn } from 'child_process'
import { BrowserWindow } from 'electron'
import {
  StreamSettings,
  StreamStatus,
  StreamStatusEvent,
  STREAM_PLATFORM_URLS,
  IPC,
  RESOLUTION_MAP,
} from '../../shared/types'
import { EncoderService } from '../encoding/EncoderService'
import { getEncoderParams } from '../encoding/presets'
import { logger } from '../logger'

/**
 * StreamingService manages a live RTMP/RTMPS stream via an FFmpeg child process.
 *
 * Architecture:
 * - Renderer captures via MediaRecorder → sends WebM chunks over IPC
 * - StreamingService receives chunks and pipes them to FFmpeg's stdin
 * - FFmpeg re-encodes in real-time and pushes to the RTMP ingest server
 *
 * Supports: Twitch, YouTube, Kick, Facebook, and custom RTMP servers.
 * Features: auto-reconnect, stream delay, separate encoding settings.
 */
export class StreamingService {
  private ffmpegProcess: ChildProcess | null = null
  private win: BrowserWindow | null = null
  private status: StreamStatus = 'idle'
  private settings: StreamSettings | null = null
  private startTime: number = 0
  private reconnectAttempts: number = 0
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null
  private statusInterval: ReturnType<typeof setInterval> | null = null

  setWindow(win: BrowserWindow): void {
    this.win = win
  }

  getStatus(): StreamStatus {
    return this.status
  }

  isActive(): boolean {
    return this.status === 'live' || this.status === 'connecting' || this.status === 'reconnecting'
  }

  start(settings: StreamSettings): void {
    if (this.isActive()) {
      logger.warn('StreamingService.start() called while already active')
      return
    }

    this.settings = settings
    this.reconnectAttempts = 0
    this.startStream()
  }

  stop(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
    if (this.statusInterval) {
      clearInterval(this.statusInterval)
      this.statusInterval = null
    }

    if (this.ffmpegProcess) {
      // Graceful shutdown: close stdin so FFmpeg finishes muxing
      try {
        this.ffmpegProcess.stdin?.end()
      } catch { /* ignore */ }

      // Give FFmpeg 3 seconds to finish, then kill
      const proc = this.ffmpegProcess
      const killTimeout = setTimeout(() => {
        try { proc.kill('SIGKILL') } catch { /* ignore */ }
      }, 3000)

      proc.on('exit', () => clearTimeout(killTimeout))

      this.ffmpegProcess = null
    }

    this.setStatus('idle')
    logger.info('Streaming stopped')
  }

  /** Write a WebM chunk to the FFmpeg stream process stdin. */
  writeChunk(data: Buffer): void {
    if (!this.ffmpegProcess || !this.ffmpegProcess.stdin?.writable) return
    try {
      this.ffmpegProcess.stdin.write(data)
    } catch (err) {
      logger.warn(`Stream chunk write failed: ${err}`)
    }
  }

  private startStream(): void {
    if (!this.settings) return

    this.setStatus('connecting')

    const rtmpUrl = this.buildRtmpUrl(this.settings)
    const args = this.buildFfmpegArgs(this.settings, rtmpUrl)

    logger.info(`Starting stream to: ${this.settings.platform} (${this.obscureUrl(rtmpUrl)})`)
    logger.debug(`FFmpeg stream args: ${args.join(' ')}`)

    const ffmpegPath = EncoderService.getFfmpegPath()
    this.ffmpegProcess = spawn(ffmpegPath, args, {
      stdio: ['pipe', 'pipe', 'pipe'],
    })

    this.ffmpegProcess.stderr?.on('data', (data: Buffer) => {
      const line = data.toString().trim()
      if (line.includes('Output #0')) {
        // Stream started successfully
        this.startTime = Date.now()
        this.reconnectAttempts = 0
        this.setStatus('live')
        this.startStatusUpdates()
        logger.info('Stream is now live')
      }
      // Log FFmpeg stderr for debugging (but not every frame stat)
      if (!line.startsWith('frame=') && !line.startsWith('size=')) {
        logger.debug(`[ffmpeg-stream] ${line}`)
      }
    })

    this.ffmpegProcess.on('error', (err) => {
      logger.error(`FFmpeg stream process error: ${err.message}`)
      this.handleDisconnect()
    })

    this.ffmpegProcess.on('exit', (code) => {
      logger.info(`FFmpeg stream process exited with code ${code}`)
      if (this.status === 'live' || this.status === 'connecting') {
        this.handleDisconnect()
      }
    })

    this.ffmpegProcess.stdin?.on('error', (err) => {
      // Ignore EPIPE — happens when FFmpeg exits before all chunks are written
      if ((err as NodeJS.ErrnoException).code !== 'EPIPE') {
        logger.warn(`Stream stdin error: ${err.message}`)
      }
    })
  }

  private handleDisconnect(): void {
    if (this.statusInterval) {
      clearInterval(this.statusInterval)
      this.statusInterval = null
    }

    if (!this.settings?.autoReconnect) {
      this.setStatus('error', 'Stream disconnected')
      return
    }

    if (this.reconnectAttempts >= (this.settings?.maxReconnectAttempts ?? 10)) {
      this.setStatus('error', 'Max reconnect attempts reached')
      return
    }

    this.reconnectAttempts++
    const delay = (this.settings?.reconnectDelaySeconds ?? 5) * 1000
    this.setStatus('reconnecting', `Reconnecting in ${delay / 1000}s (attempt ${this.reconnectAttempts})`)

    logger.info(`Reconnecting stream in ${delay / 1000}s (attempt ${this.reconnectAttempts})`)

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null
      this.startStream()
    }, delay)
  }

  private buildRtmpUrl(settings: StreamSettings): string {
    const baseUrl = settings.platform === 'custom'
      ? settings.serverUrl
      : STREAM_PLATFORM_URLS[settings.platform]

    if (!baseUrl) {
      throw new Error(`No server URL configured for platform: ${settings.platform}`)
    }

    return `${baseUrl}/${settings.streamKey}`
  }

  private buildFfmpegArgs(settings: StreamSettings, rtmpUrl: string): string[] {
    const hwAccel = settings.hardwareAcceleration
      ? EncoderService.selectHwAccel({
          codec: settings.codec,
          hardwareAcceleration: true,
          qualityPreset: 'balanced',
          frameRate: settings.frameRate,
          outputFormat: 'mp4',
          outputResolution: 'source',
          customWidth: 1920,
          customHeight: 1080,
          rateControl: 'cbr',
          videoBitrate: settings.videoBitrate,
          maxBitrate: settings.videoBitrate,
          keyframeInterval: settings.keyframeInterval,
          bFrames: 0,
          encoderProfile: settings.encoderProfile,
        })
      : 'none'

    const params = getEncoderParams(
      {
        codec: settings.codec,
        qualityPreset: 'balanced',
        frameRate: settings.frameRate,
        hardwareAcceleration: settings.hardwareAcceleration,
        outputFormat: 'flv',
        outputResolution: settings.outputResolution,
        customWidth: settings.customWidth,
        customHeight: settings.customHeight,
        rateControl: 'cbr',
        videoBitrate: settings.videoBitrate,
        maxBitrate: settings.videoBitrate,
        keyframeInterval: settings.keyframeInterval,
        bFrames: 0,
        encoderProfile: settings.encoderProfile,
      },
      hwAccel
    )

    const args: string[] = [
      // Input: piped WebM from MediaRecorder
      '-f', 'webm',
      '-fflags', '+genpts+discardcorrupt',
      '-i', 'pipe:0',

      // Video codec
      '-c:v', params.videoCodec,

      // CBR for streaming (required by most ingest servers)
      '-b:v', `${settings.videoBitrate}k`,
      '-maxrate', `${settings.videoBitrate}k`,
      '-bufsize', `${settings.videoBitrate * 2}k`,

      // Preset
      '-preset', params.preset,
      '-pix_fmt', params.pixelFormat,

      // Frame rate
      '-r', String(settings.frameRate),

      // Keyframe interval (critical for streaming — most platforms require 2s)
      '-g', String(settings.keyframeInterval * settings.frameRate),
      '-keyint_min', String(settings.keyframeInterval * settings.frameRate),

      // No B-frames for low-latency streaming
      '-bf', '0',

      // Encoder profile
      '-profile:v', settings.encoderProfile,

      // Audio
      '-c:a', 'aac',
      '-b:a', `${settings.audioBitrate}k`,
      '-ar', '44100',
      '-ac', '2',
    ]

    // Resolution scaling for stream
    if (settings.outputResolution !== 'source') {
      let targetW: number
      let targetH: number
      if (settings.outputResolution === 'custom') {
        targetW = settings.customWidth
        targetH = settings.customHeight
      } else {
        const res = RESOLUTION_MAP[settings.outputResolution]
        targetW = res.width
        targetH = res.height
      }
      args.push('-vf', `scale=${targetW}:-2:flags=lanczos`)
    }

    // Stream delay (adds a buffer)
    if (settings.streamDelay > 0) {
      args.push('-muxdelay', String(settings.streamDelay))
    }

    // Output format: FLV for RTMP, MPEGTS for SRT
    args.push('-f', 'flv')
    args.push(rtmpUrl)

    return args
  }

  private startStatusUpdates(): void {
    if (this.statusInterval) clearInterval(this.statusInterval)
    this.statusInterval = setInterval(() => {
      if (this.status === 'live') {
        this.emitStatusEvent({
          status: 'live',
          durationSec: (Date.now() - this.startTime) / 1000,
        })
      }
    }, 1000)
  }

  private setStatus(status: StreamStatus, message?: string): void {
    this.status = status
    this.emitStatusEvent({ status, message })
  }

  private emitStatusEvent(event: StreamStatusEvent): void {
    if (!this.win || this.win.isDestroyed()) return
    this.win.webContents.send(IPC.STREAM_STATUS, event)
  }

  private obscureUrl(url: string): string {
    // Hide the stream key in logs
    const parts = url.split('/')
    if (parts.length > 1) {
      const key = parts[parts.length - 1]
      if (key.length > 6) {
        parts[parts.length - 1] = key.slice(0, 3) + '***'
      }
    }
    return parts.join('/')
  }
}
