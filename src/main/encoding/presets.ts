import {
  VideoCodec,
  QualityPreset,
  VideoSettings,
  AudioSettings,
  OutputResolution,
  RESOLUTION_MAP,
} from '../../shared/types'

/**
 * FFmpeg encoding preset parameters.
 *
 * The quality-based presets (CRF/CQ) are used when rateControl === 'quality'.
 * For CBR/VBR modes, the user-specified bitrate overrides CRF/CQ values.
 *
 * Screen recordings contain sharp text, UI elements, and static regions.
 * H.264/H.265 with high CRF delivers small files because the encoder
 * can skip unchanged regions efficiently.
 */
export interface EncoderParams {
  videoCodec: string     // e.g. 'libx264', 'h264_nvenc'
  crf?: number           // software encoders
  cq?: number            // hardware encoders (NVENC/AMF)
  preset: string         // encoder speed preset
  tune?: string
  pixelFormat: string
  audioCodec: string
  audioBitrate: string
  extraVideoArgs: string[]
}

type CodecPresetMap = Record<QualityPreset, EncoderParams>
type EncoderMatrix = Record<VideoCodec, { software: CodecPresetMap; nvenc: CodecPresetMap; qsv: CodecPresetMap; amf: CodecPresetMap }>

export const ENCODER_MATRIX: EncoderMatrix = {
  h264: {
    software: {
      efficiency: {
        videoCodec: 'libx264',
        crf: 28,
        preset: 'veryfast',
        tune: 'zerolatency',
        pixelFormat: 'yuv420p',
        audioCodec: 'aac',
        audioBitrate: '128k',
        extraVideoArgs: ['-movflags', '+faststart'],
      },
      balanced: {
        videoCodec: 'libx264',
        crf: 23,
        preset: 'veryfast',
        tune: 'zerolatency',
        pixelFormat: 'yuv420p',
        audioCodec: 'aac',
        audioBitrate: '192k',
        extraVideoArgs: ['-movflags', '+faststart'],
      },
      quality: {
        videoCodec: 'libx264',
        crf: 17,
        preset: 'medium',
        pixelFormat: 'yuv420p',
        audioCodec: 'aac',
        audioBitrate: '256k',
        extraVideoArgs: ['-movflags', '+faststart'],
      },
    },
    nvenc: {
      efficiency: {
        videoCodec: 'h264_nvenc',
        cq: 28,
        preset: 'p4',
        pixelFormat: 'yuv420p',
        audioCodec: 'aac',
        audioBitrate: '128k',
        extraVideoArgs: ['-rc', 'vbr', '-movflags', '+faststart'],
      },
      balanced: {
        videoCodec: 'h264_nvenc',
        cq: 23,
        preset: 'p4',
        pixelFormat: 'yuv420p',
        audioCodec: 'aac',
        audioBitrate: '192k',
        extraVideoArgs: ['-rc', 'vbr', '-movflags', '+faststart'],
      },
      quality: {
        videoCodec: 'h264_nvenc',
        cq: 17,
        preset: 'p7',
        pixelFormat: 'yuv420p',
        audioCodec: 'aac',
        audioBitrate: '256k',
        extraVideoArgs: ['-rc', 'vbr', '-movflags', '+faststart'],
      },
    },
    qsv: {
      efficiency: {
        videoCodec: 'h264_qsv',
        cq: 28,
        preset: 'faster',
        pixelFormat: 'nv12',
        audioCodec: 'aac',
        audioBitrate: '128k',
        extraVideoArgs: ['-movflags', '+faststart'],
      },
      balanced: {
        videoCodec: 'h264_qsv',
        cq: 23,
        preset: 'medium',
        pixelFormat: 'nv12',
        audioCodec: 'aac',
        audioBitrate: '192k',
        extraVideoArgs: ['-movflags', '+faststart'],
      },
      quality: {
        videoCodec: 'h264_qsv',
        cq: 17,
        preset: 'medium',
        pixelFormat: 'nv12',
        audioCodec: 'aac',
        audioBitrate: '256k',
        extraVideoArgs: ['-movflags', '+faststart'],
      },
    },
    amf: {
      efficiency: {
        videoCodec: 'h264_amf',
        cq: 28,
        preset: 'speed',
        pixelFormat: 'yuv420p',
        audioCodec: 'aac',
        audioBitrate: '128k',
        extraVideoArgs: ['-rc', 'vbr_latency', '-movflags', '+faststart'],
      },
      balanced: {
        videoCodec: 'h264_amf',
        cq: 23,
        preset: 'balanced',
        pixelFormat: 'yuv420p',
        audioCodec: 'aac',
        audioBitrate: '192k',
        extraVideoArgs: ['-rc', 'vbr_latency', '-movflags', '+faststart'],
      },
      quality: {
        videoCodec: 'h264_amf',
        cq: 17,
        preset: 'quality',
        pixelFormat: 'yuv420p',
        audioCodec: 'aac',
        audioBitrate: '256k',
        extraVideoArgs: ['-rc', 'vbr_latency', '-movflags', '+faststart'],
      },
    },
  },

  h265: {
    software: {
      efficiency: {
        videoCodec: 'libx265',
        crf: 28,
        preset: 'veryfast',
        tune: 'zerolatency',
        pixelFormat: 'yuv420p',
        audioCodec: 'aac',
        audioBitrate: '128k',
        extraVideoArgs: ['-tag:v', 'hvc1'],
      },
      balanced: {
        videoCodec: 'libx265',
        crf: 24,
        preset: 'fast',
        pixelFormat: 'yuv420p',
        audioCodec: 'aac',
        audioBitrate: '192k',
        extraVideoArgs: ['-tag:v', 'hvc1'],
      },
      quality: {
        videoCodec: 'libx265',
        crf: 18,
        preset: 'medium',
        pixelFormat: 'yuv420p',
        audioCodec: 'aac',
        audioBitrate: '256k',
        extraVideoArgs: ['-tag:v', 'hvc1'],
      },
    },
    nvenc: {
      efficiency: {
        videoCodec: 'hevc_nvenc',
        cq: 28,
        preset: 'p4',
        pixelFormat: 'yuv420p',
        audioCodec: 'aac',
        audioBitrate: '128k',
        extraVideoArgs: ['-rc', 'vbr', '-tag:v', 'hvc1'],
      },
      balanced: {
        videoCodec: 'hevc_nvenc',
        cq: 24,
        preset: 'p4',
        pixelFormat: 'yuv420p',
        audioCodec: 'aac',
        audioBitrate: '192k',
        extraVideoArgs: ['-rc', 'vbr', '-tag:v', 'hvc1'],
      },
      quality: {
        videoCodec: 'hevc_nvenc',
        cq: 18,
        preset: 'p7',
        pixelFormat: 'yuv420p',
        audioCodec: 'aac',
        audioBitrate: '256k',
        extraVideoArgs: ['-rc', 'vbr', '-tag:v', 'hvc1'],
      },
    },
    qsv: {
      efficiency: {
        videoCodec: 'hevc_qsv',
        cq: 28,
        preset: 'faster',
        pixelFormat: 'nv12',
        audioCodec: 'aac',
        audioBitrate: '128k',
        extraVideoArgs: [],
      },
      balanced: {
        videoCodec: 'hevc_qsv',
        cq: 24,
        preset: 'medium',
        pixelFormat: 'nv12',
        audioCodec: 'aac',
        audioBitrate: '192k',
        extraVideoArgs: [],
      },
      quality: {
        videoCodec: 'hevc_qsv',
        cq: 18,
        preset: 'medium',
        pixelFormat: 'nv12',
        audioCodec: 'aac',
        audioBitrate: '256k',
        extraVideoArgs: [],
      },
    },
    amf: {
      efficiency: {
        videoCodec: 'hevc_amf',
        cq: 28,
        preset: 'speed',
        pixelFormat: 'yuv420p',
        audioCodec: 'aac',
        audioBitrate: '128k',
        extraVideoArgs: ['-rc', 'vbr_latency'],
      },
      balanced: {
        videoCodec: 'hevc_amf',
        cq: 24,
        preset: 'balanced',
        pixelFormat: 'yuv420p',
        audioCodec: 'aac',
        audioBitrate: '192k',
        extraVideoArgs: ['-rc', 'vbr_latency'],
      },
      quality: {
        videoCodec: 'hevc_amf',
        cq: 18,
        preset: 'quality',
        pixelFormat: 'yuv420p',
        audioCodec: 'aac',
        audioBitrate: '256k',
        extraVideoArgs: ['-rc', 'vbr_latency'],
      },
    },
  },

  av1: {
    software: {
      efficiency: {
        videoCodec: 'libsvtav1',
        crf: 35,
        preset: '8',
        pixelFormat: 'yuv420p',
        audioCodec: 'libopus',
        audioBitrate: '128k',
        extraVideoArgs: [],
      },
      balanced: {
        videoCodec: 'libsvtav1',
        crf: 30,
        preset: '6',
        pixelFormat: 'yuv420p',
        audioCodec: 'libopus',
        audioBitrate: '192k',
        extraVideoArgs: [],
      },
      quality: {
        videoCodec: 'libsvtav1',
        crf: 22,
        preset: '4',
        pixelFormat: 'yuv420p',
        audioCodec: 'libopus',
        audioBitrate: '256k',
        extraVideoArgs: [],
      },
    },
    nvenc: {
      efficiency: {
        videoCodec: 'av1_nvenc',
        cq: 35,
        preset: 'p4',
        pixelFormat: 'yuv420p',
        audioCodec: 'libopus',
        audioBitrate: '128k',
        extraVideoArgs: ['-rc', 'vbr'],
      },
      balanced: {
        videoCodec: 'av1_nvenc',
        cq: 30,
        preset: 'p4',
        pixelFormat: 'yuv420p',
        audioCodec: 'libopus',
        audioBitrate: '192k',
        extraVideoArgs: ['-rc', 'vbr'],
      },
      quality: {
        videoCodec: 'av1_nvenc',
        cq: 22,
        preset: 'p7',
        pixelFormat: 'yuv420p',
        audioCodec: 'libopus',
        audioBitrate: '256k',
        extraVideoArgs: ['-rc', 'vbr'],
      },
    },
    qsv: {
      efficiency: {
        videoCodec: 'av1_qsv',
        cq: 35,
        preset: 'faster',
        pixelFormat: 'nv12',
        audioCodec: 'libopus',
        audioBitrate: '128k',
        extraVideoArgs: [],
      },
      balanced: {
        videoCodec: 'av1_qsv',
        cq: 30,
        preset: 'medium',
        pixelFormat: 'nv12',
        audioCodec: 'libopus',
        audioBitrate: '192k',
        extraVideoArgs: [],
      },
      quality: {
        videoCodec: 'av1_qsv',
        cq: 22,
        preset: 'medium',
        pixelFormat: 'nv12',
        audioCodec: 'libopus',
        audioBitrate: '256k',
        extraVideoArgs: [],
      },
    },
    amf: {
      efficiency: {
        videoCodec: 'av1_amf',
        cq: 35,
        preset: 'speed',
        pixelFormat: 'yuv420p',
        audioCodec: 'libopus',
        audioBitrate: '128k',
        extraVideoArgs: [],
      },
      balanced: {
        videoCodec: 'av1_amf',
        cq: 30,
        preset: 'balanced',
        pixelFormat: 'yuv420p',
        audioCodec: 'libopus',
        audioBitrate: '192k',
        extraVideoArgs: [],
      },
      quality: {
        videoCodec: 'av1_amf',
        cq: 22,
        preset: 'quality',
        pixelFormat: 'yuv420p',
        audioCodec: 'libopus',
        audioBitrate: '256k',
        extraVideoArgs: [],
      },
    },
  },
}

export function getEncoderParams(settings: VideoSettings, hwAccel: 'nvenc' | 'qsv' | 'amf' | 'none'): EncoderParams {
  const codecMap = ENCODER_MATRIX[settings.codec]
  const tier = hwAccel === 'none' ? 'software' : hwAccel
  return codecMap[tier][settings.qualityPreset]
}

/**
 * Build the full FFmpeg output options array from VideoSettings + AudioSettings.
 * This handles rate control mode, bitrate, keyframe interval, B-frames,
 * encoder profile, audio sample rate, channels, and resolution scaling.
 */
export function buildTranscodeArgs(
  settings: VideoSettings,
  audio: AudioSettings,
  hwAccel: 'nvenc' | 'qsv' | 'amf' | 'none',
  customFfmpegArgs?: string
): string[] {
  const params = getEncoderParams(settings, hwAccel)
  const args: string[] = []

  // Preset
  args.push('-preset', params.preset)

  // Pixel format
  args.push('-pix_fmt', params.pixelFormat)

  // Rate control
  if (settings.rateControl === 'quality') {
    // CRF/CQ (quality-based)
    if (params.crf !== undefined) {
      args.push('-crf', String(params.crf))
    } else {
      args.push('-cq', String(params.cq ?? 23))
    }
  } else if (settings.rateControl === 'cbr') {
    args.push('-b:v', `${settings.videoBitrate}k`)
    args.push('-maxrate', `${settings.videoBitrate}k`)
    args.push('-bufsize', `${settings.videoBitrate * 2}k`)
    args.push('-minrate', `${settings.videoBitrate}k`)
  } else if (settings.rateControl === 'vbr') {
    args.push('-b:v', `${settings.videoBitrate}k`)
    args.push('-maxrate', `${settings.maxBitrate}k`)
    args.push('-bufsize', `${settings.maxBitrate * 2}k`)
  }

  // Keyframe interval
  if (settings.keyframeInterval > 0) {
    const gopSize = settings.keyframeInterval * settings.frameRate
    args.push('-g', String(gopSize))
    args.push('-keyint_min', String(gopSize))
  }

  // B-frames (H.264/H.265 only)
  if (settings.codec !== 'av1') {
    args.push('-bf', String(settings.bFrames))
  }

  // Encoder profile (H.264 only for software; H.265 uses level)
  if (settings.codec === 'h264' && hwAccel === 'none') {
    args.push('-profile:v', settings.encoderProfile)
  }

  // Tune (from preset, if applicable)
  if (params.tune) {
    args.push('-tune', params.tune)
  }

  // Frame rate
  args.push('-r', String(settings.frameRate))

  // Audio settings
  args.push('-c:a', params.audioCodec)
  args.push('-b:a', `${audio.audioBitrate}k`)
  args.push('-ar', String(audio.sampleRate))
  args.push('-ac', audio.channels === 'mono' ? '1' : '2')

  // Resolution scaling
  const scaleFilter = buildScaleFilter(settings)
  if (scaleFilter) {
    args.push('-vf', scaleFilter)
  }

  // Extra args from preset
  args.push(...params.extraVideoArgs)

  // Custom user FFmpeg args
  if (customFfmpegArgs) {
    const custom = customFfmpegArgs.trim().split(/\s+/).filter(Boolean)
    args.push(...custom)
  }

  return args
}

function buildScaleFilter(settings: VideoSettings): string | null {
  if (settings.outputResolution === 'source') return null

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

  // Use -2 to ensure dimensions are divisible by 2
  return `scale=${targetW}:-2:flags=lanczos`
}

/**
 * Get the appropriate output container extension for a given output format.
 */
export function getContainerExtension(format: string): string {
  const map: Record<string, string> = {
    mp4: 'mp4',
    mkv: 'mkv',
    flv: 'flv',
    mov: 'mov',
    ts: 'ts',
    avi: 'avi',
    webm: 'webm',
  }
  return map[format] ?? 'mp4'
}
