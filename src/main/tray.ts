import { Tray, Menu, nativeImage, app, BrowserWindow } from 'electron'
import path from 'path'
import { getCoordinator } from './ipc/recording'
import { getStreamingService } from './ipc/streaming'
import { logger } from './logger'

let tray: Tray | null = null

export function createTray(win: BrowserWindow): void {
  try {
    const iconPath = path.join(__dirname, '../../resources/tray-icon.png')
    const loaded = nativeImage.createFromPath(iconPath)
    const icon = loaded.isEmpty() ? createFallbackIcon() : loaded.resize({ width: 16, height: 16 })

    tray = new Tray(icon)
    tray.setToolTip('KijesticCam')
    updateTrayMenu(win)
    tray.on('double-click', () => {
      win.show()
      win.focus()
    })
  } catch (err) {
    logger.warn(`System tray unavailable: ${err}`)
  }
}

export function updateTrayMenu(win: BrowserWindow): void {
  if (!tray) return

  const coordinator = getCoordinator()
  const streaming = getStreamingService()
  const isRecording = coordinator.isActive()
  const isStreaming = streaming.isActive()

  const menu = Menu.buildFromTemplate([
    { label: 'KijesticCam', enabled: false },
    { type: 'separator' },
    {
      label: isRecording ? 'Stop Recording' : 'Show Window',
      click: () => {
        if (isRecording) coordinator.stop()
        else { win.show(); win.focus() }
      },
    },
    ...(isStreaming ? [{
      label: 'Stop Stream',
      click: () => streaming.stop(),
    }] : []),
    { label: 'Show Window', click: () => { win.show(); win.focus() } },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() },
  ])

  tray.setContextMenu(menu)
}

export function destroyTray(): void {
  tray?.destroy()
  tray = null
}

/**
 * Inline fallback 16x16 purple PNG (#7c6af7) used when the icon file is
 * missing or corrupt. Generated via raw PNG construction with Node zlib.
 */
function createFallbackIcon(): Electron.NativeImage {
  const zlib = require('zlib') as typeof import('zlib')
  const W = 16, H = 16

  function crc32(buf: Buffer): number {
    const t = new Uint32Array(256)
    for (let i = 0; i < 256; i++) {
      let c = i
      for (let j = 0; j < 8; j++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1
      t[i] = c
    }
    let c = 0xFFFFFFFF
    for (const b of buf) c = (c >>> 8) ^ t[(c ^ b) & 0xFF]
    return (c ^ 0xFFFFFFFF) >>> 0
  }

  function chunk(type: string, data: Buffer): Buffer {
    const len = Buffer.allocUnsafe(4); len.writeUInt32BE(data.length, 0)
    const tb = Buffer.from(type, 'ascii')
    const crcBuf = Buffer.allocUnsafe(4); crcBuf.writeUInt32BE(crc32(Buffer.concat([tb, data])), 0)
    return Buffer.concat([len, tb, data, crcBuf])
  }

  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  const ihdr = chunk('IHDR', Buffer.from([0, 0, 0, W, 0, 0, 0, H, 8, 2, 0, 0, 0]))
  const row = Buffer.alloc(1 + W * 3)
  for (let x = 0; x < W; x++) { row[1 + x * 3] = 0x7c; row[2 + x * 3] = 0x6a; row[3 + x * 3] = 0xf7 }
  const raw = Buffer.concat(Array.from({ length: H }, () => Buffer.from(row)))
  const idat = chunk('IDAT', zlib.deflateSync(raw))
  const iend = chunk('IEND', Buffer.alloc(0))

  return nativeImage.createFromBuffer(Buffer.concat([sig, ihdr, idat, iend]))
}
