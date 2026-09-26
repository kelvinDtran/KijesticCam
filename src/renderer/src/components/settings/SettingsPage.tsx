import React, { useState } from 'react'
import {
  Folder, Cpu, ChevronDown, Check, Info, Mic, Radio, Sliders, Monitor,
} from 'lucide-react'
import {
  VideoCodec, QualityPreset, FrameRate, OutputFormat, OutputResolution,
  RateControl, AudioBitrate, AudioSampleRate, AudioChannels,
  EncoderProfile, StreamPlatform, ColorSpace, ColorRange, ProcessPriority,
} from '../../../../shared/types'
import { useAppStore } from '../../store/appStore'
import { useSettings } from '../../hooks/useSettings'
import { Button } from '../common/Button'
import { Toggle } from '../common/Toggle'

type SettingsTab = 'output' | 'audio' | 'stream' | 'advanced'

export function SettingsPage() {
  const { settings, updateSettings, chooseOutputDir } = useSettings()
  const hardware = useAppStore((s) => s.hardware)
  const [saved, setSaved] = useState(false)
  const [activeTab, setActiveTab] = useState<SettingsTab>('output')

  async function handleSave(partial: Parameters<typeof updateSettings>[0]) {
    await updateSettings(partial)
    setSaved(true)
    setTimeout(() => setSaved(false), 1500)
  }

  const tabs: { id: SettingsTab; label: string; icon: React.ReactNode }[] = [
    { id: 'output', label: 'Output', icon: <Monitor size={13} /> },
    { id: 'audio', label: 'Audio', icon: <Mic size={13} /> },
    { id: 'stream', label: 'Stream', icon: <Radio size={13} /> },
    { id: 'advanced', label: 'Advanced', icon: <Sliders size={13} /> },
  ]

  return (
    <div className="flex flex-col h-full overflow-y-auto">
      {/* Tab bar */}
      <div className="flex items-center gap-1 px-5 pt-4 pb-2 border-b border-[var(--color-border)]">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={[
              'no-drag flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all',
              activeTab === tab.id
                ? 'bg-[var(--color-accent)] text-white'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-hover)]',
            ].join(' ')}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex-1 px-5 py-5 flex flex-col gap-6 max-w-xl mx-auto w-full overflow-y-auto">
        {activeTab === 'output' && (
          <OutputTab settings={settings} hardware={hardware} handleSave={handleSave} chooseOutputDir={chooseOutputDir} />
        )}
        {activeTab === 'audio' && (
          <AudioTab settings={settings} handleSave={handleSave} />
        )}
        {activeTab === 'stream' && (
          <StreamTab settings={settings} hardware={hardware} handleSave={handleSave} />
        )}
        {activeTab === 'advanced' && (
          <AdvancedTab settings={settings} handleSave={handleSave} />
        )}

        {saved && (
          <div className="flex items-center gap-2 text-xs text-[var(--color-success)] bg-green-500/10 rounded-lg px-3 py-2">
            <Check size={12} />
            Settings saved
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Output Tab ──────────────────────────────────────────────────────────────

function OutputTab({ settings, hardware, handleSave, chooseOutputDir }: {
  settings: ReturnType<typeof useSettings>['settings']
  hardware: ReturnType<typeof useAppStore> extends (...a: any) => infer R ? any : any
  handleSave: (partial: any) => Promise<void>
  chooseOutputDir: () => Promise<string | null>
}) {
  return (
    <>
      {/* Storage */}
      <Section title="Storage" icon={<Folder size={14} />}>
        <div className="flex items-center gap-2">
          <div className="flex-1 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-xs text-[var(--color-text-secondary)] truncate font-mono">
            {settings.outputDir || 'Not set'}
          </div>
          <Button variant="secondary" size="sm" onClick={chooseOutputDir} className="flex-shrink-0">
            Browse
          </Button>
          <Button
            variant="ghost" size="sm"
            onClick={() => window.electronAPI.openOutputDir()}
            className="flex-shrink-0 text-[var(--color-text-muted)]"
          >
            Open
          </Button>
        </div>
      </Section>

      {/* Video Codec & Quality */}
      <Section title="Video" icon={<Cpu size={14} />}>
        <div className="flex flex-col gap-4">
          {/* Codec */}
          <Field label="Codec">
            <SegmentedControl
              options={[
                { value: 'h264', label: 'H.264', desc: 'Universal' },
                { value: 'h265', label: 'H.265', desc: 'Smaller files' },
                { value: 'av1', label: 'AV1', desc: 'Best compression' },
              ]}
              value={settings.video.codec}
              onChange={(v) => handleSave({ video: { ...settings.video, codec: v as VideoCodec } })}
            />
            {hardware && (
              <p className="text-[10px] text-[var(--color-text-muted)] mt-1">
                Recommended: <span className="text-[var(--color-accent)]">{hardware.recommendedCodec.toUpperCase()}</span>
                {hardware.gpuName && ` · ${hardware.gpuName}`}
              </p>
            )}
          </Field>

          {/* Quality Preset */}
          <Field label="Quality Preset">
            <SegmentedControl
              options={[
                { value: 'efficiency', label: 'Efficient', desc: 'Smallest files' },
                { value: 'balanced', label: 'Balanced', desc: 'Recommended' },
                { value: 'quality', label: 'Quality', desc: 'Largest files' },
              ]}
              value={settings.video.qualityPreset}
              onChange={(v) => handleSave({ video: { ...settings.video, qualityPreset: v as QualityPreset } })}
            />
          </Field>

          {/* Rate Control */}
          <Field label="Rate Control">
            <SegmentedControl
              options={[
                { value: 'quality', label: 'CRF', desc: 'Quality-based' },
                { value: 'cbr', label: 'CBR', desc: 'Constant bitrate' },
                { value: 'vbr', label: 'VBR', desc: 'Variable bitrate' },
              ]}
              value={settings.video.rateControl}
              onChange={(v) => handleSave({ video: { ...settings.video, rateControl: v as RateControl } })}
            />
          </Field>

          {/* Bitrate (CBR/VBR only) */}
          {settings.video.rateControl !== 'quality' && (
            <div className="flex flex-col gap-3 pl-2 border-l-2 border-[var(--color-accent)]/30">
              <NumberField
                label="Video Bitrate (kbps)"
                value={settings.video.videoBitrate}
                min={500} max={50000} step={500}
                onChange={(v) => handleSave({ video: { ...settings.video, videoBitrate: v } })}
              />
              {settings.video.rateControl === 'vbr' && (
                <NumberField
                  label="Max Bitrate (kbps)"
                  value={settings.video.maxBitrate}
                  min={500} max={80000} step={500}
                  onChange={(v) => handleSave({ video: { ...settings.video, maxBitrate: v } })}
                />
              )}
            </div>
          )}

          {/* Output Format */}
          <Field label="Output Format">
            <SelectField
              value={settings.video.outputFormat}
              options={[
                { value: 'mp4', label: 'MP4 — Universal, web-ready' },
                { value: 'mkv', label: 'MKV — Flexible, lossless-capable' },
                { value: 'flv', label: 'FLV — Legacy streaming' },
                { value: 'mov', label: 'MOV — Apple ecosystem' },
                { value: 'ts', label: 'TS — Transport stream' },
                { value: 'avi', label: 'AVI — Legacy format' },
                { value: 'webm', label: 'WebM — Web-native' },
              ]}
              onChange={(v) => handleSave({ video: { ...settings.video, outputFormat: v as OutputFormat } })}
            />
          </Field>

          {/* Frame Rate */}
          <Field label="Frame Rate">
            <SegmentedControl
              options={[
                { value: 30, label: '30' },
                { value: 60, label: '60' },
                { value: 120, label: '120' },
                { value: 144, label: '144' },
              ]}
              value={settings.video.frameRate}
              onChange={(v) => handleSave({ video: { ...settings.video, frameRate: Number(v) as FrameRate } })}
            />
          </Field>

          {/* Output Resolution */}
          <Field label="Output Resolution">
            <SelectField
              value={settings.video.outputResolution}
              options={[
                { value: 'source', label: 'Source (native)' },
                { value: '4k', label: '4K — 3840x2160' },
                { value: '1440p', label: '1440p — 2560x1440' },
                { value: '1080p', label: '1080p — 1920x1080' },
                { value: '720p', label: '720p — 1280x720' },
                { value: '480p', label: '480p — 854x480' },
                { value: 'custom', label: 'Custom...' },
              ]}
              onChange={(v) => handleSave({ video: { ...settings.video, outputResolution: v as OutputResolution } })}
            />
          </Field>

          {settings.video.outputResolution === 'custom' && (
            <div className="flex gap-3 pl-2 border-l-2 border-[var(--color-accent)]/30">
              <NumberField label="Width" value={settings.video.customWidth} min={320} max={7680} step={2}
                onChange={(v) => handleSave({ video: { ...settings.video, customWidth: v } })} />
              <NumberField label="Height" value={settings.video.customHeight} min={240} max={4320} step={2}
                onChange={(v) => handleSave({ video: { ...settings.video, customHeight: v } })} />
            </div>
          )}

          {/* Keyframe Interval */}
          <NumberField
            label="Keyframe Interval (s)"
            hint="0 = auto"
            value={settings.video.keyframeInterval}
            min={0} max={10} step={1}
            onChange={(v) => handleSave({ video: { ...settings.video, keyframeInterval: v } })}
          />

          {/* B-Frames */}
          {settings.video.codec !== 'av1' && (
            <NumberField
              label="B-Frames"
              hint="0 = disabled, 2 = default"
              value={settings.video.bFrames}
              min={0} max={4} step={1}
              onChange={(v) => handleSave({ video: { ...settings.video, bFrames: v } })}
            />
          )}

          {/* Encoder Profile */}
          {settings.video.codec === 'h264' && (
            <Field label="Encoder Profile">
              <SegmentedControl
                options={[
                  { value: 'baseline', label: 'Baseline', desc: 'Max compat' },
                  { value: 'main', label: 'Main', desc: 'Standard' },
                  { value: 'high', label: 'High', desc: 'Best quality' },
                ]}
                value={settings.video.encoderProfile}
                onChange={(v) => handleSave({ video: { ...settings.video, encoderProfile: v as EncoderProfile } })}
              />
            </Field>
          )}

          {/* Hardware Acceleration */}
          <ToggleRow
            label="Hardware Acceleration"
            desc={hardware?.nvenc ? 'NVENC available' : hardware?.quickSync ? 'Quick Sync available' : hardware?.amf ? 'AMF available' : 'No HW encoder detected'}
            checked={settings.video.hardwareAcceleration}
            disabled={!hardware?.nvenc && !hardware?.quickSync && !hardware?.amf}
            onChange={(v) => handleSave({ video: { ...settings.video, hardwareAcceleration: v } })}
          />
        </div>
      </Section>

      {/* Recording Behavior */}
      <Section title="Recording Behavior">
        <div className="flex flex-col gap-4">
          <RowSelect
            label="Countdown Timer" desc="Seconds before recording starts"
            value={String(settings.countdownSeconds)}
            options={[0, 1, 2, 3, 5, 10].map((n) => ({ value: String(n), label: n === 0 ? 'None' : `${n}s` }))}
            onChange={(v) => handleSave({ countdownSeconds: Number(v) })}
          />

          <RowSelect
            label="Multi-source mode" desc="How to handle multiple sources"
            value={settings.multiSourceMode}
            options={[
              { value: 'separate', label: 'Separate files' },
              { value: 'composite', label: 'Composite — one file' },
            ]}
            onChange={(v) => handleSave({ multiSourceMode: v as 'separate' | 'composite' })}
          />

          {settings.multiSourceMode === 'composite' && (
            <div className="flex flex-col gap-2 pl-2 border-l-2 border-[var(--color-accent)]/30">
              <Field label="Composite layout">
                <SegmentedControl
                  options={[
                    { value: 'side-by-side', label: 'Side by side' },
                    { value: 'stacked', label: 'Stacked' },
                    { value: 'grid', label: 'Grid' },
                    { value: 'pip', label: 'PiP' },
                  ]}
                  value={settings.compositeLayout ?? 'side-by-side'}
                  onChange={(v) => handleSave({ compositeLayout: v as import('../../../../shared/types').CompositeLayout })}
                />
              </Field>
            </div>
          )}

          <ToggleRow
            label="Minimize to tray" desc="Keep running in background"
            checked={settings.minimizeToTray}
            onChange={(v) => handleSave({ minimizeToTray: v })}
          />
        </div>
      </Section>

      {/* Hotkeys */}
      <Section title="Hotkeys">
        <div className="flex flex-col gap-3">
          <HotkeyRow label="Start / Stop" value={settings.hotkeys.startStop} />
          <HotkeyRow label="Pause / Resume" value={settings.hotkeys.pauseResume} />
          <HotkeyRow label="Go Live / End Stream" value={settings.hotkeys.stream} />
          <HotkeyRow label="Save Replay Buffer" value={settings.hotkeys.replayBuffer} />
        </div>
      </Section>
    </>
  )
}

// ─── Audio Tab ───────────────────────────────────────────────────────────────

function AudioTab({ settings, handleSave }: {
  settings: ReturnType<typeof useSettings>['settings']
  handleSave: (partial: any) => Promise<void>
}) {
  return (
    <>
      <Section title="Audio Output" icon={<Mic size={14} />}>
        <div className="flex flex-col gap-4">
          <Field label="Audio Bitrate">
            <SegmentedControl
              options={[
                { value: '64', label: '64k' },
                { value: '96', label: '96k' },
                { value: '128', label: '128k' },
                { value: '160', label: '160k' },
                { value: '192', label: '192k' },
                { value: '256', label: '256k' },
                { value: '320', label: '320k' },
              ]}
              value={settings.audio.audioBitrate}
              onChange={(v) => handleSave({ audio: { ...settings.audio, audioBitrate: v as AudioBitrate } })}
            />
          </Field>

          <Field label="Sample Rate">
            <SegmentedControl
              options={[
                { value: 44100, label: '44.1 kHz', desc: 'Standard' },
                { value: 48000, label: '48 kHz', desc: 'Professional' },
              ]}
              value={settings.audio.sampleRate}
              onChange={(v) => handleSave({ audio: { ...settings.audio, sampleRate: Number(v) as AudioSampleRate } })}
            />
          </Field>

          <Field label="Channels">
            <SegmentedControl
              options={[
                { value: 'mono', label: 'Mono', desc: '1 channel' },
                { value: 'stereo', label: 'Stereo', desc: '2 channels' },
              ]}
              value={settings.audio.channels}
              onChange={(v) => handleSave({ audio: { ...settings.audio, channels: v as AudioChannels } })}
            />
          </Field>
        </div>
      </Section>

      <Section title="Audio Sources">
        <div className="flex flex-col gap-4">
          <ToggleRow
            label="System Audio" desc="Capture desktop / application audio"
            checked={settings.audio.systemAudioEnabled}
            onChange={(v) => handleSave({ audio: { ...settings.audio, systemAudioEnabled: v } })}
          />
          <ToggleRow
            label="Microphone" desc="Capture microphone input"
            checked={settings.audio.microphoneEnabled}
            onChange={(v) => handleSave({ audio: { ...settings.audio, microphoneEnabled: v } })}
          />

          <p className="text-[10px] text-[var(--color-text-muted)] flex items-start gap-1">
            <Info size={10} className="mt-0.5 flex-shrink-0" />
            Gain controls and device selection are available on the recording panel.
          </p>
        </div>
      </Section>
    </>
  )
}

// ─── Stream Tab ──────────────────────────────────────────────────────────────

function StreamTab({ settings, hardware, handleSave }: {
  settings: ReturnType<typeof useSettings>['settings']
  hardware: any
  handleSave: (partial: any) => Promise<void>
}) {
  const stream = settings.stream

  return (
    <>
      <Section title="Stream Connection" icon={<Radio size={14} />}>
        <div className="flex flex-col gap-4">
          <Field label="Platform">
            <SelectField
              value={stream.platform}
              options={[
                { value: 'twitch', label: 'Twitch' },
                { value: 'youtube', label: 'YouTube' },
                { value: 'kick', label: 'Kick' },
                { value: 'facebook', label: 'Facebook' },
                { value: 'custom', label: 'Custom RTMP Server' },
              ]}
              onChange={(v) => handleSave({ stream: { ...stream, platform: v as StreamPlatform } })}
            />
          </Field>

          {stream.platform === 'custom' && (
            <TextField
              label="Server URL"
              placeholder="rtmp://your-server.com/live"
              value={stream.serverUrl}
              onChange={(v) => handleSave({ stream: { ...stream, serverUrl: v } })}
            />
          )}

          <TextField
            label="Stream Key"
            placeholder="Enter your stream key..."
            value={stream.streamKey}
            type="password"
            onChange={(v) => handleSave({ stream: { ...stream, streamKey: v } })}
          />

          <p className="text-[10px] text-[var(--color-text-muted)] flex items-start gap-1">
            <Info size={10} className="mt-0.5 flex-shrink-0" />
            Your stream key is stored locally and never sent anywhere except the streaming platform.
          </p>
        </div>
      </Section>

      <Section title="Stream Encoding">
        <div className="flex flex-col gap-4">
          <Field label="Codec">
            <SegmentedControl
              options={[
                { value: 'h264', label: 'H.264', desc: 'Recommended' },
                { value: 'h265', label: 'H.265', desc: 'Some platforms' },
                { value: 'av1', label: 'AV1', desc: 'Emerging' },
              ]}
              value={stream.codec}
              onChange={(v) => handleSave({ stream: { ...stream, codec: v as VideoCodec } })}
            />
          </Field>

          <NumberField
            label="Video Bitrate (kbps)"
            hint="Twitch: 2500-6000, YouTube: 4500-9000"
            value={stream.videoBitrate}
            min={500} max={25000} step={500}
            onChange={(v) => handleSave({ stream: { ...stream, videoBitrate: v } })}
          />

          <Field label="Audio Bitrate">
            <SegmentedControl
              options={[
                { value: '96', label: '96k' },
                { value: '128', label: '128k' },
                { value: '160', label: '160k' },
                { value: '192', label: '192k' },
                { value: '256', label: '256k' },
              ]}
              value={stream.audioBitrate}
              onChange={(v) => handleSave({ stream: { ...stream, audioBitrate: v as AudioBitrate } })}
            />
          </Field>

          <Field label="Frame Rate">
            <SegmentedControl
              options={[
                { value: 30, label: '30 FPS' },
                { value: 60, label: '60 FPS' },
              ]}
              value={stream.frameRate}
              onChange={(v) => handleSave({ stream: { ...stream, frameRate: Number(v) as FrameRate } })}
            />
          </Field>

          <Field label="Output Resolution">
            <SelectField
              value={stream.outputResolution}
              options={[
                { value: 'source', label: 'Source (native)' },
                { value: '1080p', label: '1080p — 1920x1080' },
                { value: '720p', label: '720p — 1280x720' },
                { value: '480p', label: '480p — 854x480' },
                { value: 'custom', label: 'Custom...' },
              ]}
              onChange={(v) => handleSave({ stream: { ...stream, outputResolution: v as OutputResolution } })}
            />
          </Field>

          {stream.outputResolution === 'custom' && (
            <div className="flex gap-3 pl-2 border-l-2 border-[var(--color-accent)]/30">
              <NumberField label="Width" value={stream.customWidth} min={320} max={3840} step={2}
                onChange={(v) => handleSave({ stream: { ...stream, customWidth: v } })} />
              <NumberField label="Height" value={stream.customHeight} min={240} max={2160} step={2}
                onChange={(v) => handleSave({ stream: { ...stream, customHeight: v } })} />
            </div>
          )}

          <NumberField
            label="Keyframe Interval (s)"
            hint="Most platforms require 2s"
            value={stream.keyframeInterval}
            min={1} max={5} step={1}
            onChange={(v) => handleSave({ stream: { ...stream, keyframeInterval: v } })}
          />

          <Field label="Encoder Profile">
            <SegmentedControl
              options={[
                { value: 'baseline', label: 'Baseline' },
                { value: 'main', label: 'Main' },
                { value: 'high', label: 'High' },
              ]}
              value={stream.encoderProfile}
              onChange={(v) => handleSave({ stream: { ...stream, encoderProfile: v as EncoderProfile } })}
            />
          </Field>

          <ToggleRow
            label="Hardware Acceleration"
            desc={hardware?.nvenc ? 'NVENC available' : hardware?.quickSync ? 'Quick Sync' : hardware?.amf ? 'AMF' : 'No HW encoder'}
            checked={stream.hardwareAcceleration}
            disabled={!hardware?.nvenc && !hardware?.quickSync && !hardware?.amf}
            onChange={(v) => handleSave({ stream: { ...stream, hardwareAcceleration: v } })}
          />
        </div>
      </Section>

      <Section title="Stream Behavior">
        <div className="flex flex-col gap-4">
          <ToggleRow
            label="Auto-Reconnect"
            desc="Automatically reconnect on disconnect"
            checked={stream.autoReconnect}
            onChange={(v) => handleSave({ stream: { ...stream, autoReconnect: v } })}
          />

          {stream.autoReconnect && (
            <div className="flex flex-col gap-3 pl-2 border-l-2 border-[var(--color-accent)]/30">
              <NumberField
                label="Reconnect Delay (s)" value={stream.reconnectDelaySeconds}
                min={1} max={30} step={1}
                onChange={(v) => handleSave({ stream: { ...stream, reconnectDelaySeconds: v } })}
              />
              <NumberField
                label="Max Reconnect Attempts" value={stream.maxReconnectAttempts}
                min={1} max={50} step={1}
                onChange={(v) => handleSave({ stream: { ...stream, maxReconnectAttempts: v } })}
              />
            </div>
          )}

          <NumberField
            label="Stream Delay (s)"
            hint="Buffer before sending to server (0 = none)"
            value={stream.streamDelay}
            min={0} max={60} step={1}
            onChange={(v) => handleSave({ stream: { ...stream, streamDelay: v } })}
          />
        </div>
      </Section>
    </>
  )
}

// ─── Advanced Tab ────────────────────────────────────────────────────────────

function AdvancedTab({ settings, handleSave }: {
  settings: ReturnType<typeof useSettings>['settings']
  handleSave: (partial: any) => Promise<void>
}) {
  const adv = settings.advanced

  return (
    <>
      <Section title="Color & Encoding" icon={<Sliders size={14} />}>
        <div className="flex flex-col gap-4">
          <Field label="Color Space">
            <SegmentedControl
              options={[
                { value: 'bt601', label: 'BT.601', desc: 'Standard def' },
                { value: 'bt709', label: 'BT.709', desc: 'HD (default)' },
              ]}
              value={adv.colorSpace}
              onChange={(v) => handleSave({ advanced: { ...adv, colorSpace: v as ColorSpace } })}
            />
          </Field>

          <Field label="Color Range">
            <SegmentedControl
              options={[
                { value: 'partial', label: 'Partial', desc: '16-235 (TV)' },
                { value: 'full', label: 'Full', desc: '0-255 (PC)' },
              ]}
              value={adv.colorRange}
              onChange={(v) => handleSave({ advanced: { ...adv, colorRange: v as ColorRange } })}
            />
          </Field>

          <Field label="Process Priority">
            <SegmentedControl
              options={[
                { value: 'normal', label: 'Normal' },
                { value: 'high', label: 'High' },
                { value: 'realtime', label: 'Realtime', desc: 'Use with care' },
              ]}
              value={adv.processPriority}
              onChange={(v) => handleSave({ advanced: { ...adv, processPriority: v as ProcessPriority } })}
            />
          </Field>

          <TextField
            label="Custom FFmpeg Arguments"
            placeholder="-x264-params aq-mode=3 ..."
            value={adv.customFfmpegArgs}
            onChange={(v) => handleSave({ advanced: { ...adv, customFfmpegArgs: v } })}
          />

          <ToggleRow
            label="Auto-Remux"
            desc="Automatically convert recording to MP4 after stop"
            checked={adv.autoRemux}
            onChange={(v) => handleSave({ advanced: { ...adv, autoRemux: v } })}
          />
        </div>
      </Section>

      <Section title="Replay Buffer">
        <div className="flex flex-col gap-4">
          <ToggleRow
            label="Enable Replay Buffer"
            desc="Keep the last N seconds in memory for instant save"
            checked={adv.replayBufferEnabled}
            onChange={(v) => handleSave({ advanced: { ...adv, replayBufferEnabled: v } })}
          />
          {adv.replayBufferEnabled && (
            <div className="pl-2 border-l-2 border-[var(--color-accent)]/30">
              <NumberField
                label="Replay Duration (s)"
                hint="Seconds to keep in buffer"
                value={adv.replayBufferDuration}
                min={5} max={300} step={5}
                onChange={(v) => handleSave({ advanced: { ...adv, replayBufferDuration: v } })}
              />
            </div>
          )}
        </div>
      </Section>

      <Section title="File Splitting">
        <div className="flex flex-col gap-4">
          <ToggleRow
            label="Enable File Splitting"
            desc="Automatically split recording into segments"
            checked={adv.fileSplitting}
            onChange={(v) => handleSave({ advanced: { ...adv, fileSplitting: v } })}
          />
          {adv.fileSplitting && (
            <div className="flex flex-col gap-3 pl-2 border-l-2 border-[var(--color-accent)]/30">
              <Field label="Split By">
                <SegmentedControl
                  options={[
                    { value: 'time', label: 'Time', desc: 'Minutes' },
                    { value: 'size', label: 'Size', desc: 'Megabytes' },
                  ]}
                  value={adv.fileSplitMode}
                  onChange={(v) => handleSave({ advanced: { ...adv, fileSplitMode: v as 'time' | 'size' } })}
                />
              </Field>
              <NumberField
                label={adv.fileSplitMode === 'time' ? 'Split Every (minutes)' : 'Split Every (MB)'}
                value={adv.fileSplitValue}
                min={1} max={adv.fileSplitMode === 'time' ? 240 : 10000} step={adv.fileSplitMode === 'time' ? 5 : 100}
                onChange={(v) => handleSave({ advanced: { ...adv, fileSplitValue: v } })}
              />
            </div>
          )}
        </div>
      </Section>
    </>
  )
}

// ─── Reusable Sub-components ─────────────────────────────────────────────────

function Section({ title, icon, children }: { title: string; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
        {icon}
        {title}
      </div>
      <div className="bg-[var(--color-bg-card)] rounded-xl p-4 border border-[var(--color-border)]">
        {children}
      </div>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <label className="text-xs text-[var(--color-text-secondary)]">{label}</label>
      {children}
    </div>
  )
}

function SegmentedControl<T extends string | number>({ options, value, onChange }: {
  options: { value: T; label: string; desc?: string }[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div className="flex gap-1 bg-[var(--color-bg-primary)] rounded-lg p-1">
      {options.map((opt) => (
        <button
          key={String(opt.value)}
          onClick={() => onChange(opt.value)}
          className={[
            'no-drag flex-1 flex flex-col items-center py-1.5 px-2 rounded-md text-xs transition-all duration-150',
            value === opt.value
              ? 'bg-[var(--color-accent)] text-white font-medium'
              : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)]',
          ].join(' ')}
        >
          <span>{opt.label}</span>
          {opt.desc && (
            <span className={['text-[9px] mt-0.5', value === opt.value ? 'text-white/70' : 'text-[var(--color-text-muted)]'].join(' ')}>
              {opt.desc}
            </span>
          )}
        </button>
      ))}
    </div>
  )
}

function SelectField({ value, options, onChange }: {
  value: string
  options: { value: string; label: string }[]
  onChange: (v: string) => void
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="no-drag bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent)] w-full"
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>{opt.label}</option>
      ))}
    </select>
  )
}

function NumberField({ label, hint, value, min, max, step, onChange }: {
  label: string
  hint?: string
  value: number
  min: number
  max: number
  step: number
  onChange: (v: number) => void
}) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between">
        <label className="text-xs text-[var(--color-text-secondary)]">{label}</label>
        <input
          type="number"
          value={value}
          min={min} max={max} step={step}
          onChange={(e) => onChange(Number(e.target.value))}
          className="no-drag w-24 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-md px-2 py-1 text-sm text-right text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent)]"
        />
      </div>
      {hint && <p className="text-[10px] text-[var(--color-text-muted)]">{hint}</p>}
    </div>
  )
}

function TextField({ label, placeholder, value, type, onChange }: {
  label: string
  placeholder?: string
  value: string
  type?: string
  onChange: (v: string) => void
}) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs text-[var(--color-text-secondary)]">{label}</label>
      <input
        type={type ?? 'text'}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="no-drag w-full bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)] focus:outline-none focus:border-[var(--color-accent)]"
      />
    </div>
  )
}

function ToggleRow({ label, desc, checked, disabled, onChange }: {
  label: string
  desc?: string
  checked: boolean
  disabled?: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <div className="flex items-center justify-between py-1">
      <div>
        <p className="text-sm text-[var(--color-text-primary)]">{label}</p>
        {desc && <p className="text-xs text-[var(--color-text-muted)] mt-0.5">{desc}</p>}
      </div>
      <Toggle checked={checked} disabled={disabled} onChange={onChange} />
    </div>
  )
}

function RowSelect({ label, desc, value, options, onChange }: {
  label: string
  desc?: string
  value: string
  options: { value: string; label: string }[]
  onChange: (v: string) => void
}) {
  return (
    <div className="flex items-center justify-between">
      <div>
        <p className="text-sm text-[var(--color-text-primary)]">{label}</p>
        {desc && <p className="text-xs text-[var(--color-text-muted)]">{desc}</p>}
      </div>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="no-drag bg-[var(--color-bg-hover)] border border-[var(--color-border)] rounded-lg px-2 py-1.5 text-sm text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent)]"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
    </div>
  )
}

function HotkeyRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm text-[var(--color-text-secondary)]">{label}</span>
      <div className="bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-md px-2 py-1">
        <span className="text-xs font-mono text-[var(--color-accent)]">{value}</span>
      </div>
    </div>
  )
}
