// The shapes. The core is a database drum, cut like a gem: twelve sides, three tiers, in three equal pieces.
// Everything else is boxes, in five groups that move as one.
const TAU = Math.PI * 2, STEP = TAU / 12, NONE = 9
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }

// Height, radius, and whether the ring is turned by half a side: between a turned ring and a straight one lie triangles.
const RINGS = [[1.2, .7, 1], [.88, 1.06, 0], [.5, 1.06, 0], [.39, .9, 1], [.28, 1.06, 0], [-.28, 1.06, 0], [-.39, .9, 1], [-.5, 1.06, 0], [-.88, 1.06, 0], [-1.2, .7, 1]]
export const TALL = 1.2, ROUND = 1.06
export function drum() {
  const out = [], pieces = []
  const face = (pts, toward, seams, kind) => {
    let n = unit(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]))); if (dot(n, toward) < 0) n = n.map(v => -v)
    const far = p => [0, 1, 2, 3].map(i => { if (i >= pts.length || seams.includes(i)) return NONE; const a = pts[i], d = unit(sub(pts[(i + 1) % pts.length], a)); return Math.hypot(...cross(sub(p, a), d)) })
    for (let i = 1; i < pts.length - 1; i++) for (const p of [pts[0], pts[i], pts[i + 1]]) out.push(...p, ...n, ...far(p), kind)
  }
  for (let s = 0; s < 3; s++) {
    const first = out.length / 11, t0 = s * TAU / 3, at = (r, t, y) => [r * Math.cos(t), y, r * Math.sin(t)], side = r => r * Math.cos(STEP / 2)
    const rows = RINGS.map(([y, r, half]) => half ? [at(side(r), t0, y), ...[0, 1, 2, 3].map(i => at(r, t0 + (i + .5) * STEP, y)), at(side(r), t0 + 4 * STEP, y)] : [0, 1, 2, 3, 4].map(i => at(r, t0 + i * STEP, y)))
    for (let i = 0; i < RINGS.length - 1; i++) {
      const [A, B] = [rows[i], rows[i + 1]], out3 = p => [p[0], 0, p[2]]
      if (RINGS[i][2] === RINGS[i + 1][2]) for (let k = 0; k < 4; k++) face([A[k], A[k + 1], B[k + 1], B[k]], out3(at(1, t0 + (k + .5) * STEP, 0)), [], 0)
      else { const [f, h] = RINGS[i][2] ? [B, A] : [A, B]
        for (let k = 0; k < 4; k++) face([f[k], f[k + 1], h[k + 1]], h[k + 1].map((v, j) => j === 1 ? 0 : v), [], 0)
        for (let k = 0; k < 5; k++) face([f[k], h[k], h[k + 1]], [f[k][0], 0, f[k][2]], k === 0 ? [0] : k === 4 ? [2] : [], 0) }
    }
    for (const [row, y] of [[rows[0], 1], [rows.at(-1), -1]]) for (let k = 0; k < 5; k++) face([[0, row[0][1], 0], row[k], row[k + 1]], [0, y, 0], [0, 2], 0)
    for (const [e, t, sg] of [[0, t0, 1], [1, t0 + TAU / 3, -1]]) for (let i = 0; i < RINGS.length - 1; i++) {
      const a = e ? rows[i].at(-1) : rows[i][0], b = e ? rows[i + 1].at(-1) : rows[i + 1][0]
      face([[0, a[1], 0], a, b, [0, b[1], 0]], [Math.sin(t) * sg, 0, -Math.cos(t) * sg], [...(i ? [0] : []), ...(i < RINGS.length - 2 ? [2] : []), 3], 1)
    }
    pieces.push([first, out.length / 11 - first])
  }
  return { mesh: new Float32Array(out), pieces }
}

// Boxes: x y z, half sizes, how much glass (1 is plain), material.
const COBALT = 0, CRIMSON = 1, AMBER = 2, EMERALD = 3, INDIGO = 4
const box = (x, y, z, a, b, c, d, m) => [x, y, z, a, b, c, d, m]
// The heap: a stack of pages, and the log they are written to first, underneath.
const heap = () => [...Array.from({ length: 6 }, (_, i) => box(0, -.3 + i * .16, 0, .5, .05, .5, 1.25, COBALT)), box(0, -.62, 0, .66, .08, .66, 1.7, COBALT)]
// Columns of unequal width, five granules each. The query names two columns and two granules can match.
const lamina = () => { const w = [.035, .12, .06, .22, .045, .09, .15], all = w.reduce((a, b) => a + b * 2 + .13, -.13), out = []; let x = -all / 2
  for (let c = 0; c < w.length; c++) { for (let g = 0; g < 5; g++) { const hit = c === 2 || c === 5, on = hit && (g === 1 || g === 2); out.push(box(x + w[c], .8 - g * .4, on ? .12 : 0, w[c], .175, .62, on ? 3.2 : hit ? .75 : .38, CRIMSON)) } x += w[c] * 2 + .13 } return out }
// Slots in memory; some hold a key. Four have left for the table below.
const flaro = () => { const out = [], held = [3, 7, 12, 17, 21, 26, 30, 34, 38, 41, 47]
  for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) for (let z = 0; z < 4; z++) { const i = out.length, on = held.includes(i); out.push(box((x - 1.5) * .42, (y - 1) * .42, (z - 1.5) * .42, on ? .15 : .12, on ? .15 : .12, on ? .15 : .12, on ? 3.4 : .8, AMBER)) }
  for (const [x, z, y] of [[-.63, .21, -.8], [.21, -.63, -.86], [.63, .63, -.77], [-.21, .63, -.9]]) out.push(box(x, y, z, .14, .035, .14, 3.4, AMBER)); return out }
// Four partitions, each its own length; batches in order, the newest darkest.
const broker = () => { const out = [], n = [7, 5, 8, 6]
  n.forEach((k, r) => { const z = (r - 1.5) * .4, y = (1.5 - r) * .3; out.push(box(0, y - .13, z, 1.32, .022, .15, 1.3, EMERALD)); for (let i = 0; i < k; i++) out.push(box(-1.18 + i * .32, y + .03, z, .135, .1, .12, i === k - 1 ? 4 : 1.1 + i * .12, EMERALD)) }); return out }
// Three tracks: nothing saved, saved soon, saved at once.
const bench = () => [[0, .5], [1, 1.3], [2, 3.2]].map(([i, d]) => box(0, -i * .44, 0, 1.08, .06, 1.08, d, INDIGO))
export const GROUPS = [heap(), lamina(), flaro(), broker(), bench()]
