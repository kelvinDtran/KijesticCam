import { ipcMain, BrowserWindow } from 'electron'
import { IPC, StreamSettings } from '../../shared/types'
import { StreamingService } from '../streaming/StreamingService'
import { ReplayBuffer } from '../streaming/ReplayBuffer'
import { SettingsService } from '../settings/SettingsService'
import { logger } from '../logger'

const streamingService = new StreamingService()
const replayBuffer = new ReplayBuffer()

export function getStreamingService(): StreamingService {
  return streamingService
}

export function getReplayBuffer(): ReplayBuffer {
  return replayBuffer
}

export function registerStreamingHandlers(win: BrowserWindow): void {
  streamingService.setWindow(win)
  replayBuffer.setWindow(win)

  // Configure replay buffer from current settings
  const settings = SettingsService.get()
  replayBuffer.configure(settings.advanced, settings.video, settings.audio, settings.outputDir)

  ipcMain.handle(IPC.STREAM_START, async (_event, streamSettings?: StreamSettings) => {
    try {
      const s = streamSettings ?? SettingsService.get().stream
      streamingService.start(s)
      return { ok: true }
    } catch (err) {
      logger.error(`STREAM_START error: ${err}`)
      return { ok: false, error: String(err) }
    }
  })

  ipcMain.handle(IPC.STREAM_STOP, async () => {
    try {
      streamingService.stop()
      return { ok: true }
    } catch (err) {
      logger.error(`STREAM_STOP error: ${err}`)
      return { ok: false, error: String(err) }
    }
  })

  // Stream chunks (renderer → main, same as recording chunks but for stream)
  ipcMain.on(IPC.STREAM_CHUNK, (_event, payload: { data: Uint8Array }) => {
    streamingService.writeChunk(Buffer.from(payload.data))
  })

  // Replay buffer save
  ipcMain.handle(IPC.REPLAY_SAVE, async () => {
    try {
      const filePath = await replayBuffer.save()
      return { ok: true, filePath }
    } catch (err) {
      logger.error(`REPLAY_SAVE error: ${err}`)
      return { ok: false, error: String(err) }
    }
  })
}
