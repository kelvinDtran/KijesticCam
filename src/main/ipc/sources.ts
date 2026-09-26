import { ipcMain, desktopCapturer, screen } from 'electron'
import type { DesktopCapturerSource, Display } from 'electron'
import { IPC, CaptureSource } from '../../shared/types'
import { logger } from '../logger'

export function registerSourceHandlers(): void {
  ipcMain.handle(IPC.GET_SOURCES, async () => {
    const displays = screen.getAllDisplays()
    const rawSources = await fetchSourcesWithRetry()

    if (rawSources.length === 0) {
      logger.warn('desktopCapturer returned no sources — falling back to screen.getAllDisplays()')
      return displays.map((d, idx) => ({
        id: `screen:${d.id}:0`,
        name: formatDisplayName(d, idx),
        type: 'screen' as const,
        displayId: d.id,
      } satisfies CaptureSource))
    }

    const sources: CaptureSource[] = rawSources
      .filter((s) => {
        if (s.name === 'KijesticCam' || s.name.startsWith('KijesticCam -') || s.name.endsWith('- KijesticCam')) return false
        if (s.name.includes('DevTools')) return false
        if (s.id.startsWith('window:') && !s.name.trim()) return false
        return true
      })
      .map((s) => toCaptureSource(s, displays))

    logger.debug(`Got ${sources.length} capture sources (${rawSources.length} raw)`)
    return sources
  })

  ipcMain.handle(IPC.GET_AUDIO_DEVICES, async () => {
    // Audio device enumeration happens in the renderer via navigator.mediaDevices.enumerateDevices()
    return []
  })
}

/**
 * Call desktopCapturer.getSources with retries. On Windows the first call after
 * boot can return empty if the GPU compositor isn't ready yet, and thumbnail
 * generation can intermittently fail.
 */
async function fetchSourcesWithRetry(): Promise<DesktopCapturerSource[]> {
  const attempts: Array<Electron.SourcesOptions> = [
    { types: ['screen', 'window'], thumbnailSize: { width: 320, height: 180 }, fetchWindowIcons: false },
    { types: ['screen', 'window'], thumbnailSize: { width: 0, height: 0 }, fetchWindowIcons: false },
    { types: ['screen', 'window'], thumbnailSize: { width: 0, height: 0 }, fetchWindowIcons: false },
  ]

  for (let i = 0; i < attempts.length; i++) {
    try {
      const sources = await desktopCapturer.getSources(attempts[i])
      if (sources.length > 0) return sources
      logger.warn(`desktopCapturer attempt ${i + 1} returned 0 sources — retrying`)
    } catch (err) {
      logger.warn(`desktopCapturer attempt ${i + 1} threw: ${err}`)
    }
    await new Promise((r) => setTimeout(r, 250 * (i + 1)))
  }

  logger.error('desktopCapturer.getSources exhausted all retries')
  return []
}

function toCaptureSource(s: DesktopCapturerSource, displays: Display[]): CaptureSource {
  const isScreen = s.id.startsWith('screen:')

  // Electron's `display_id` is the canonical link to Screen.getAllDisplays().
  // Parsing positional indices out of `s.id` is unreliable — Electron docs say
  // the sequence number "does not equal to the index in the source's name".
  let display: Display | undefined
  if (isScreen && s.display_id) {
    const target = s.display_id
    display = displays.find((d) => String(d.id) === target)
  }

  let thumbnailDataUrl: string | undefined
  try {
    const url = s.thumbnail?.toDataURL()
    if (url && url !== 'data:image/png;base64,') thumbnailDataUrl = url
  } catch { /* thumbnail can throw on some Windows GPU states */ }

  let appIcon: string | undefined
  try {
    const url = s.appIcon?.toDataURL()
    if (url && url !== 'data:image/png;base64,') appIcon = url
  } catch { /* same as above */ }

  return {
    id: s.id,
    name: isScreen
      ? formatScreenName(s.name, display, displays.indexOf(display!))
      : s.name,
    type: isScreen ? 'screen' : 'window',
    thumbnailDataUrl,
    displayId: display?.id,
    appIcon,
  }
}

function formatScreenName(rawName: string, display: Display | undefined, index: number): string {
  if (display) {
    const { width, height } = display.size
    const idx = index >= 0 ? index : 0
    return `Display ${idx + 1} (${width}×${height})`
  }
  return rawName || 'Display'
}

function formatDisplayName(display: Display, index: number): string {
  const { width, height } = display.size
  return `Display ${index + 1} (${width}×${height})`
}
