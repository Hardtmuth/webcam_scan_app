import { app, BrowserWindow, dialog, ipcMain, session, shell } from 'electron'
import { join } from 'path'
import { writeFile } from 'fs/promises'
import { IPC, SaveImagesRequest, SavePdfRequest, PrintImagesRequest } from './ipc'

function createWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1280,
    height: 900,
    minWidth: 980,
    minHeight: 700,
    show: false,
    autoHideMenuBar: true,
    title: 'Webcam Scan',
    webPreferences: {
      preload: join(__dirname, '../preload/preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  win.on('ready-to-show', () => win.show())

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https:') || url.startsWith('http:')) {
      void shell.openExternal(url)
    }
    return { action: 'deny' }
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    void win.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    void win.loadFile(join(__dirname, '../renderer/index.html'))
  }

  return win
}

function setupPermissions(): void {
  const handler = (
    _wc: Electron.WebContents,
    permission: string,
    callback: (granted: boolean) => void
  ): void => {
    if (permission === 'media' || permission === 'mediaKeySystem' || permission === 'fullscreen') {
      callback(true)
      return
    }
    callback(false)
  }

  session.defaultSession.setPermissionRequestHandler(handler)
  session.defaultSession.setPermissionCheckHandler((_wc, permission) => {
    return permission === 'media' || permission === 'mediaKeySystem' || permission === 'fullscreen'
  })
}

function registerIpc(): void {
  ipcMain.handle(IPC.SAVE_PDF, async (_event, req: SavePdfRequest) => {
    const { canceled, filePath } = await dialog.showSaveDialog({
      title: 'Save PDF',
      defaultPath: req.defaultName || 'scan.pdf',
      filters: [{ name: 'PDF', extensions: ['pdf'] }]
    })
    if (canceled || !filePath) return { canceled: true }
    await writeFile(filePath, Buffer.from(req.buffer))
    return { canceled: false, filePath }
  })

  ipcMain.handle(IPC.SAVE_IMAGES, async (_event, req: SaveImagesRequest) => {
    if (!req.images?.length) return { canceled: true, savedPaths: [] }

    if (req.images.length === 1) {
      const img = req.images[0]
      const ext = img.dataUrl.startsWith('data:image/jpeg') ? 'jpg' : 'png'
      const { canceled, filePath } = await dialog.showSaveDialog({
        title: 'Save image',
        defaultPath: img.name || `scan.${ext}`,
        filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg'] }]
      })
      if (canceled || !filePath) return { canceled: true, savedPaths: [] }
      const data = dataUrlToBuffer(img.dataUrl)
      await writeFile(filePath, data)
      return { canceled: false, savedPaths: [filePath] }
    }

    const { canceled, filePaths } = await dialog.showOpenDialog({
      title: 'Select folder to save images',
      properties: ['openDirectory', 'createDirectory']
    })
    if (canceled || !filePaths?.[0]) return { canceled: true, savedPaths: [] }
    const dir = filePaths[0]
    const savedPaths: string[] = []
    for (let i = 0; i < req.images.length; i++) {
      const img = req.images[i]
      const ext = img.dataUrl.startsWith('data:image/jpeg') ? 'jpg' : 'png'
      const name = img.name || `${req.defaultPrefix || 'scan'}-${i + 1}.${ext}`
      const filePath = join(dir, name)
      await writeFile(filePath, dataUrlToBuffer(img.dataUrl))
      savedPaths.push(filePath)
    }
    return { canceled: false, savedPaths }
  })

  ipcMain.handle(IPC.PRINT_IMAGES, async (_event, req: PrintImagesRequest) => {
    if (!req.images?.length) return { success: false, error: 'No images to print' }

    const printWin = new BrowserWindow({
      show: false,
      width: 800,
      height: 1100,
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false
      }
    })

    const html = buildPrintHtml(req.images, req.title || 'Scan')
    const dataUrl = 'data:text/html;charset=utf-8,' + encodeURIComponent(html)

    try {
      await printWin.loadURL(dataUrl)
      await new Promise<void>((resolve) => setTimeout(resolve, 250))
      const success = await new Promise<boolean>((resolve) => {
        printWin.webContents.print({ silent: false, printBackground: true }, (ok, reason) => {
          if (!ok) console.error('Print failed:', reason)
          resolve(ok)
        })
      })
      return { success }
    } catch (err) {
      return { success: false, error: String(err) }
    } finally {
      if (!printWin.isDestroyed()) printWin.close()
    }
  })
}

function dataUrlToBuffer(dataUrl: string): Buffer {
  const comma = dataUrl.indexOf(',')
  const b64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl
  return Buffer.from(b64, 'base64')
}

function buildPrintHtml(images: string[], title: string): string {
  const imgs = images
    .map(
      (src) =>
        `<div class="page"><img src="${src}" /></div>`
    )
    .join('\n')
  return `<!doctype html><html><head><meta charset="UTF-8"><title>${escapeHtml(
    title
  )}</title><style>
    @page { size: A4 landscape; margin: 10mm; }
    html, body { margin: 0; padding: 0; background: #fff; }
    .page { page-break-after: always; display: flex; align-items: center; justify-content: center; min-height: calc(100vh - 20mm); }
    .page:last-child { page-break-after: auto; }
    img { max-width: 100%; max-height: calc(100vh - 20mm); object-fit: contain; display: block; }
  </style></head><body>${imgs}</body></html>`
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c))
}

app.whenReady().then(() => {
  setupPermissions()
  registerIpc()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
