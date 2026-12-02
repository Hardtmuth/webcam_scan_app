export default {
  app: {
    name: 'Webcam Scan',
    language: 'Language'
  },
  scanner: {
    title: 'Document Scanning',
    subtitle: 'Place the document in frame and check the borders',
    statusReady: 'Point the camera at the document',
    capturePhoto: 'Take Photo',
    scanDocument: 'Scan',
    frameLabel: 'Camera area',
    cameraNotReadyTitle: 'Camera not ready',
    cameraNotReadyDescription: 'Check camera connection and system permissions',
    opencvLoadingTitle: 'Loading OpenCV',
    opencvLoadingDescription: 'Preparing computer vision module…',
    filterLabel: 'Processing',
    filterColor: 'Color',
    filterGrayscale: 'Grayscale',
    capturedTitle: 'Pages',
    capturedEmpty: 'Scanned pages will appear here',
    scrollLeft: 'Scroll left',
    scrollRight: 'Scroll right',
    page: 'Page',
    rotate: 'Rotate',
    delete: 'Delete',
    savePdf: 'Save PDF',
    saveImages: 'Save Images',
    print: 'Print',
    noDocument: 'No document detected in frame',
    opencvError: 'Failed to load OpenCV'
  },
  errors: {
    cameraAccessDenied: 'Camera access denied. Check system and app permissions.',
    opencvFrameProcessing: 'Frame processing error: ',
    opencvPerspectiveCorrection: 'Perspective correction error: ',
    saveFailed: 'Failed to save file',
    printFailed: 'Failed to print'
  }
}
