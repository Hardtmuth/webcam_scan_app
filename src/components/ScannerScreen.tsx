import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { jsPDF } from 'jspdf'
import {
  ActionIcon,
  Alert,
  Badge,
  Box,
  Button,
  Center,
  Group,
  Loader,
  Paper,
  SegmentedControl,
  Stack,
  Text,
  Title,
  Tooltip
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import {
  IconAlertCircle,
  IconCamera,
  IconChevronLeft,
  IconChevronRight,
  IconCrop,
  IconFileTypePdf,
  IconPhoto,
  IconPrinter,
  IconRotateClockwise2,
  IconTrash
} from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global {
  interface Window {
    cv: any
  }
}
/* eslint-enable @typescript-eslint/no-explicit-any */

interface ScannedPage {
  id: string
  src: string
  rotation: number
  type: 'scan' | 'photo'
}

const A4_RATIO = 210 / 297
const CAMERA_ROTATION_DEG = 90
const PORTRAIT_STREAM_ROTATION_DEG = 180

type ScanFilter = 'color' | 'grayscale'

export function ScannerScreen() {
  const { t } = useTranslation()

  const videoRef = useRef<HTMLVideoElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const pagesScrollRef = useRef<HTMLDivElement | null>(null)

  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)
  const [isCapturing, setIsCapturing] = useState(false)
  const [pages, setPages] = useState<ScannedPage[]>([])
  const [error, setError] = useState<string | null>(null)
  const [isOpenCvReady, setIsOpenCvReady] = useState(false)
  const [opencvFailed, setOpencvFailed] = useState(false)
  const [hasDocumentInFrame, setHasDocumentInFrame] = useState(false)
  const [isLandscapeStream, setIsLandscapeStream] = useState(true)
  const [filter, setFilter] = useState<ScanFilter>('color')
  const lastPointsRef = useRef<number[] | null>(null)

  const rotationDeg = isLandscapeStream ? CAMERA_ROTATION_DEG : PORTRAIT_STREAM_ROTATION_DEG
  const rotationRad = (rotationDeg * Math.PI) / 180
  const isQuarterTurn = isLandscapeStream && rotationDeg % 180 !== 0

  const mediaStyle: CSSProperties = isQuarterTurn
    ? {
        position: 'absolute',
        top: '50%',
        left: '50%',
        width: `${100 / A4_RATIO}%`,
        height: `${A4_RATIO * 100}%`,
        transform: `translate(-50%, -50%) rotate(${rotationDeg}deg)`,
        objectFit: 'cover',
        pointerEvents: 'none'
      }
    : {
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        transform: `rotate(${rotationDeg}deg)`,
        objectFit: 'cover',
        pointerEvents: 'none'
      }

  useEffect(() => {
    let attempts = 0
    const maxAttempts = 150 // ~15s
    const checkOpenCV = () => {
      if (window.cv && window.cv.Mat) {
        setIsOpenCvReady(true)
        return
      }
      attempts += 1
      if (attempts >= maxAttempts) {
        setOpencvFailed(true)
        return
      }
      setTimeout(checkOpenCV, 100)
    }
    checkOpenCV()
  }, [])

  /* eslint-disable @typescript-eslint/no-explicit-any */
  useEffect(() => {
    let stream: MediaStream | null = null
    let animationFrameId: number
    let stopped = false
    let cap: any = null
    let src: any = null
    let smallSrc: any = null
    let dst: any = null
    let contours: any = null
    let hierarchy: any = null

    const startCamera = async () => {
      try {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              width: { exact: 2560 },
              height: { exact: 1440 },
              facingMode: 'environment'
            },
            audio: false
          })
        } catch (e) {
          if ((e as { name?: string })?.name !== 'OverconstrainedError') throw e
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              width: { ideal: 2560 },
              height: { ideal: 1440 },
              facingMode: 'environment'
            },
            audio: false
          })
        }

        const [track] = stream.getVideoTracks()
        const capabilities =
          track && typeof track.getCapabilities === 'function'
            ? (track.getCapabilities() as MediaTrackCapabilities & { focusMode?: string[] })
            : undefined
        if (
          track &&
          capabilities?.focusMode?.includes('continuous') &&
          typeof track.applyConstraints === 'function'
        ) {
          try {
            await track.applyConstraints({
              advanced: [{ focusMode: 'continuous' } as unknown as MediaTrackConstraintSet]
            })
          } catch {
            // ignore
          }
        }

        if (videoRef.current) {
          videoRef.current.srcObject = stream
          videoRef.current.onloadedmetadata = () => {
            if (!videoRef.current) return
            const width = videoRef.current.videoWidth
            const height = videoRef.current.videoHeight
            videoRef.current.width = width
            videoRef.current.height = height
            console.info(`[scanner] stream ${width}x${height}`)
            setIsLandscapeStream(width > height)
            if (isOpenCvReady) initOpenCVProcessing()
          }
        }
      } catch (err) {
        setError(t('errors.cameraAccessDenied'))
        console.error(err)
      }
    }

    const initOpenCVProcessing = () => {
      const video = videoRef.current
      const overlayCanvas = overlayCanvasRef.current
      if (!video || !overlayCanvas || !window.cv) return

      const cv = window.cv
      const DETECT_MAX = 640
      const detectScale = Math.min(1, DETECT_MAX / Math.max(video.width, video.height))
      const detectW = Math.max(1, Math.round(video.width * detectScale))
      const detectH = Math.max(1, Math.round(video.height * detectScale))
      const pointScaleX = video.width / detectW
      const pointScaleY = video.height / detectH

      overlayCanvas.width = detectW
      overlayCanvas.height = detectH

      cap = new cv.VideoCapture(video)
      src = new cv.Mat(video.height, video.width, cv.CV_8UC4)
      smallSrc = new cv.Mat(detectH, detectW, cv.CV_8UC4)
      dst = new cv.Mat(detectH, detectW, cv.CV_8UC1)
      contours = new cv.MatVector()
      hierarchy = new cv.Mat()

      const processVideo = () => {
        try {
          if (!videoRef.current || videoRef.current.paused || videoRef.current.ended) return

          cap.read(src)
          cv.resize(src, smallSrc, new cv.Size(detectW, detectH), 0, 0, cv.INTER_AREA)
          cv.cvtColor(smallSrc, dst, cv.COLOR_RGBA2GRAY)

          const ksize = new cv.Size(5, 5)
          cv.GaussianBlur(dst, dst, ksize, 0, 0, cv.BORDER_DEFAULT)
          cv.Canny(dst, dst, 75, 200, 3, false)

          const M = cv.Mat.ones(3, 3, cv.CV_8U)
          cv.dilate(
            dst,
            dst,
            M,
            new cv.Point(-1, -1),
            1,
            cv.BORDER_CONSTANT,
            cv.morphologyDefaultBorderValue()
          )
          M.delete()

          cv.findContours(dst, contours, hierarchy, cv.RETR_LIST, cv.CHAIN_APPROX_SIMPLE)

          let maxArea = 0
          let pageContour: any = null
          const frameArea = detectW * detectH

          for (let i = 0; i < contours.size(); ++i) {
            const contour = contours.get(i)
            const area = cv.contourArea(contour)
            if (area > frameArea * 0.1) {
              const peri = cv.arcLength(contour, true)
              const approx = new cv.Mat()
              cv.approxPolyDP(contour, approx, 0.02 * peri, true)
              if (approx.rows === 4 && area > maxArea) {
                maxArea = area
                if (pageContour) pageContour.delete()
                pageContour = approx
              } else {
                approx.delete()
              }
            }
            contour.delete()
          }

          const ctx = overlayCanvas.getContext('2d', { willReadFrequently: true })
          if (ctx) {
            ctx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height)
            if (pageContour) {
              setHasDocumentInFrame(true)
              const points: number[] = Array.from(pageContour.data32S as ArrayLike<number>)
              for (let i = 0; i < points.length; i += 2) {
                points[i] = Math.round(points[i] * pointScaleX)
                points[i + 1] = Math.round(points[i + 1] * pointScaleY)
              }
              lastPointsRef.current = points

              ctx.strokeStyle = '#00FF00'
              ctx.lineWidth = 4
              ctx.beginPath()
              const d = pageContour.data32S
              ctx.moveTo(d[0], d[1])
              ctx.lineTo(d[2], d[3])
              ctx.lineTo(d[4], d[5])
              ctx.lineTo(d[6], d[7])
              ctx.closePath()
              ctx.stroke()
              pageContour.delete()
            } else {
              setHasDocumentInFrame(false)
            }
          }
        } catch (e) {
          console.error(t('errors.opencvFrameProcessing'), e)
        } finally {
          if (!stopped) animationFrameId = requestAnimationFrame(processVideo)
        }
      }

      animationFrameId = requestAnimationFrame(processVideo)
    }

    if (isOpenCvReady) startCamera()

    return () => {
      stopped = true
      cancelAnimationFrame(animationFrameId)
      if (stream) stream.getTracks().forEach((track) => track.stop())
      if (src) src.delete()
      if (smallSrc) smallSrc.delete()
      if (dst) dst.delete()
      if (contours) contours.delete()
      if (hierarchy) hierarchy.delete()
    }
  }, [t, isOpenCvReady])

  const enhanceDocument = (mat: any, mode: ScanFilter) => {
    const cv = window.cv
    if (!cv || !mat || mode === 'color') return mat

    if (mode === 'grayscale') {
      const gray = new cv.Mat()
      cv.cvtColor(mat, gray, cv.COLOR_RGBA2GRAY)
      const rgba = new cv.Mat()
      cv.cvtColor(gray, rgba, cv.COLOR_GRAY2RGBA)
      gray.delete()
      mat.delete()
      return rgba
    }

    return mat
  }

  const takeNormalPhoto = () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    canvas.width = isQuarterTurn ? video.videoHeight : video.videoWidth
    canvas.height = isQuarterTurn ? video.videoWidth : video.videoHeight

    ctx.translate(canvas.width / 2, canvas.height / 2)
    ctx.rotate(rotationRad)
    ctx.drawImage(video, -video.videoWidth / 2, -video.videoHeight / 2, video.videoWidth, video.videoHeight)
    ctx.setTransform(1, 0, 0, 1, 0, 0)

    const newPage: ScannedPage = {
      id: Date.now().toString(),
      src: canvas.toDataURL('image/png'),
      rotation: 0,
      type: 'photo'
    }
    setPages((prev) => [...prev, newPage])
  }

  const takeCroppedPhoto = async () => {
    if (isCapturing) return
    const video = videoRef.current
    const canvas = canvasRef.current
    const cv = window.cv
    if (!video || !canvas || !cv || !lastPointsRef.current) return

    setIsCapturing(true)
    try {
      const pts = lastPointsRef.current
      const origPoints = [
        { x: pts[0], y: pts[1] },
        { x: pts[2], y: pts[3] },
        { x: pts[4], y: pts[5] },
        { x: pts[6], y: pts[7] }
      ]

      const sortedByX = [...origPoints].sort((a, b) => a.x - b.x)
      const leftMost = [sortedByX[0], sortedByX[1]]
      const rightMost = [sortedByX[2], sortedByX[3]]

      const tl = leftMost[0].y < leftMost[1].y ? leftMost[0] : leftMost[1]
      const bl = leftMost[0].y < leftMost[1].y ? leftMost[1] : leftMost[0]
      const tr = rightMost[0].y < rightMost[1].y ? rightMost[0] : rightMost[1]
      const br = rightMost[0].y < rightMost[1].y ? rightMost[1] : rightMost[0]

      const widthA = Math.hypot(br.x - bl.x, br.y - bl.y)
      const widthB = Math.hypot(tr.x - tl.x, tr.y - tl.y)
      const maxWidth = Math.round(Math.max(widthA, widthB))

      const heightA = Math.hypot(tr.x - br.x, tr.y - br.y)
      const heightB = Math.hypot(tl.x - bl.x, tl.y - bl.y)
      const maxHeight = Math.round(Math.max(heightA, heightB))

      canvas.width = isQuarterTurn ? maxHeight : maxWidth
      canvas.height = isQuarterTurn ? maxWidth : maxHeight

      const srcCoords = cv.matFromArray(4, 1, cv.CV_32FC2, [tl.x, tl.y, tr.x, tr.y, br.x, br.y, bl.x, bl.y])
      const dstCoords = cv.matFromArray(4, 1, cv.CV_32FC2, [0, 0, maxWidth, 0, maxWidth, maxHeight, 0, maxHeight])
      const dsize = new cv.Size(maxWidth, maxHeight)
      const M = cv.getPerspectiveTransform(srcCoords, dstCoords)

      const FRAME_COUNT = 5
      const FRAME_INTERVAL_MS = 90
      let bestFrame: any = null
      let bestScore = -1
      const frameCap = new cv.VideoCapture(video)

      for (let i = 0; i < FRAME_COUNT; i++) {
        const frame = new cv.Mat(video.videoHeight, video.videoWidth, cv.CV_8UC4)
        frameCap.read(frame)

        const warped = new cv.Mat(maxHeight, maxWidth, cv.CV_8UC4)
        cv.warpPerspective(frame, warped, M, dsize, cv.INTER_CUBIC, cv.BORDER_CONSTANT, new cv.Scalar())
        frame.delete()

        const gray = new cv.Mat()
        cv.cvtColor(warped, gray, cv.COLOR_RGBA2GRAY)
        const laplacian = new cv.Mat()
        cv.Laplacian(gray, laplacian, cv.CV_64F)
        const mean = new cv.Mat()
        const stddev = new cv.Mat()
        cv.meanStdDev(laplacian, mean, stddev)
        const score = stddev.data64F[0] ** 2
        gray.delete()
        laplacian.delete()
        mean.delete()
        stddev.delete()

        if (score > bestScore) {
          if (bestFrame) bestFrame.delete()
          bestFrame = warped
          bestScore = score
        } else {
          warped.delete()
        }

        if (i < FRAME_COUNT - 1) {
          await new Promise<void>((resolve) => setTimeout(resolve, FRAME_INTERVAL_MS))
        }
      }

      srcCoords.delete()
      dstCoords.delete()
      M.delete()

      if (!bestFrame) return

      const blurred = new cv.Mat()
      const sharpened = new cv.Mat()
      cv.GaussianBlur(bestFrame, blurred, new cv.Size(0, 0), 1.2)
      cv.addWeighted(bestFrame, 1.6, blurred, -0.6, 0, sharpened)
      blurred.delete()
      bestFrame.delete()

      const output = enhanceDocument(sharpened, filter)
      const rectified = document.createElement('canvas')
      rectified.width = maxWidth
      rectified.height = maxHeight
      cv.imshow(rectified, output)
      output.delete()

      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      if (ctx) {
        ctx.translate(canvas.width / 2, canvas.height / 2)
        ctx.rotate(rotationRad)
        ctx.drawImage(rectified, -maxWidth / 2, -maxHeight / 2, maxWidth, maxHeight)
        ctx.setTransform(1, 0, 0, 1, 0, 0)
      }

      const newPage: ScannedPage = {
        id: Date.now().toString(),
        src: canvas.toDataURL('image/png'),
        rotation: 0,
        type: 'scan'
      }
      setPages((prev) => [...prev, newPage])
    } catch (e) {
      console.error(t('errors.opencvPerspectiveCorrection'), e)
      notifications.show({ color: 'red', message: t('errors.opencvPerspectiveCorrection') })
    } finally {
      setIsCapturing(false)
    }
  }
  /* eslint-enable @typescript-eslint/no-explicit-any */

  const rotatePage = (id: string) => {
    setPages((prev) => prev.map((p) => (p.id === id ? { ...p, rotation: (p.rotation + 90) % 360 } : p)))
  }

  const deletePage = (id: string) => {
    setPages((prev) => prev.filter((p) => p.id !== id))
  }

  const updateScrollButtons = useCallback(() => {
    const el = pagesScrollRef.current
    if (!el) {
      setCanScrollLeft(false)
      setCanScrollRight(false)
      return
    }
    setCanScrollLeft(el.scrollLeft > 1)
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 1)
  }, [])

  const scrollPages = (direction: -1 | 1) => {
    const el = pagesScrollRef.current
    if (!el) return
    el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: 'smooth' })
  }

  useEffect(() => {
    updateScrollButtons()
    const el = pagesScrollRef.current
    if (!el) return
    const observer = new ResizeObserver(updateScrollButtons)
    observer.observe(el)
    return () => observer.disconnect()
  }, [pages.length, updateScrollButtons])

  const getRenderedPageCanvas = (page: ScannedPage): Promise<HTMLCanvasElement> => {
    return new Promise((resolve) => {
      const img = new Image()
      img.onload = () => {
        const canvas = document.createElement('canvas')
        const ctx = canvas.getContext('2d')
        if (!ctx) return resolve(canvas)
        if (page.rotation === 90 || page.rotation === 270) {
          canvas.width = img.height
          canvas.height = img.width
        } else {
          canvas.width = img.width
          canvas.height = img.height
        }
        ctx.translate(canvas.width / 2, canvas.height / 2)
        ctx.rotate((page.rotation * Math.PI) / 180)
        ctx.drawImage(img, -img.width / 2, -img.height / 2)
        resolve(canvas)
      }
      img.src = page.src
    })
  }

  const savePages = async () => {
    if (pages.length === 0) return
    try {
      const isScan = pages[0].type === 'scan'
      if (isScan) {
        const pdf = new jsPDF('p', 'mm', 'a4')
        for (let i = 0; i < pages.length; i++) {
          const renderedCanvas = await getRenderedPageCanvas(pages[i])
          const imgData = renderedCanvas.toDataURL('image/png')
          if (i > 0) pdf.addPage()
          const pdfWidth = pdf.internal.pageSize.getWidth()
          const pdfHeight = pdf.internal.pageSize.getHeight()
          pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight)
        }
        if (window.desktop?.savePdf) {
          const buffer = pdf.output('arraybuffer')
          const res = await window.desktop.savePdf({ defaultName: 'scan.pdf', buffer })
          if (res.canceled) return
        } else {
          pdf.save('scan.pdf')
        }
      } else {
        const images: Array<{ name: string; dataUrl: string }> = []
        for (let i = 0; i < pages.length; i++) {
          const renderedCanvas = await getRenderedPageCanvas(pages[i])
          images.push({
            name: `photo-${i + 1}.png`,
            dataUrl: renderedCanvas.toDataURL('image/png')
          })
        }
        if (window.desktop?.saveImages) {
          const res = await window.desktop.saveImages({ defaultPrefix: 'photo', images })
          if (res.canceled) return
        } else {
          for (const img of images) {
            const link = document.createElement('a')
            link.download = img.name
            link.href = img.dataUrl
            link.click()
          }
        }
      }
      notifications.show({ color: 'green', message: t('scanner.capturedTitle') + ': OK' })
    } catch (e) {
      console.error(e)
      notifications.show({ color: 'red', message: t('errors.saveFailed') })
    }
  }

  const printPages = async () => {
    if (pages.length === 0) return
    try {
      const images: string[] = []
      for (const page of pages) {
        const renderedCanvas = await getRenderedPageCanvas(page)
        images.push(renderedCanvas.toDataURL('image/png'))
      }
      if (window.desktop?.printImages) {
        const res = await window.desktop.printImages({ title: t('app.name'), images })
        if (!res.success && res.error) {
          notifications.show({ color: 'red', message: t('errors.printFailed') })
        }
        return
      }

      const iframe = document.createElement('iframe')
      iframe.style.position = 'fixed'
      iframe.style.right = '0'
      iframe.style.bottom = '0'
      iframe.style.width = '0'
      iframe.style.height = '0'
      iframe.style.border = 'none'
      document.body.appendChild(iframe)
      const iframeDoc = iframe.contentWindow?.document
      if (!iframeDoc) return
      const style = iframeDoc.createElement('style')
      style.textContent = `body{margin:0;display:flex;flex-direction:column;align-items:center}img{max-width:100%;page-break-after:always;margin-bottom:20px}`
      iframeDoc.head.appendChild(style)
      for (const src of images) {
        const img = iframeDoc.createElement('img')
        img.src = src
        iframeDoc.body.appendChild(img)
      }
      iframe.contentWindow?.focus()
      iframe.contentWindow?.print()
      setTimeout(() => document.body.removeChild(iframe), 1000)
    } catch (e) {
      console.error(e)
      notifications.show({ color: 'red', message: t('errors.printFailed') })
    }
  }

  const saveLabel = pages[0]?.type === 'photo' ? t('scanner.saveImages') : t('scanner.savePdf')
  const SaveIcon = pages[0]?.type === 'photo' ? IconPhoto : IconFileTypePdf

  return (
    <Stack gap="md">
      <div>
        <Title order={2}>{t('scanner.title')}</Title>
        <Text c="dimmed">{t('scanner.subtitle')}</Text>
      </div>

      {opencvFailed && (
        <Alert icon={<IconAlertCircle size={16} />} color="red" title={t('scanner.opencvLoadingTitle')}>
          {t('scanner.opencvError')}
        </Alert>
      )}

      {error && (
        <Alert icon={<IconAlertCircle size={16} />} color="red">
          {error}
        </Alert>
      )}

      <Paper withBorder radius="md" p="md">
        <Stack gap="md">
          <Box className="scanner-camera" aria-label={t('scanner.frameLabel')}>
            {!isOpenCvReady && !opencvFailed ? (
              <Center h="100%">
                <Stack align="center" gap="xs">
                  <Loader />
                  <Text size="sm" c="dimmed">{t('scanner.opencvLoadingDescription')}</Text>
                </Stack>
              </Center>
            ) : (
              <>
                <video ref={videoRef} autoPlay playsInline muted style={mediaStyle} />
                <canvas ref={overlayCanvasRef} className="scanner-overlay" style={mediaStyle} />
              </>
            )}
          </Box>

          <Group justify="center">
            <SegmentedControl
              value={filter}
              onChange={(value) => setFilter(value as ScanFilter)}
              data={[
                { value: 'color', label: t('scanner.filterColor') },
                { value: 'grayscale', label: t('scanner.filterGrayscale') }
              ]}
            />
          </Group>

          <Group justify="center">
            <Button
              variant="light"
              leftSection={<IconCamera size={18} />}
              onClick={takeNormalPhoto}
              disabled={!isOpenCvReady}
            >
              {t('scanner.capturePhoto')}
            </Button>
            <Button
              leftSection={<IconCrop size={18} />}
              onClick={takeCroppedPhoto}
              disabled={!isOpenCvReady || !hasDocumentInFrame || isCapturing}
              loading={isCapturing}
            >
              {t('scanner.scanDocument')}
            </Button>
          </Group>

          {!hasDocumentInFrame && isOpenCvReady && !error && (
            <Text size="sm" c="dimmed" ta="center">{t('scanner.noDocument')}</Text>
          )}
        </Stack>
      </Paper>

      <Paper withBorder radius="md" p="md">
        <Stack gap="sm">
          <Group justify="space-between">
            <Group gap="xs">
              <Title order={4}>{t('scanner.capturedTitle')}</Title>
              <Badge variant="light">{pages.length}</Badge>
            </Group>
            <Group gap="xs">
              <Button
                variant="light"
                size="xs"
                leftSection={<SaveIcon size={16} />}
                onClick={savePages}
                disabled={pages.length === 0}
              >
                {saveLabel}
              </Button>
              <Button
                variant="light"
                size="xs"
                leftSection={<IconPrinter size={16} />}
                onClick={printPages}
                disabled={pages.length === 0}
              >
                {t('scanner.print')}
              </Button>
            </Group>
          </Group>

          {pages.length === 0 ? (
            <Text c="dimmed" size="sm">{t('scanner.capturedEmpty')}</Text>
          ) : (
            <Group gap="xs" wrap="nowrap" align="stretch">
              <ActionIcon
                variant="subtle"
                size="lg"
                onClick={() => scrollPages(-1)}
                disabled={!canScrollLeft}
                aria-label={t('scanner.scrollLeft')}
              >
                <IconChevronLeft />
              </ActionIcon>

              <div
                ref={pagesScrollRef}
                className="scanner-pages"
                onScroll={updateScrollButtons}
                style={{ flex: 1 }}
              >
                {pages.map((page, index) => (
                  <div key={page.id} className="scanner-page">
                    <div className="scanner-page-preview">
                      <img
                        src={page.src}
                        alt={`${t('scanner.page')} ${index + 1}`}
                        style={{ transform: `rotate(${page.rotation}deg)` }}
                      />
                      <span className="scanner-page-number">{index + 1}</span>
                    </div>
                    <div className="scanner-page-actions">
                      <Tooltip label={t('scanner.rotate')}>
                        <ActionIcon variant="light" onClick={() => rotatePage(page.id)} aria-label={t('scanner.rotate')}>
                          <IconRotateClockwise2 size={16} />
                        </ActionIcon>
                      </Tooltip>
                      <Tooltip label={t('scanner.delete')} color="red">
                        <ActionIcon variant="light" color="red" onClick={() => deletePage(page.id)} aria-label={t('scanner.delete')}>
                          <IconTrash size={16} />
                        </ActionIcon>
                      </Tooltip>
                    </div>
                  </div>
                ))}
              </div>

              <ActionIcon
                variant="subtle"
                size="lg"
                onClick={() => scrollPages(1)}
                disabled={!canScrollRight}
                aria-label={t('scanner.scrollRight')}
              >
                <IconChevronRight />
              </ActionIcon>
            </Group>
          )}
        </Stack>
      </Paper>

      <canvas ref={canvasRef} className="hidden-canvas" />
    </Stack>
  )
}
