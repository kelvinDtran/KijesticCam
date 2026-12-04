import { ipcMain, BrowserWindow } from 'electron'
import { IPC, RecordingConfig, ChunkPayload, FinalizePayload } from '../../shared/types'
import { RecordingCoordinator } from '../recording/RecordingCoordinator'
import { SettingsService, legacyDefaultOutputDir } from '../settings/SettingsService'
import { resolveOutputDir } from '../storage/DriveSelector'
import { getReplayBuffer } from './streaming'
import { logger } from '../logger'

const coordinator = new RecordingCoordinator()

export function getCoordinator(): RecordingCoordinator {
  return coordinator
}

export function registerRecordingHandlers(win: BrowserWindow): void {
  coordinator.setWindow(win)

  // Start recording: renderer sends the full config, coordinator spins up sessions
  ipcMain.handle(IPC.RECORDING_START, async (_event, config: RecordingConfig) => {
    try {
      const settings = SettingsService.get()
      // Checked at every start: best free drive in auto mode, switch under 20 GB free.
      const resolved = resolveOutputDir(config.outputDir || settings.outputDir, legacyDefaultOutputDir())
      const fullConfig: RecordingConfig = {
        ...config,
        outputDir: resolved.outputDir,
      }
      logger.info(`Recording output dir: ${resolved.outputDir}`)
      await coordinator.start(fullConfig)
      return { ok: true, outputDir: resolved.outputDir, warning: resolved.warning }
    } catch (err) {
      logger.error(`RECORDING_START error: ${err}`)
      return { ok: false, error: String(err) }
    }
  })

  ipcMain.handle(IPC.RECORDING_STOP, async () => {
    try {
      coordinator.stop()
      return { ok: true }
    } catch (err) {
      logger.error(`RECORDING_STOP error: ${err}`)
      return { ok: false, error: String(err) }
    }
  })

  ipcMain.handle(IPC.RECORDING_PAUSE, async () => {
    coordinator.pause()
    return { ok: true }
  })

  ipcMain.handle(IPC.RECORDING_RESUME, async () => {
    coordinator.resume()
    return { ok: true }
  })

  // Renderer sends video chunks as they arrive from MediaRecorder.ondataavailable
  ipcMain.on(IPC.RECORDING_CHUNK, (_event, payload: ChunkPayload) => {
    coordinator.writeChunk(payload)

    // Also feed to replay buffer if enabled
    const replayBuffer = getReplayBuffer()
    if (replayBuffer.isEnabled()) {
      replayBuffer.addChunk(Buffer.from(payload.data))
    }
  })

  // Renderer could not start capture for a session (e.g. window source not capturable):
  // drop the session so the app never sits in 'finalizing' on a 0-byte capture.
  ipcMain.handle(IPC.RECORDING_ABORT_SESSION, async (_event, payload: { sessionId: string; reason?: string }) => {
    try {
      await coordinator.abortSession(payload.sessionId, payload.reason)
      if (!win.isDestroyed()) {
        win.webContents.send(IPC.RECORDING_ERROR, {
          sessionId: payload.sessionId,
          error: payload.reason ?? 'capture failed to start',
        })
      }
      return { ok: true }
    } catch (err) {
      logger.error(`RECORDING_ABORT_SESSION error for session ${payload.sessionId}: ${err}`)
      return { ok: false, error: String(err) }
    }
  })

  // Renderer signals that MediaRecorder has fully stopped for a session
  ipcMain.handle(IPC.RECORDING_FINALIZE, async (_event, payload: FinalizePayload) => {
    try {
      await coordinator.finalizeSession(payload)
      return { ok: true }
    } catch (err) {
      logger.error(`RECORDING_FINALIZE error for session ${payload.sessionId}: ${err}`)
      if (!win.isDestroyed()) {
        win.webContents.send(IPC.RECORDING_ERROR, {
          sessionId: payload.sessionId,
          error: String(err),
        })
      }
      return { ok: false, error: String(err) }
    }
  })
}
