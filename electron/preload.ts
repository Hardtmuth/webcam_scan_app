import { contextBridge, ipcRenderer } from 'electron'
import { IPC, SaveImagesRequest, SavePdfRequest, PrintImagesRequest } from './ipc'

const api = {
  savePdf: (req: SavePdfRequest) => ipcRenderer.invoke(IPC.SAVE_PDF, req),
  saveImages: (req: SaveImagesRequest) => ipcRenderer.invoke(IPC.SAVE_IMAGES, req),
  printImages: (req: PrintImagesRequest) => ipcRenderer.invoke(IPC.PRINT_IMAGES, req),
  platform: process.platform
}

contextBridge.exposeInMainWorld('desktop', api)

export type DesktopApi = typeof api
