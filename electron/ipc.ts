export const IPC = {
  SAVE_PDF: 'dialog:save-pdf',
  SAVE_IMAGES: 'dialog:save-images',
  PRINT_IMAGES: 'app:print-images'
} as const

export interface SavePdfRequest {
  defaultName?: string
  buffer: ArrayBuffer
}

export interface SavePdfResult {
  canceled: boolean
  filePath?: string
}

export interface SaveImagesRequest {
  defaultPrefix?: string
  images: Array<{ name: string; dataUrl: string }>
}

export interface SaveImagesResult {
  canceled: boolean
  savedPaths: string[]
}

export interface PrintImagesRequest {
  title?: string
  images: string[]
}

export interface PrintImagesResult {
  success: boolean
  error?: string
}

export interface DesktopApi {
  savePdf: (req: SavePdfRequest) => Promise<SavePdfResult>
  saveImages: (req: SaveImagesRequest) => Promise<SaveImagesResult>
  printImages: (req: PrintImagesRequest) => Promise<PrintImagesResult>
  platform: string
}
