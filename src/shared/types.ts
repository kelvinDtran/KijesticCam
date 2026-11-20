// ─── Source Types ────────────────────────────────────────────────────────────

export type CaptureSourceType = 'screen' | 'window'

export interface CaptureSource {
  id: string
  name: string
  type: CaptureSourceType
  thumbnailDataUrl?: string
  displayId?: number
  appIcon?: string
}

export interface AudioDevice {
  deviceId: string
  label: string
  kind: 'audioinput' | 'audiooutput'
}

// ─── Recording Types ──────────────────────────────────────────────────────────

export type RecordingStatus = 'idle' | 'countdown' | 'recording' | 'paused' | 'stopping' | 'encoding'

export type VideoCodec = 'h264' | 'h265' | 'av1'
export type QualityPreset = 'efficiency' | 'balanced' | 'quality'
export type FrameRate = 30 | 60 | 120 | 144

export type OutputFormat = 'mp4' | 'mkv' | 'flv' | 'mov' | 'ts' | 'avi' | 'webm'
export type OutputResolution = 'source' | '4k' | '1440p' | '1080p' | '720p' | '480p' | 'custom'
export type RateControl = 'quality' | 'cbr' | 'vbr'
export type AudioBitrate = '64' | '96' | '128' | '160' | '192' | '256' | '320'
export type AudioSampleRate = 44100 | 48000
export type AudioChannels = 'mono' | 'stereo'
export type EncoderProfile = 'baseline' | 'main' | 'high'
export type ColorSpace = 'bt601' | 'bt709'
export type ColorRange = 'partial' | 'full'
export type ProcessPriority = 'normal' | 'high' | 'realtime'

export interface AudioSettings {
  systemAudioEnabled: boolean
  microphoneEnabled: boolean
  systemAudioGain: number  // 0.0 – 2.0
  microphoneGain: number   // 0.0 – 2.0
  microphoneDeviceId: string | null
  audioBitrate: AudioBitrate
  sampleRate: AudioSampleRate
  channels: AudioChannels
}

export interface VideoSettings {
  codec: VideoCodec
  qualityPreset: QualityPreset
  frameRate: FrameRate
  hardwareAcceleration: boolean
  outputFormat: OutputFormat
  outputResolution: OutputResolution
  customWidth: number
  customHeight: number
  rateControl: RateControl
  videoBitrate: number      // kbps, used for CBR/VBR
  maxBitrate: number        // kbps, for VBR ceiling
  keyframeInterval: number  // seconds, 0 = auto
  bFrames: number           // 0–4
  encoderProfile: EncoderProfile
}

export type CompositeLayout = 'side-by-side' | 'grid' | 'pip' | 'stacked'

export interface RecordingConfig {
  sources: CaptureSource[]
  audio: AudioSettings
  video: VideoSettings
  outputDir: string
  countdownSeconds: number
  multiSourceMode: 'separate' | 'composite'
  compositeLayout?: CompositeLayout
}

export interface RecordingSession {
  id: string
  sourceId: string
  sourceName: string
  sourceType: CaptureSourceType
  status: RecordingStatus
  startTime: number
  duration: number
  tempFilePath: string
  outputFilePath: string
}

export interface RecordingResult {
  sessionId: string
  outputFilePath: string
  duration: number
  fileSize: number
  resolution: string
  codec: string
  frameRate: number
}

// ─── Streaming Types ─────────────────────────────────────────────────────────

export type StreamPlatform = 'custom' | 'twitch' | 'youtube' | 'kick' | 'facebook'
export type StreamStatus = 'idle' | 'connecting' | 'live' | 'reconnecting' | 'error'

export interface StreamSettings {
  platform: StreamPlatform
  serverUrl: string
  streamKey: string
  codec: VideoCodec
  videoBitrate: number        // kbps
  audioBitrate: AudioBitrate
  outputResolution: OutputResolution
  customWidth: number
  customHeight: number
  frameRate: FrameRate
  keyframeInterval: number    // seconds
  encoderProfile: EncoderProfile
  hardwareAcceleration: boolean
  autoReconnect: boolean
  reconnectDelaySeconds: number
  maxReconnectAttempts: number
  streamDelay: number         // seconds, buffer before sending
}

export const STREAM_PLATFORM_URLS: Record<StreamPlatform, string> = {
  custom: '',
  twitch: 'rtmp://live.twitch.tv/app',
  youtube: 'rtmp://a.rtmp.youtube.com/live2',
  kick: 'rtmp://fa723fc1b171.global-contribute.live-video.net/app',
  facebook: 'rtmps://live-api-s.facebook.com:443/rtmp',
}

// ─── Advanced Settings ───────────────────────────────────────────────────────

export interface AdvancedSettings {
  colorSpace: ColorSpace
  colorRange: ColorRange
  processPriority: ProcessPriority
  customFfmpegArgs: string
  autoRemux: boolean
  replayBufferEnabled: boolean
  replayBufferDuration: number  // seconds
  fileSplitting: boolean
  fileSplitMode: 'time' | 'size'
  fileSplitValue: number        // minutes or MB
}

// ─── History Types ────────────────────────────────────────────────────────────

export interface HistoryEntry {
  id: string
  fileName: string
  filePath: string
  duration: number       // seconds
  fileSize: number       // bytes
  resolution: string     // e.g. "1920x1080"
  codec: string
  frameRate: number
  sourceName: string
  recordedAt: number     // unix timestamp ms
}

// ─── Settings Types ───────────────────────────────────────────────────────────

export interface AppSettings {
  outputDir: string
  video: VideoSettings
  audio: AudioSettings
  stream: StreamSettings
  advanced: AdvancedSettings
  countdownSeconds: number
  hotkeys: HotkeySettings
  multiSourceMode: 'separate' | 'composite'
  compositeLayout: CompositeLayout
  minimizeToTray: boolean
  showCapturePreview: boolean
}

export interface HotkeySettings {
  startStop: string
  pauseResume: string
  stream: string
  replayBuffer: string
}

export const DEFAULT_SETTINGS: AppSettings = {
  outputDir: '',   // populated at runtime with user's Videos folder
  video: {
    codec: 'h264',
    qualityPreset: 'balanced',
    frameRate: 60,
    hardwareAcceleration: true,
    outputFormat: 'mp4',
    outputResolution: 'source',
    customWidth: 1920,
    customHeight: 1080,
    rateControl: 'quality',
    videoBitrate: 6000,
    maxBitrate: 9000,
    keyframeInterval: 0,
    bFrames: 2,
    encoderProfile: 'high',
  },
  audio: {
    systemAudioEnabled: true,
    microphoneEnabled: false,
    systemAudioGain: 1.0,
    microphoneGain: 1.0,
    microphoneDeviceId: null,
    audioBitrate: '192',
    sampleRate: 48000,
    channels: 'stereo',
  },
  stream: {
    platform: 'custom',
    serverUrl: '',
    streamKey: '',
    codec: 'h264',
    videoBitrate: 4500,
    audioBitrate: '160',
    outputResolution: '1080p',
    customWidth: 1920,
    customHeight: 1080,
    frameRate: 30,
    keyframeInterval: 2,
    encoderProfile: 'main',
    hardwareAcceleration: true,
    autoReconnect: true,
    reconnectDelaySeconds: 5,
    maxReconnectAttempts: 10,
    streamDelay: 0,
  },
  advanced: {
    colorSpace: 'bt709',
    colorRange: 'partial',
    processPriority: 'normal',
    customFfmpegArgs: '',
    autoRemux: false,
    replayBufferEnabled: false,
    replayBufferDuration: 30,
    fileSplitting: false,
    fileSplitMode: 'time',
    fileSplitValue: 30,
  },
  countdownSeconds: 3,
  hotkeys: {
    startStop: 'CommandOrControl+Shift+R',
    pauseResume: 'CommandOrControl+Shift+P',
    stream: 'CommandOrControl+Shift+S',
    replayBuffer: 'CommandOrControl+Shift+B',
  },
  multiSourceMode: 'separate',
  compositeLayout: 'side-by-side',
  minimizeToTray: true,
  showCapturePreview: true,
}

// ─── IPC Channel Names ────────────────────────────────────────────────────────

export const IPC = {
  // Sources
  GET_SOURCES: 'sources:get',
  GET_AUDIO_DEVICES: 'sources:get-audio-devices',

  // Recording lifecycle (main → renderer control)
  RECORDING_START: 'recording:start',
  RECORDING_STOP: 'recording:stop',
  RECORDING_PAUSE: 'recording:pause',
  RECORDING_RESUME: 'recording:resume',

  // Recording data (renderer → main streaming)
  RECORDING_CHUNK: 'recording:chunk',
  RECORDING_FINALIZE: 'recording:finalize',
  RECORDING_ABORT_SESSION: 'recording:abort-session',
  RECORDING_SESSION_READY: 'recording:session-ready',

  // Status events (main → renderer)
  RECORDING_STATUS: 'recording:status',
  RECORDING_COMPLETE: 'recording:complete',
  RECORDING_ERROR: 'recording:error',

  // Streaming
  STREAM_START: 'stream:start',
  STREAM_STOP: 'stream:stop',
  STREAM_STATUS: 'stream:status',
  STREAM_ERROR: 'stream:error',
  STREAM_CHUNK: 'stream:chunk',

  // Replay buffer
  REPLAY_SAVE: 'replay:save',
  REPLAY_STATUS: 'replay:status',

  // Settings
  SETTINGS_GET: 'settings:get',
  SETTINGS_SET: 'settings:set',
  SETTINGS_OPEN_DIR: 'settings:open-dir',
  SETTINGS_CHOOSE_DIR: 'settings:choose-dir',

  // File management
  FILES_GET_HISTORY: 'files:get-history',
  FILES_OPEN: 'files:open',
  FILES_OPEN_FOLDER: 'files:open-folder',
  FILES_DELETE: 'files:delete',

  // Hardware
  HARDWARE_DETECT: 'hardware:detect',

  // App
  APP_GET_VERSION: 'app:get-version',
  APP_MINIMIZE: 'app:minimize',
  APP_MAXIMIZE: 'app:maximize',
  APP_CLOSE: 'app:close',
} as const

// ─── Hardware Info ────────────────────────────────────────────────────────────

export interface HardwareInfo {
  nvenc: boolean
  quickSync: boolean
  amf: boolean
  recommendedCodec: VideoCodec
  gpuName: string | null
}

// ─── IPC Payload Types ────────────────────────────────────────────────────────

export interface StartRecordingPayload {
  sessionId: string
  sourceId: string
  sourceName: string
  sourceType: CaptureSourceType
  outputFileName: string
  video: VideoSettings
  audio: AudioSettings
}

export interface ChunkPayload {
  sessionId: string
  data: Uint8Array
}

export interface FinalizePayload {
  sessionId: string
  durationMs: number
}

export interface RecordingStatusEvent {
  sessionId: string
  status: RecordingStatus
  progress?: number
}

export interface StreamStatusEvent {
  status: StreamStatus
  message?: string
  durationSec?: number
}

// ─── Resolution Helper ───────────────────────────────────────────────────────

export const RESOLUTION_MAP: Record<Exclude<OutputResolution, 'source' | 'custom'>, { width: number; height: number }> = {
  '4k': { width: 3840, height: 2160 },
  '1440p': { width: 2560, height: 1440 },
  '1080p': { width: 1920, height: 1080 },
  '720p': { width: 1280, height: 720 },
  '480p': { width: 854, height: 480 },
}
