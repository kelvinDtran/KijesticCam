import React, { useEffect, useRef } from 'react'
import { Radio, Wifi, WifiOff, Clock, AlertCircle, Settings } from 'lucide-react'
import { useAppStore } from '../../store/appStore'
import { Button } from '../common/Button'
import { StreamStatus } from '../../../../shared/types'

export function StreamPage() {
  const streamStatus = useAppStore((s) => s.streamStatus)
  const streamDuration = useAppStore((s) => s.streamDurationSec)
  const streamError = useAppStore((s) => s.streamError)
  const settings = useAppStore((s) => s.settings)
  const setStreamStatus = useAppStore((s) => s.setStreamStatus)
  const setStreamDuration = useAppStore((s) => s.setStreamDuration)
  const setStreamError = useAppStore((s) => s.setStreamError)
  const setActivePage = useAppStore((s) => s.setActivePage)
  const cleanupRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    const cleanup = window.electronAPI.onStreamStatus((event) => {
      setStreamStatus(event.status)
      if (event.durationSec !== undefined) {
        setStreamDuration(event.durationSec)
      }
      if (event.message) {
        setStreamError(event.message)
      }
    })
    cleanupRef.current = cleanup
    return () => cleanup()
  }, [])

  async function handleGoLive() {
    setStreamError(null)
    const result = await window.electronAPI.startStream()
    if (!result.ok) {
      setStreamError(result.error ?? 'Failed to start stream')
    }
  }

  async function handleStopStream() {
    await window.electronAPI.stopStream()
  }

  const isConfigured = settings.stream.streamKey.length > 0 &&
    (settings.stream.platform !== 'custom' || settings.stream.serverUrl.length > 0)

  return (
    <div className="flex flex-col h-full items-center justify-center gap-6 p-8">
      {/* Stream Status Indicator */}
      <div className="flex flex-col items-center gap-4">
        <StreamStatusBadge status={streamStatus} />

        {streamStatus === 'live' && (
          <div className="flex items-center gap-2 text-[var(--color-text-secondary)]">
            <Clock size={14} />
            <span className="font-mono text-lg">{formatDuration(streamDuration)}</span>
          </div>
        )}

        {streamError && streamStatus !== 'live' && (
          <div className="flex items-center gap-2 text-red-400 bg-red-500/10 rounded-lg px-3 py-2 text-xs max-w-sm text-center">
            <AlertCircle size={14} className="flex-shrink-0" />
            {streamError}
          </div>
        )}
      </div>

      {/* Stream Info */}
      <div className="flex flex-col items-center gap-1 text-xs text-[var(--color-text-muted)]">
        <span>
          {settings.stream.platform === 'custom' ? 'Custom RTMP' : settings.stream.platform.charAt(0).toUpperCase() + settings.stream.platform.slice(1)}
          {' · '}
          {settings.stream.videoBitrate} kbps
          {' · '}
          {settings.stream.frameRate} FPS
        </span>
        <span>
          {settings.stream.codec.toUpperCase()}
          {' · '}
          {settings.stream.outputResolution === 'source' ? 'Native' : settings.stream.outputResolution}
          {' · '}
          {settings.stream.audioBitrate}k audio
        </span>
      </div>

      {/* Actions */}
      <div className="flex flex-col items-center gap-3">
        {streamStatus === 'idle' || streamStatus === 'error' ? (
          <Button
            variant="primary"
            size="lg"
            disabled={!isConfigured}
            onClick={handleGoLive}
            className="min-w-[180px] bg-red-600 hover:bg-red-700 text-white"
          >
            <Radio size={16} className="mr-2" />
            Go Live
          </Button>
        ) : streamStatus === 'connecting' || streamStatus === 'reconnecting' ? (
          <Button
            variant="danger"
            size="lg"
            onClick={handleStopStream}
            className="min-w-[180px]"
          >
            Cancel
          </Button>
        ) : (
          <Button
            variant="danger"
            size="lg"
            onClick={handleStopStream}
            className="min-w-[180px]"
          >
            End Stream
          </Button>
        )}

        {!isConfigured && (
          <button
            onClick={() => setActivePage('settings')}
            className="flex items-center gap-1.5 text-xs text-[var(--color-accent)] hover:underline"
          >
            <Settings size={12} />
            Configure stream settings first
          </button>
        )}
      </div>

      {/* Quick Bitrate Reference */}
      <div className="mt-6 bg-[var(--color-bg-card)] rounded-xl p-4 border border-[var(--color-border)] w-full max-w-sm">
        <p className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider mb-3">
          Recommended Bitrates
        </p>
        <div className="flex flex-col gap-2 text-xs">
          <BitrateRow platform="Twitch" resolution="1080p60" bitrate="6000" />
          <BitrateRow platform="YouTube" resolution="1080p60" bitrate="4500-9000" />
          <BitrateRow platform="Kick" resolution="1080p60" bitrate="6000" />
          <BitrateRow platform="Facebook" resolution="1080p30" bitrate="4000" />
        </div>
      </div>
    </div>
  )
}

function StreamStatusBadge({ status }: { status: StreamStatus }) {
  const config: Record<StreamStatus, { color: string; bg: string; icon: React.ReactNode; label: string }> = {
    idle: { color: 'text-[var(--color-text-muted)]', bg: 'bg-[var(--color-bg-hover)]', icon: <WifiOff size={20} />, label: 'Offline' },
    connecting: { color: 'text-yellow-400', bg: 'bg-yellow-500/10', icon: <Wifi size={20} className="animate-pulse" />, label: 'Connecting...' },
    live: { color: 'text-red-400', bg: 'bg-red-500/15', icon: <Radio size={20} className="animate-pulse" />, label: 'LIVE' },
    reconnecting: { color: 'text-orange-400', bg: 'bg-orange-500/10', icon: <Wifi size={20} className="animate-pulse" />, label: 'Reconnecting...' },
    error: { color: 'text-red-400', bg: 'bg-red-500/10', icon: <AlertCircle size={20} />, label: 'Error' },
  }

  const c = config[status]
  return (
    <div className={`flex flex-col items-center gap-2 ${c.color}`}>
      <div className={`w-16 h-16 rounded-full ${c.bg} flex items-center justify-center`}>
        {c.icon}
      </div>
      <span className="text-sm font-semibold">{c.label}</span>
    </div>
  )
}

function BitrateRow({ platform, resolution, bitrate }: { platform: string; resolution: string; bitrate: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-[var(--color-text-secondary)]">{platform}</span>
      <span className="text-[var(--color-text-muted)]">{resolution} @ {bitrate} kbps</span>
    </div>
  )
}

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${m}:${String(s).padStart(2, '0')}`
}
