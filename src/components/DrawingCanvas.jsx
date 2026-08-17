import { useRef, useEffect, useCallback, useState, forwardRef, useImperativeHandle } from 'react'

/**
 * DrawingCanvas
 * Skeuomorphic LCD drawing surface — glowing green phosphor ink.
 * Canvas bg is always dark (#0a0f1c). Always-on (no isPowered gate).
 */
const DrawingCanvas = forwardRef(function DrawingCanvas({ onDraw, onClear }, ref) {
  const canvasRef = useRef(null)
  const isDrawing = useRef(false)
  const lastPos   = useRef(null)
  const [hasDraw, setHasDraw] = useState(false)

  const SIZE      = 280
  const LINE_W    = 18
  const INK_COLOR = '#39ff7a'
  const INK_GLOW  = 'rgba(57,255,122,0.60)'
  const BG_COLOR  = '#0a0f1c'

  /* ─── Init ─── */
  useEffect(() => {
    const ctx = canvasRef.current.getContext('2d')
    ctx.lineCap  = 'round'
    ctx.lineJoin = 'round'
    doClear()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* ─── Helpers ─── */
  const getPos = useCallback((e) => {
    const rect = canvasRef.current.getBoundingClientRect()
    const sx = canvasRef.current.width  / rect.width
    const sy = canvasRef.current.height / rect.height
    if (e.touches) return {
      x: (e.touches[0].clientX - rect.left) * sx,
      y: (e.touches[0].clientY - rect.top)  * sy,
    }
    return {
      x: (e.clientX - rect.left) * sx,
      y: (e.clientY - rect.top)  * sy,
    }
  }, [])

  const applyInkStyle = (ctx) => {
    ctx.strokeStyle = INK_COLOR
    ctx.fillStyle   = INK_COLOR
    ctx.shadowColor = INK_GLOW
    ctx.shadowBlur  = 16
    ctx.lineWidth   = LINE_W
  }

  const getPixelData = useCallback(() => {
    const off  = document.createElement('canvas')
    off.width  = 28; off.height = 28
    const octx = off.getContext('2d')
    octx.drawImage(canvasRef.current, 0, 0, 28, 28)
    const data = octx.getImageData(0, 0, 28, 28).data
    const px   = new Float32Array(784)
    for (let i = 0; i < 784; i++) px[i] = data[i * 4 + 1] / 255.0 // green channel
    return px
  }, [])

  const doClear = useCallback(() => {
    const ctx = canvasRef.current.getContext('2d')
    ctx.shadowBlur = 0
    ctx.fillStyle  = BG_COLOR
    ctx.fillRect(0, 0, SIZE, SIZE)
    setHasDraw(false)
    onClear?.()
  }, [onClear])

  /* ─── Event handlers ─── */
  const onStart = useCallback((e) => {
    e.preventDefault()
    isDrawing.current = true
    const pos = getPos(e)
    lastPos.current = pos
    const ctx = canvasRef.current.getContext('2d')
    applyInkStyle(ctx)
    ctx.beginPath()
    ctx.arc(pos.x, pos.y, LINE_W / 2, 0, Math.PI * 2)
    ctx.fill()
    setHasDraw(true)
  }, [getPos])

  const onMove = useCallback((e) => {
    if (!isDrawing.current) return
    e.preventDefault()
    const pos = getPos(e)
    const ctx = canvasRef.current.getContext('2d')
    applyInkStyle(ctx)
    ctx.beginPath()
    ctx.moveTo(lastPos.current.x, lastPos.current.y)
    ctx.lineTo(pos.x, pos.y)
    ctx.stroke()
    lastPos.current = pos
    onDraw?.(getPixelData())
  }, [getPos, onDraw, getPixelData])

  const onStop = useCallback(() => {
    if (isDrawing.current) onDraw?.(getPixelData())
    isDrawing.current = false
    lastPos.current   = null
  }, [onDraw, getPixelData])

  useImperativeHandle(ref, () => ({ clear: doClear, getPixelData }), [doClear, getPixelData])

  return (
    <div className="flex flex-col items-center gap-3">
      {/* LCD Screen */}
      <div className="lcd lcd-flicker" style={{ width: SIZE, height: SIZE, lineHeight: 0 }}>
        <div className="lcd-grid"     />
        <div className="lcd-scan"     />
        <div className="lcd-glare"    />
        <div className="lcd-vignette" />
        <canvas
          ref={canvasRef}
          width={SIZE} height={SIZE}
          className="draw-canvas"
          style={{ width: SIZE, height: SIZE }}
          onMouseDown={onStart} onMouseMove={onMove}
          onMouseUp={onStop}    onMouseLeave={onStop}
          onTouchStart={onStart} onTouchMove={onMove} onTouchEnd={onStop}
          id="drawing-canvas"
        />
      </div>

      {/* Status strip */}
      <div className="flex items-center justify-between w-full" style={{ maxWidth: SIZE }}>
        <div className="flex items-center gap-2">
          <div className={`s-led ${hasDraw ? 'green' : 'off'}`} />
          <span className="engrave-sm text-gray-600 dark:text-gray-400">
            {hasDraw ? 'Signal Received' : 'Awaiting Input'}
          </span>
        </div>
        <span className="engrave-sm text-gray-600 dark:text-gray-400">28×28</span>
      </div>
    </div>
  )
})

export default DrawingCanvas
