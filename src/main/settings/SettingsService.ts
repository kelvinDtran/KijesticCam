import Store from 'electron-store'
import { app } from 'electron'
import path from 'path'
import { AppSettings, DEFAULT_SETTINGS } from '../../shared/types'
import { logger } from '../logger'

type StoreSchema = { settings: AppSettings }

/** The old Videos-folder default; a stored value equal to it is treated as "auto" (best drive). */
export function legacyDefaultOutputDir(): string {
  return path.join(app.getPath('videos'), 'KijesticCam')
}

const store = new Store<StoreSchema>({
  name: 'kijjestic-cam-settings',
  defaults: {
    settings: {
      ...DEFAULT_SETTINGS,
      outputDir: path.join(app.getPath('videos'), 'KijesticCam'),
    },
  },
})

function mergeWithDefaults(persisted: Partial<AppSettings> | undefined): AppSettings {
  // Settings persisted by older app versions may be missing whole sections
  // (e.g. `advanced`, `stream`). Deep-merge with current defaults so callers
  // never see undefined fields and old installs auto-upgrade silently.
  const fallbackOutputDir = path.join(app.getPath('videos'), 'KijesticCam')
  const p = persisted ?? {}
  return {
    ...DEFAULT_SETTINGS,
    ...p,
    outputDir: p.outputDir || fallbackOutputDir,
    video: { ...DEFAULT_SETTINGS.video, ...(p.video ?? {}) },
    audio: { ...DEFAULT_SETTINGS.audio, ...(p.audio ?? {}) },
    stream: { ...DEFAULT_SETTINGS.stream, ...(p.stream ?? {}) },
    advanced: { ...DEFAULT_SETTINGS.advanced, ...(p.advanced ?? {}) },
    hotkeys: { ...DEFAULT_SETTINGS.hotkeys, ...(p.hotkeys ?? {}) },
  }
}

export const SettingsService = {
  get(): AppSettings {
    return mergeWithDefaults(store.get('settings'))
  },

  set(settings: Partial<AppSettings>): AppSettings {
    const current = mergeWithDefaults(store.get('settings'))
    const updated = { ...current, ...settings }
    store.set('settings', updated)
    logger.debug('Settings updated')
    return updated
  },

  getOutputDir(): string {
    return mergeWithDefaults(store.get('settings')).outputDir
  },

  reset(): AppSettings {
    const defaults = {
      ...DEFAULT_SETTINGS,
      outputDir: path.join(app.getPath('videos'), 'KijesticCam'),
    }
    store.set('settings', defaults)
    return defaults
  },
}
