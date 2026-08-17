/**
 * classifier.js — Simulated neural network for handwritten digit classification.
 *
 * Two simulated "architectures":
 *  - 'cnn'   → spatial patch-based analysis (mimics convolution)
 *  - 'dense' → global pixel statistics (mimics fully connected)
 *
 * Both use heuristic feature extraction + softmax for realistic probability output.
 */

function softmax(logits) {
  const max = Math.max(...logits)
  const exps = logits.map(l => Math.exp(l - max))
  const sum = exps.reduce((a, b) => a + b, 0)
  return exps.map(e => e / sum)
}

/* ── Shared Feature Extraction ─────────────────────────────────────────────── */
function extractFeatures(pixels) {
  const S = 28
  let totalInk = 0
  for (let i = 0; i < 784; i++) totalInk += pixels[i]

  // 4 quadrants
  const q = [0, 0, 0, 0]
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const v = pixels[y * S + x]
      q[(y < S / 2 ? 0 : 2) + (x < S / 2 ? 0 : 1)] += v
    }
  }

  // horizontal thirds
  const h = [0, 0, 0]
  const th = Math.floor(S / 3)
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const b = y < th ? 0 : y < th * 2 ? 1 : 2
      h[b] += pixels[y * S + x]
    }

  // vertical halves
  const v = [0, 0]
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++)
      v[x < S / 2 ? 0 : 1] += pixels[y * S + x]

  // centre density (10x10 patch)
  let ctr = 0
  for (let y = 9; y < 19; y++)
    for (let x = 9; x < 19; x++)
      ctr += pixels[y * S + x]

  // mid-row crossings
  let cross = 0
  const mid = Math.floor(S / 2)
  for (let x = 1; x < S; x++) {
    const p = pixels[mid * S + (x - 1)] > 0.3 ? 1 : 0
    const c = pixels[mid * S + x] > 0.3 ? 1 : 0
    if (p !== c) cross++
  }

  // left-right symmetry
  let sym = 0
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S / 2; x++)
      sym += 1 - Math.abs(pixels[y * S + x] - pixels[y * S + (S - 1 - x)])
  sym /= (S * S / 2)

  // bounding box
  let minX = S, maxX = 0, minY = S, maxY = 0
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++)
      if (pixels[y * S + x] > 0.18) {
        minX = Math.min(minX, x); maxX = Math.max(maxX, x)
        minY = Math.min(minY, y); maxY = Math.max(maxY, y)
      }
  const bw = maxX - minX + 1
  const bh = maxY - minY + 1
  const ar = bw / (bh || 1)

  return { totalInk, q, h, v, ctr, cross, sym, ar, bw, bh }
}

/* ── CNN-style heuristics (patch/spatial emphasis) ─────────────────────────── */
function scoreCNN(f) {
  const ti = f.totalInk
  const nInk = ti / 200
  const q = f.q.map(x => x / (ti || 1))
  const h = f.h.map(x => x / (ti || 1))
  const vv = f.v.map(x => x / (ti || 1))
  const cr = f.ctr / (ti || 1)
  const L = new Array(10).fill(0)

  // 0 – round, all-quadrant symmetry, hollow centre
  L[0] += f.sym * 3.5
  L[0] += (1 - cr) * 2.2
  L[0] += Math.min(...q) * 8

  // 1 – tall/narrow, symmetric, low ink
  L[1] += (1 - nInk) * 2
  L[1] += f.ar < 0.52 ? 3.2 : 0
  L[1] += f.bw < 11 ? 3 : 0
  L[1] += f.sym * 1.4

  // 2 – diagonal, top-right + bottom-left
  L[2] += q[1] * 3.2
  L[2] += q[2] * 3
  L[2] += h[2] > h[0] ? 1.8 : 0
  L[2] += f.cross * 0.55

  // 3 – right heavy, 2+ crossings
  L[3] += vv[1] * 4.5
  L[3] += f.cross >= 2 ? 2.5 : 0
  L[3] += h[1] * 2

  // 4 – top heavy vertical bar, 2+ crossings
  L[4] += h[0] > h[2] ? 2.2 : 0
  L[4] += f.cross >= 2 ? 2.2 : 0
  L[4] += vv[1] * 2.2

  // 5 – top-left + bottom-right, curve
  L[5] += q[0] * 3.2
  L[5] += q[3] * 3
  L[5] += h[0] > 0.36 ? 1.6 : 0

  // 6 – bottom heavy, round bottom
  L[6] += h[2] > h[0] ? 3.2 : 0
  L[6] += q[2] * 2.8
  L[6] += q[3] * 2.2
  L[6] += cr * 1.6

  // 7 – top-bar + diagonal, simple
  L[7] += h[0] > h[2] ? 3 : 0
  L[7] += (1 - nInk) * 1.4
  L[7] += f.ar < 0.75 ? 1 : 0

  // 8 – symmetric, dense, centre crossing
  L[8] += f.sym * 3.2
  L[8] += nInk * 2.2
  L[8] += cr * 2.2
  L[8] += f.cross >= 2 ? 2.2 : 0

  // 9 – top heavy, round top, centre density
  L[9] += h[0] > h[2] ? 3 : 0
  L[9] += q[0] * 2.2
  L[9] += q[1] * 2.2
  L[9] += cr * 1.6

  return L
}

/* ── Dense-style heuristics (global statistics) ────────────────────────────── */
function scoreDense(f) {
  const ti = f.totalInk
  const nInk = ti / 200
  const q = f.q.map(x => x / (ti || 1))
  const h = f.h.map(x => x / (ti || 1))
  const vv = f.v.map(x => x / (ti || 1))
  const cr = f.ctr / (ti || 1)
  const L = new Array(10).fill(0)

  // Dense tends to be less spatially precise — softened weights + more noise
  L[0] += f.sym * 2.8 + (1 - cr) * 1.8 + Math.min(...q) * 6
  L[1] += (1 - nInk) * 2.5 + (f.ar < 0.55 ? 2.5 : 0) + (f.bw < 13 ? 2.5 : 0)
  L[2] += q[1] * 2.5 + q[2] * 2.5 + (h[2] > h[0] ? 1.5 : 0)
  L[3] += vv[1] * 3.5 + (f.cross >= 2 ? 2 : 0) + h[1] * 1.5
  L[4] += (h[0] > h[2] ? 1.8 : 0) + (f.cross >= 2 ? 1.8 : 0) + vv[1] * 1.8
  L[5] += q[0] * 2.5 + q[3] * 2.5 + (h[0] > 0.35 ? 1.2 : 0)
  L[6] += (h[2] > h[0] ? 2.5 : 0) + q[2] * 2.2 + q[3] * 1.8 + cr * 1.2
  L[7] += (h[0] > h[2] ? 2.5 : 0) + (1 - nInk) * 1.2
  L[8] += f.sym * 2.5 + nInk * 1.8 + cr * 1.8 + (f.cross >= 2 ? 1.8 : 0)
  L[9] += (h[0] > h[2] ? 2.5 : 0) + q[0] * 1.8 + q[1] * 1.8 + cr * 1.2

  return L
}

/* ── Public API ─────────────────────────────────────────────────────────────── */
export function classifyDigit(pixels, architecture = 'cnn') {
  if (!pixels || pixels.length !== 784) return new Array(10).fill(0.1)

  const f = extractFeatures(pixels)
  if (f.totalInk < 4) return new Array(10).fill(0.1)

  const L = architecture === 'cnn' ? scoreCNN(f) : scoreDense(f)

  // Add architecture-specific noise for realism
  const noiseScale = architecture === 'cnn' ? 0.25 : 0.45
  for (let i = 0; i < 10; i++) L[i] += Math.random() * noiseScale

  return softmax(L)
}
