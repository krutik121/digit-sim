import { useMemo } from 'react'

/* Per-digit LED colors */
const LED = [
  { fg: '#00c8ff', glow: 'rgba(0,200,255,0.7)'   },  // 0 cyan
  { fg: '#c87fff', glow: 'rgba(200,127,255,0.7)' },  // 1 violet
  { fg: '#ff5fa8', glow: 'rgba(255,95,168,0.7)'  },  // 2 pink
  { fg: '#ff3264', glow: 'rgba(255,50,100,0.7)'  },  // 3 rose
  { fg: '#ff8c28', glow: 'rgba(255,140,40,0.7)'  },  // 4 orange
  { fg: '#ffd020', glow: 'rgba(255,208,32,0.7)'  },  // 5 amber
  { fg: '#96ff18', glow: 'rgba(150,255,24,0.7)'  },  // 6 lime
  { fg: '#18ff96', glow: 'rgba(24,255,150,0.7)'  },  // 7 mint
  { fg: '#18f0f0', glow: 'rgba(24,240,240,0.7)'  },  // 8 teal
  { fg: '#7878ff', glow: 'rgba(120,120,255,0.7)' },  // 9 indigo
]

const N_SEGS = 24

function LedBar({ value, fg, glow, isTop }) {
  const lit = Math.round(value * N_SEGS)
  return (
    <div className="led-trough" style={{ height: 18 }}>
      <div className="led-track">
        {Array.from({ length: N_SEGS }, (_, i) => {
          const on = i < lit
          return (
            <div
              key={i}
              className={`led-cell${on ? ' lit' : ''}`}
              style={{
                color:      on ? fg : 'transparent',
                background: on ? (isTop ? fg : `${fg}88`) : undefined,
                border:     on ? `1px solid ${fg}44` : '1px solid transparent',
                boxShadow:  on
                  ? isTop
                    ? `0 0 7px ${glow}, 0 0 2px rgba(255,255,255,0.3)`
                    : `0 0 3px ${glow}88`
                  : 'none',
              }}
            />
          )
        })}
      </div>
    </div>
  )
}

export default function PredictionPanel({ predictions, isActive }) {
  const topIdx = useMemo(() => {
    if (!predictions?.length) return -1
    let mi = 0, mv = predictions[0]
    for (let i = 1; i < predictions.length; i++)
      if (predictions[i] > mv) { mv = predictions[i]; mi = i }
    return mv > 0.015 ? mi : -1
  }, [predictions])

  const topConf  = topIdx >= 0 ? predictions[topIdx] : 0
  const topColor = topIdx >= 0 ? LED[topIdx] : { fg: '#39ff7a', glow: 'rgba(57,255,122,0.65)' }

  return (
    <div className="flex flex-col gap-6 w-full h-full">

      {/* ── Predicted Output readout ── */}
      <div>
        <span className="engrave-sm text-gray-800 dark:text-gray-100 block mb-3 font-bold">Predicted Output</span>
        <div className="readout" style={{ height: 130 }}>
          <div className="readout-grid" />

          {/* Scanline */}
          <div style={{
            position: 'absolute', left: 0, right: 0, height: '1.5px',
            background: 'linear-gradient(90deg, transparent, rgba(57,255,122,0.07), transparent)',
            animation: 'roll-scan 7s linear infinite', zIndex: 3, pointerEvents: 'none',
          }} />

          {/* Ghost '8' */}
          <span
            className="dig-num ghost"
            style={{ fontSize: '5rem', top: '50%', left: '50%', transform: 'translate(-50%,-50%)' }}
            aria-hidden="true"
          >8</span>

          {/* Live digit */}
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1">
            <span
              key={topIdx}
              className={`dig-num${topIdx >= 0 ? ' pop-in' : ''}`}
              style={{
                fontSize: '5rem',
                color: topIdx >= 0 ? topColor.fg : 'var(--lcd-ink-dim)',
                textShadow: topIdx >= 0
                  ? `0 0 14px ${topColor.glow}, 0 0 36px ${topColor.glow.replace('0.7','0.3')}, 0 0 70px ${topColor.glow.replace('0.7','0.1')}`
                  : 'none',
              }}
            >
              {topIdx >= 0 ? topIdx : '—'}
            </span>
            <span
              className="dig-sub"
              style={{
                color: topIdx >= 0 ? topColor.fg : 'var(--lcd-ink-dim)',
                textShadow: topIdx >= 0 ? `0 0 8px ${topColor.glow}` : 'none',
                opacity: topIdx >= 0 ? 1 : 0.5,
                fontSize: '0.7rem',
                letterSpacing: '0.18em',
              }}
            >
              {topIdx >= 0 ? `CONF: ${(topConf * 100).toFixed(1)}%` : 'DRAW A DIGIT'}
            </span>
          </div>
        </div>
      </div>

      {/* ── Probability Bars ── */}
      <div className="flex-1 flex flex-col">
        <div className="flex items-center justify-between mb-3">
          <span className="engrave-sm text-gray-800 dark:text-gray-100 font-bold">Probability Bars</span>
          <div className="flex items-center gap-1.5">
            <div className={`s-led ${isActive ? 'amber' : 'off'}`} />
            <span className="engrave-sm text-gray-600 dark:text-gray-400" style={{ fontSize: '0.5rem' }}>
              CNN · Softmax
            </span>
          </div>
        </div>

        {/* Recessed bar trough — ample padding for neumorphic shadows */}
        <div
          className="flex flex-col gap-2 flex-1 p-5 px-6 rounded-[16px] shadow-[inset_8px_8px_16px_#a3b1c6,inset_-8px_-8px_16px_#ffffff] dark:shadow-[inset_8px_8px_16px_#151519,inset_-8px_-8px_16px_#27272f] transition-colors duration-300 bg-[#e0e5ec] dark:bg-[#1e1e24]"
        >
          {Array.from({ length: 10 }, (_, i) => {
            const val   = predictions?.[i] ?? 0
            const isTop = i === topIdx
            const { fg, glow } = LED[i]
            return (
              <div key={i} className="flex items-center gap-3 px-2" id={`bar-${i}`}>
                <span
                  className={`led-digit-label ${isTop ? '' : 'text-gray-600 dark:text-gray-400'}`}
                  style={{
                    color:      isTop ? fg : undefined,
                    textShadow: isTop ? `0 0 7px ${glow}` : 'none',
                    fontWeight: isTop ? 700 : 400,
                    fontSize:   isTop ? '0.72rem' : '0.62rem',
                  }}
                >
                  {i}
                </span>
                <LedBar value={val} fg={fg} glow={glow} isTop={isTop} />
                <span
                  className={`led-pct-label w-12 text-right shrink-0 ${isTop ? '' : 'text-gray-600 dark:text-gray-400'}`}
                  style={{
                    color:      isTop ? fg : undefined,
                    textShadow: isTop ? `0 0 5px ${glow}` : 'none',
                    fontWeight: isTop ? 700 : 400,
                    fontSize:   isTop ? '0.68rem' : '0.6rem',
                  }}
                >
                  {(val * 100).toFixed(1)}%
                </span>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
