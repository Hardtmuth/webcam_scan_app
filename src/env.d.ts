/// <reference types="vite/client" />

import type { DesktopApi } from '../electron/ipc'

declare global {
  interface Window {
    desktop?: DesktopApi
    cv: any
  }
}

export {}
