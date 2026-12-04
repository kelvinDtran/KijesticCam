import fs from 'fs'
import path from 'path'
import { logger } from '../logger'

// Founder rule (2026-11-20): recordings default to a KijesticCam folder on the fixed
// drive with the most free space, checked at every recording start; if the target
// drops under MIN_FREE_BYTES, warn and switch. Never C: by default.
export const MIN_FREE_BYTES = 20 * 1024 ** 3
const FOLDER_NAME = 'KijesticCam'

export interface DriveInfo {
  root: string
  freeBytes: number
}

function freeBytesOf(p: string): number | null {
  try {
    const s = fs.statfsSync(p)
    return Number(s.bavail) * Number(s.bsize)
  } catch {
    return null
  }
}

/** Fixed, writable drive roots with free space (Windows only; [] elsewhere). */
export function listDrives(): DriveInfo[] {
  if (process.platform !== 'win32') return []
  const drives: DriveInfo[] = []
  for (let c = 67; c <= 90; c++) { // C..Z
    const root = `${String.fromCharCode(c)}:\\`
    if (!fs.existsSync(root)) continue
    const free = freeBytesOf(root)
    if (free !== null) drives.push({ root, freeBytes: free })
  }
  return drives
}

/** KijesticCam folder on the non-C: drive with the most free space (C: only if it is the sole drive). */
export function bestOutputDir(): string | null {
  const drives = listDrives()
  const nonC = drives.filter((d) => d.root.toUpperCase() !== 'C:\\')
  const pool = nonC.length > 0 ? nonC : drives
  if (pool.length === 0) return null
  const best = pool.reduce((a, b) => (b.freeBytes > a.freeBytes ? b : a))
  return path.join(best.root, FOLDER_NAME)
}

export interface ResolvedOutput {
  outputDir: string
  warning?: string
}

/**
 * Resolve the directory for a recording that is about to start.
 * - auto mode (no explicit choice, or the legacy Videos default): best drive.
 * - manual choice: kept unless its drive has under MIN_FREE_BYTES, then switched with a warning.
 */
export function resolveOutputDir(requested: string, legacyDefault: string): ResolvedOutput {
  const auto = !requested || path.resolve(requested) === path.resolve(legacyDefault)
  const best = bestOutputDir()
  if (auto) return { outputDir: best ?? (requested || legacyDefault) }

  const free = freeBytesOf(path.parse(path.resolve(requested)).root)
  if (free === null || free >= MIN_FREE_BYTES || !best) return { outputDir: requested }
  if (path.parse(best).root.toUpperCase() === path.parse(path.resolve(requested)).root.toUpperCase()) {
    return { outputDir: requested }
  }
  const gb = (free / 1024 ** 3).toFixed(1)
  const warning = `Only ${gb} GB free on ${requested}; recording to ${best} instead.`
  logger.warn(warning)
  return { outputDir: best, warning }
}
