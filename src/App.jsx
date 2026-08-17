import { useState, useCallback, useRef, useEffect } from 'react'
import DrawingCanvas   from './components/DrawingCanvas'
import PixelMatrix     from './components/PixelMatrix'
import PredictionPanel from './components/PredictionPanel'

/* ─────────────────────────────────────────────────────────────
   INFERENCE ENGINE — pure math, defined at module scope so
   these functions are never re-created on component renders.
   Architecture: 784 ──ReLU──> 256 ──ReLU──> 64 ──Softmax──> 10
   JSON keys:    dense_1           dense_2        output_layer
   ───────────────────────────────────────────────────────────── */

const relu = (arr) => arr.map(v => Math.max(0, v))

const softmax = (arr) => {
  const max  = Math.max(...arr)                      // numerical stability
  const exps = arr.map(v => Math.exp(v - max))
  const sum  = exps.reduce((a, b) => a + b, 0)
  return exps.map(v => v / sum)
}

/** Forward pass through one dense layer.
 *  weights: [inputSize][outputSize]  (input-major, as exported by Keras)
 *  biases:  [outputSize] */
const applyDenseLayer = (input, weights, biases) => {
  const out = new Array(biases.length).fill(0)
  for (let j = 0; j < biases.length; j++) {
    let sum = biases[j]
    for (let i = 0; i < input.length; i++) sum += input[i] * weights[i][j]
    out[j] = sum
  }
  return out
}

/** Full forward pass — returns array of 10 softmax probabilities. */
const runInference = (pixels784, w) => {
  const h1 = relu(applyDenseLayer(pixels784, w['dense_1'].weights,     w['dense_1'].biases))
  const h2 = relu(applyDenseLayer(h1,        w['dense_2'].weights,     w['dense_2'].biases))
  const lo =      applyDenseLayer(h2,        w['output_layer'].weights, w['output_layer'].biases)
  return softmax(lo)
}

/* ─────────────────────────────────────────────────────────────
   NEUMORPHIC TAILWIND CLASS CONSTANTS
   These literal strings are defined here so Tailwind's scanner
   can detect all arbitrary-value shadow classes at build time.
   ───────────────────────────────────────────────────────────── */

/** Page & chassis base color */
const BG = 'bg-[#e0e5ec] dark:bg-[#1e1e24]'

/** Smooth colour transition on all themed elements */
const TR = 'transition-colors duration-300'

/** Extruded / raised neumorphic shadow */
const SHAD_OUT =
  'shadow-[8px_8px_16px_#a3b1c6,-8px_-8px_16px_#ffffff]' +
  ' dark:shadow-[8px_8px_16px_#151519,-8px_-8px_16px_#27272f]'

/** Recessed / inset neumorphic shadow */
const SHAD_IN =
  'shadow-[inset_8px_8px_16px_#a3b1c6,inset_-8px_-8px_16px_#ffffff]' +
  ' dark:shadow-[inset_8px_8px_16px_#151519,inset_-8px_-8px_16px_#27272f]'

/** Smaller extruded shadow for buttons */
const SHAD_OUT_SM =
  'shadow-[4px_4px_9px_#a3b1c6,-4px_-4px_9px_#ffffff]' +
  ' dark:shadow-[4px_4px_9px_#151519,-4px_-4px_9px_#27272f]'

/** Smaller inset shadow for button-active / screws */
const SHAD_IN_SM =
  'shadow-[inset_4px_4px_8px_#a3b1c6,inset_-4px_-4px_8px_#ffffff]' +
  ' dark:shadow-[inset_4px_4px_8px_#151519,inset_-4px_-4px_8px_#27272f]'

/** Raised sub-panel */
const PANEL = [BG, SHAD_OUT, TR,
  'rounded-[20px] border border-white/50 dark:border-white/[0.05]',
  'relative',
].join(' ')

/** Recessed inset trough */
const INSET = [BG, SHAD_IN, TR, 'rounded-[14px]'].join(' ')

/**
 * App – Handwritten Digit Classification Simulator
 * Dual-theme Neumorphic chassis + always-dark Skeuomorphic LCD panels
 * Always-on — no power switch required.
 */
export default function App() {
  /* ── Theme ── */
  const [isDark, setIsDark] = useState(() => {
    if (typeof window === 'undefined') return true
    const stored = localStorage.getItem('theme')
    if (stored) return stored === 'dark'   // honour saved preference
    return true                            // default → dark on first visit
  })

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark)
    localStorage.setItem('theme', isDark ? 'dark' : 'light')
  }, [isDark])

  const toggleTheme = useCallback(() => setIsDark(d => !d), [])

  /* ── Model weights ── */
  const [modelWeights, setModelWeights] = useState(null)

  useEffect(() => {
    fetch('/model/model_weights.json')
      .then(r => r.json())
      .then(data => setModelWeights(data))
      .catch(err => console.error('[Classifier] Failed to load weights:', err))
  }, [])

  /* ── Classifier state ── */
  const [predictions, setPredictions] = useState(new Array(10).fill(0.1))
  const [pixels28,    setPixels28]    = useState(null)
  const [isActive,    setIsActive]    = useState(false)
  const canvasRef = useRef(null)

  const handleDraw = useCallback((px) => {
    setPixels28(px)
    setIsActive(true)
    if (!modelWeights) return          // weights not yet fetched — skip
    const probs = runInference(Array.from(px), modelWeights)
    setPredictions(probs)
  }, [modelWeights])

  const handleClear = useCallback(() => {
    setPredictions(new Array(10).fill(0.1))
    setPixels28(null)
    setIsActive(false)
  }, [])

  const doClear = useCallback(() => canvasRef.current?.clear(), [])

  /* ── Background gradient (slight tint, theme-sensitive) ── */
  const bgGradient = isDark
    ? 'radial-gradient(ellipse 70% 50% at 20% 15%, rgba(57,255,122,0.025) 0%, transparent 60%)'
    : [
        'radial-gradient(ellipse 80% 60% at 15% 10%, rgba(255,255,255,0.35) 0%, transparent 60%)',
        'radial-gradient(ellipse 60% 80% at 85% 90%, rgba(163,177,198,0.45) 0%, transparent 60%)',
      ].join(', ')

  return (
    <div
      className={`min-h-screen flex items-center justify-center p-6 md:p-10 ${BG} ${TR}`}
      style={{ backgroundImage: bgGradient }}
    >
      {/*
        ╔══════════════════════════════════════════════════════╗
        ║  MACHINE CHASSIS — dual-theme Neumorphic shell       ║
        ╚══════════════════════════════════════════════════════╝
      */}
      <div
        className={[
          BG, SHAD_OUT, TR,
          'rounded-[36px]',
          'border border-white/60 dark:border-white/[0.06]',
          'w-full max-w-5xl relative',
        ].join(' ')}
        style={{ padding: '32px' }}
      >
        {/* ── Corner screws ── */}
        {['tl','tr','bl','br'].map(pos => (
          <div
            key={pos}
            className={`screw screw-${pos} ${BG} ${SHAD_OUT_SM} ${TR}`}
          />
        ))}

        {/* ── Header ─────────────────────────────────────── */}
        <div className="flex items-center justify-between mb-8">

          {/* Brand */}
          <div className="flex flex-col gap-1">
            <h1 className="engrave-title text-gray-800 dark:text-gray-100" style={{ fontSize: '0.85rem', letterSpacing: '0.3em' }}>
              Neural Digit Classifier
            </h1>
            <p className="engrave-sm text-gray-600 dark:text-gray-400" style={{ letterSpacing: '0.12em' }}>
              MNIST Simulator · Rev 2.0
            </p>
          </div>

          {/* Decorative vents */}
          <div className="vents hidden sm:flex">
            {Array.from({ length: 12 }, (_, i) => <div key={i} className="vent" />)}
          </div>

          {/* Theme toggle button */}
          <button
            onClick={toggleTheme}
            id="theme-toggle"
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className={[
              BG, SHAD_OUT_SM, TR,
              'flex items-center justify-center',
              'rounded-full border-none cursor-pointer',
              'text-gray-500 dark:text-gray-400',
              'hover:text-gray-700 dark:hover:text-gray-200',
              'active:shadow-[inset_4px_4px_8px_#a3b1c6,inset_-4px_-4px_8px_#ffffff]',
              'dark:active:shadow-[inset_4px_4px_8px_#151519,inset_-4px_-4px_8px_#27272f]',
              'active:scale-95',
            ].join(' ')}
            style={{ width: 44, height: 44 }}
          >
            {isDark
              ? /* ☀ Sun */
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="4"/>
                  <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>
                </svg>
              : /* ☽ Moon */
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
                </svg>
            }
          </button>
        </div>

        {/* ── Main 2-column grid ─────────────────────────── */}
        <div className="main-grid">

          {/* ══ LEFT — Input ══════════════════════════════ */}
          <div className="flex flex-col gap-6">

            {/* Drawing Pad panel — label sits outside so overflow-hidden never clips it */}
            <div className="flex flex-col gap-0">
              <div className="engrave-title text-gray-800 dark:text-gray-100 mb-3 text-center">Drawing Pad</div>
              <div className={`${PANEL} overflow-hidden`} style={{ padding: '16px 20px 20px' }}>
                <DrawingCanvas
                  ref={canvasRef}
                  onDraw={handleDraw}
                  onClear={handleClear}
                />
              </div>
            </div>

            {/* Controls + Machine Vision — flex row */}
            <div className={PANEL} style={{ padding: '20px' }}>
              <div className="flex items-stretch gap-5">

                {/* Clear Canvas button */}
                <div className="flex flex-col gap-2 flex-1">
                  <span className="engrave-sm text-gray-600 dark:text-gray-400">Canvas Control</span>
                  <button
                    onClick={doClear}
                    id="clear-btn"
                    className={[
                      BG, SHAD_OUT_SM, TR,
                      'flex items-center justify-center gap-2 flex-1',
                      'font-bold tracking-[0.08em] uppercase text-[0.68rem]',
                      'border-none rounded-[12px] cursor-pointer',
                      'relative overflow-hidden select-none',
                      /* clear accent */
                      'text-red-500/80 dark:text-red-400/80',
                      'hover:text-red-600 dark:hover:text-red-300',
                      /* pressed state */
                      'active:shadow-[inset_4px_4px_8px_#a3b1c6,inset_-4px_-4px_8px_#ffffff]',
                      'dark:active:shadow-[inset_4px_4px_8px_#151519,inset_-4px_-4px_8px_#27272f]',
                      'active:translate-y-[1px]',
                    ].join(' ')}
                    style={{ padding: '12px 20px' }}
                  >
                    {/* Top-edge highlight shimmer */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-0 h-px
                        bg-gradient-to-r from-transparent via-white/80 dark:via-white/10 to-transparent"
                    />
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
                      stroke="currentColor" strokeWidth="2.5"
                      strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="3 6 5 6 21 6"/>
                      <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/>
                      <line x1="10" y1="11" x2="10" y2="17"/>
                      <line x1="14" y1="11" x2="14" y2="17"/>
                    </svg>
                    Clear Canvas
                  </button>
                </div>

                {/* Vertical divider */}
                <div
                  className="self-stretch flex-shrink-0"
                  style={{
                    width: 1,
                    background: 'linear-gradient(180deg, transparent, rgba(163,177,198,0.45) 25%, rgba(163,177,198,0.45) 75%, transparent)',
                  }}
                />

                {/* Machine Vision mini-display */}
                <div className="flex flex-col items-center gap-2 flex-shrink-0">
                  <span className="engrave-sm text-gray-600 dark:text-gray-400">Machine Vision</span>
                  <PixelMatrix pixels={pixels28} compact />
                  <span className="engrave-sm text-gray-600 dark:text-gray-400" style={{ fontSize: '0.46rem' }}>28 × 28 PX</span>
                </div>
              </div>
            </div>
          </div>

          {/* ══ RIGHT — Output ════════════════════════════ */}
          <div className={`${PANEL} flex flex-col`} style={{ padding: '36px 24px 24px' }}>
            <PredictionPanel predictions={predictions} isActive={isActive} />
          </div>
        </div>
      </div>
    </div>
  )
}
