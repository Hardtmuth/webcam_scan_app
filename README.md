# Webcam Scan

Standalone desktop document scanning app built from the prepared `ScannerScreen` node.

## Stack

- Electron + electron-vite
- React 19 + TypeScript
- Mantine UI
- OpenCV.js (local, `public/opencv.js`)
- jsPDF
- i18next (RU/EN)

## Features

- Camera preview and capture
- Document detection and perspective correction (OpenCV.js)
- Multi-frame capture with sharpest frame selection
- Color / Grayscale processing
- Photo and scan modes
- Multi-page session: rotate, delete, reorder by capture flow
- Export PDF (native save dialog in desktop app)
- Save images (native save dialog in desktop app)
- Print via system print dialog
- RU/EN interface

## Development

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

### Windows artifacts (NSIS + portable)

```bash
npm run build:win
```

Artifacts are written to `release/`.

## Linux -> Windows build notes

This project is configured to produce both:

- `Webcam Scan-Setup-<version>.exe` (NSIS installer)
- `Webcam Scan-Portable-<version>.exe` (portable)

Current Linux build check:

- `npm run build` — OK
- `npm run build:win:portable` — OK, produced `release/Webcam Scan-Portable-0.1.0.exe`
- `npm run build:win:nsis` — failed on this Linux machine: `spawn wine ENOENT` (Wine not installed)

If NSIS build fails on Linux:

1. Install Wine, or
2. Build on Windows/CI: `npm install && npm run build:win`

## Windows VM smoke checklist

- App launches (installer and portable).
- Camera permission granted and preview visible.
- Document contour detection works.
- Scan captures cropped/rectified document.
- Photo capture works.
- Grayscale filter works.
- Rotate/delete pages works.
- Save PDF opens native dialog and writes file.
- Save images opens native dialog/folder picker and writes files.
- Print opens system print dialog.
- RU/EN switch works.

## Project origin

Scanner logic migrated from `/home/link/Documents/github/hexly_ind_practice` (`ScannerScreen.tsx`).
