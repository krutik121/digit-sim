import { useRef, useEffect } from 'react'

/**
 * PixelMatrix – 28×28 mini-display showing the downsampled input.
 * Skeuomorphic LCD panel (always dark). Theme-agnostic.
 *
 * Props:
 *   pixels  – Float32Array(784) | null
 *   compact – if true, renders only the screen element (no surrounding labels)
 */
export default function PixelMatrix({ pixels, compact = false }) {
  const canvasRef = useRef(null)
  const SIZE = 84 // 28 × 3px per cell

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#0a0f1c'
    ctx.fillRect(0, 0, SIZE, SIZE)
    if (!pixels) return

    const cell = SIZE / 28
    for (let y = 0; y < 28; y++) {
      for (let x = 0; x < 28; x++) {
        const v = pixels[y * 28 + x]
        if (v < 0.05) continue
        const alpha = Math.min(1, v * 1.2)
        ctx.shadowBlur  = v > 0.5 ? 4 : 1
        ctx.shadowColor = `rgba(57,255,122,${alpha * 0.8})`
        ctx.fillStyle   = `rgba(57,${Math.round(180 + 75 * v)},${Math.round(80 * v)},${alpha})`
        ctx.fillRect(x * cell + 0.5, y * cell + 0.5, cell - 1, cell - 1)
      }
    }
  }, [pixels, SIZE])

  const screen = (
    <div className="px-matrix" style={{ width: SIZE, height: SIZE, lineHeight: 0 }}>
      <div className="px-matrix-grid" />
      <canvas
        ref={canvasRef}
        width={SIZE} height={SIZE}
        style={{ width: SIZE, height: SIZE, display: 'block', position: 'relative', zIndex: 0 }}
        id="pixel-matrix"
      />
    </div>
  )

  if (compact) return screen

  return (
    <div className="flex flex-col items-center gap-2">
      <span className="engrave-sm text-gray-600 dark:text-gray-400">Machine Vision</span>
      {screen}
      <span className="engrave-sm text-gray-600 dark:text-gray-400" style={{ fontSize: '0.5rem' }}>28 × 28 MNIST INPUT</span>
    </div>
  )
}
