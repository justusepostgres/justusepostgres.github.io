import { renderer } from './gl.js'
import { drum, GROUPS, TALL, ROUND } from './solids.js'

const TIP = .09, FAR = 9.4, SHADE = .8, TAU = Math.PI * 2
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t)

// One key per step. gem: how far its pieces are out, how much glass they hold, size, height. Then, for the heap, the
// columns, the slots, the rails and the tracks: x y z, turn, size, density. A group with density 0 is away.
const on = (a, r, turn, size, y = 0) => [Math.cos(a) * r, y, Math.sin(a) * r, turn, size, 1], off = (x, y, z, size = .3) => [x, y, z, 0, size, 0]
const A = [0, TAU / 3, TAU * 2 / 3], R1 = 1.55
const step = (yaw, pitch, gem, ...groups) => Float64Array.from([yaw, pitch, ...gem, ...groups.flat(), 100, 0, 0])
const KEYS = [
  step(.3, .3, [0, 1.05, 1, 0], off(0, 0, 0), off(.3, 0, 0), off(0, 0, .3), off(-.3, 0, 0), off(0, -1.4, 0, .5)),
  step(-.42, .4, [1.66, .34, .74, 0], [0, .1, 0, -.1, .95, 1], on(A[0], R1, -.15, .66), on(A[2], R1, .2, .66, .1), on(A[1], R1, -.45, .66, -.45), off(0, -1.9, 0, .8)),
  step(-.42, .24, [3.4, 0, .5, 0], [-1.72, -.12, 0, 0, .72, 1], [.42, 0, 0, 0, 1.12, 1], off(1.2, .3, 2), off(-2, 0, -2), off(0, -2, 0, .8)),
  step(.6, .34, [3.4, 0, .5, 0], [0, -1, 0, 0, 1.1, 1], off(2, 0, 0), [0, .62, 0, 0, 1.06, 1], off(-2, 0, -1), off(0, -2, 0, .8)),
  step(.5, .42, [3.4, 0, .5, 0], [-1.86, 0, 0, 0, .78, 1], off(2, 0, 0), off(0, .3, 2), [.36, 0, 0, 0, 1.12, 1], off(0, -2, 0, .8)),
  step(.3, .13, [0, 1.05, .84, .5], off(0, .4, 0), off(.3, .4, 0), off(0, .4, .3), off(-.3, .4, 0), [0, -.66, 0, .5, .92, 1]),
]
const YAW = 0, PITCH = 1, GEM = 2, G0 = 6, U = G0 + GROUPS.length * 6, SX = U + 1, SY = U + 2, LAST = KEYS.length - 1

export function stage(canvas, wrap, title) {
  const { mesh, pieces } = drum(), r = renderer(canvas, GROUPS.reduce((n, g) => n + g.length, 0), mesh, pieces)
  if (!r) return null
  const D = r.data, k = new Float64Array(KEYS[0].length), vp = new Float32Array(16), view = new Float32Array(9), eye = new Float32Array(3), shards = [0, 1, 2].map(() => [0, 0, 0, 0, 1])
  const s = { vp, view, eye, shards, dark: 0, open: 0, x: 0, y: 0, unit: 1, midx: 0, midy: 0, tx: 0, ty: 0, tw: 0, th: 0 }
  let W = 1, Hh = 1, S = 1, scale = 1, cut = [8, 8, 8, 8], p = 0, shown = 0, visible = true, last = 0, raf = 0, slow = 0, spin = 0, speed = 0, hand = 0, tip = 0, tipTo = 0, aim = 0, aimTo = 0, drag = null, touched = false, bounds = [], word = null, top0 = 0, labels = null

  // How much room a step needs when it is turned all the way round and tipped as far as it goes: the outline of the
  // cylinder about its axis, in px for a unit of 1 px. So no drag can carry the glass over the text.
  const outline = KEYS.map(key => {
    let R = 0, lo = 9, hi = -9
    if (key[GEM + 1] > .01) { R = key[GEM] + ROUND * key[GEM + 2]; hi = key[GEM + 3] + TALL * key[GEM + 2]; lo = key[GEM + 3] - TALL * key[GEM + 2] }
    GROUPS.forEach((g, i) => { const [x, y, z, t, sz, d] = key.subarray(G0 + i * 6); if (d < .01) return
      for (const b of g) for (const a of [-1, 1]) for (const c of [-1, 1]) { const bx = (b[0] + a * b[3]) * sz, bz = (b[2] + c * b[5]) * sz; R = Math.max(R, Math.hypot(x + bx * Math.cos(t) + bz * Math.sin(t), z + bz * Math.cos(t) - bx * Math.sin(t))); hi = Math.max(hi, y + (b[1] + b[4]) * sz); lo = Math.min(lo, y + (b[1] - b[4]) * sz) } })
    let x = 0, y0 = 9, y1 = -9
    for (const e of [-TIP, TIP]) { const sn = Math.sin(key[PITCH] + e), cs = Math.cos(key[PITCH] + e)
      for (let i = 0; i < 24; i++) for (const y of [lo, hi]) { const a = i / 24 * TAU, z = R * Math.cos(a), g = FAR / (FAR - y * sn - z * cs), Y = (y * cs - z * sn) * g; x = Math.max(x, Math.abs(R * Math.sin(a) * g)); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y) } }
    return { x, y0, y1 }
  })
  function fit(i, [l, t, rr, b]) {
    const o = outline[i], u = Math.max(20, Math.min((rr - l) / 2 / o.x, (b - t) / (o.y1 - o.y0), 260))
    KEYS[i][U] = u; KEYS[i][SX] = (l + rr) / 2; KEYS[i][SY] = (t + b) / 2 + (o.y1 + o.y0) / 2 * u; bounds[i] = { x: o.x * u, up: o.y1 * u, down: -o.y0 * u, u }
  }
  function key(q) { const i = Math.min(LAST - 1, Math.floor(q)), t = ease(clamp((q - i - .26) / .48)), a = KEYS[i], b = KEYS[i + 1]; for (let j = 0; j < k.length; j++) k[j] = mix(a[j], b[j], t); k[U] = a[U] * (b[U] / a[U]) ** t }

  function lay() {
    const [out, dens, size, y] = k.subarray(GEM)
    s.open = clamp(out * 5)
    shards.forEach((h, i) => { const a = (i + .5) * TAU / 3; h[0] = Math.cos(a) * out; h[1] = y; h[2] = Math.sin(a) * out; h[3] = dens; h[4] = size })
    let o = 0
    GROUPS.forEach((g, i) => { const [x, yy, z, t, sz, d] = k.subarray(G0 + i * 6), c = Math.cos(t), n = Math.sin(t)
      for (const b of g) { D[o] = x + (b[0] * c + b[2] * n) * sz; D[o + 1] = yy + b[1] * sz; D[o + 2] = z + (b[2] * c - b[0] * n) * sz; D[o + 3] = b[6] * d * d; D[o + 4] = b[3] * sz; D[o + 5] = b[4] * sz; D[o + 6] = b[5] * sz; D[o + 7] = b[7]; D[o + 8] = t; o += 9 } })
  }
  function camera() {
    const yaw = k[YAW] - spin + aim, pitch = k[PITCH] + tip, sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch)
    const X = [cy, 0, -sy], Y = [-sp * sy, cp, -sp * cy], Z = [sy * cp, sp, cy * cp], f = k[U] * FAR
    const a = 2 * f / W, b = 2 * f / Hh, near = FAR * .4, far = FAR * 1.8, c = (far + near) / (near - far), d = 2 * far * near / (near - far), mx = k[SX] / W * 2 - 1, my = 1 - k[SY] / Hh * 2
    for (let i = 0; i < 3; i++) { vp[i * 4] = a * X[i] - mx * Z[i]; vp[i * 4 + 1] = b * Y[i] - my * Z[i]; vp[i * 4 + 2] = c * Z[i]; vp[i * 4 + 3] = -Z[i]; view[i * 3] = X[i]; view[i * 3 + 1] = Y[i]; view[i * 3 + 2] = Z[i]; eye[i] = Z[i] * FAR }
    vp[12] = mx * FAR; vp[13] = my * FAR; vp[14] = d - c * FAR; vp[15] = FAR
  }
  // Where the top of a group is on the page.
  const spot = (i, h) => { const g = k.subarray(G0 + i * 6), x = g[0], y = g[1] + h * g[4], z = g[2], w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15]; return [((vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / w + 1) / 2 * W, (1 - (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / w) / 2 * Hh] }
  const tell = () => labels && labels(shown, spot, k[SY] - bounds[1].up, W)

  function paint() {
    lay(); camera()
    s.unit = k[U] * S; s.midx = k[SX] * S; s.midy = (Hh - k[SY]) * S
    s.x = Math.round(s.midx - cut[0] / 2); s.y = Math.round(s.midy - cut[2])
    // The title is page text. Where the glass lies over it, the glass shows it bent, so it needs to know where it is.
    const up = scrollY - top0; s.tw = word && word.y - up + word.h > 0 && up < Hh ? word.w * S : 0
    if (s.tw) { s.tx = word.x * S; s.th = word.h * S; s.ty = (Hh - (word.y - up) - word.h) * S }
    r.draw(s); tell()
  }
  function frame(now) {
    raf = 0
    if (!visible || document.hidden) { last = 0; return }
    const gap = last ? now - last : 16, dt = Math.min(.04, gap / 1000); last = now
    // Too slow for this device: draw fewer pixels.
    if (gap > 24 && gap < 60) slow++; else slow = Math.max(0, slow - .5)
    if (slow > 14 && scale > .5) { scale *= .8; slow = 0; resize(true) }
    if (!touched) shown = p
    shown += (p - shown) * (1 - Math.exp(-dt / .085)); if (Math.abs(p - shown) < .0004) shown = p
    aim += (aimTo - aim) * (1 - Math.exp(-dt / .25)); if (p > .4 && !drag) tipTo *= Math.exp(-dt / .8); tip += (tipTo - tip) * (1 - Math.exp(-dt / .09))
    // It is heavy: it follows the hand a little late, runs on when let go, and past the first screen turns back.
    if (drag) { const was = spin; spin += (hand - spin) * (1 - Math.exp(-dt / .06)); speed += ((spin - was) / dt - speed) * .3 }
    else { const n = Math.ceil(dt * 240), h = dt / n; for (let i = 0; i < n; i++) { speed += h * (-(p > .4 ? 14 * Math.sin(spin) : 0) - (p > .4 ? 6 : 1.7) * speed); spin += h * speed } if (Math.abs(speed) < .004 && (p <= .4 || Math.abs(Math.sin(spin)) < .002)) { speed = 0; if (p > .4) spin = 0 } }
    key(shown); paint()
    if (drag || speed || shown !== p || Math.abs(aimTo - aim) > .0005 || Math.abs(tipTo - tip) > .0005) wake(); else last = 0
  }
  const wake = () => { if (!raf) raf = requestAnimationFrame(frame) }

  // The free boxes come from the text itself: beside it when wide, above it when tall.
  function measure() {
    const o = wrap.getBoundingClientRect(), tall = W < 900 && W / Hh < .95, st = wrap.parentElement.getBoundingClientRect(), px = parseFloat(getComputedStyle(title).fontSize), w = title.getBoundingClientRect()
    top0 = st.top + scrollY
    word = { x: w.left - o.left - px * .3, y: w.top - st.top - px * .3, w: w.width + px * .6, h: w.height + px * .6, px, lines: [...title.children].map(e => { const q = e.getBoundingClientRect(); return [e.textContent, q.left - w.left + px * .3, q.top - w.top + px * .3 + q.height / 2 + px * BASE] }) }
    const base = word.y + word.lines.at(-1)[2], side = Math.max(12, (W - 1320) / 2)
    wrap.querySelectorAll('.say').forEach((e, i) => {
      const q = e.getBoundingClientRect(), t = q.top - o.top, right = q.right - o.left, head = i === 1 ? 84 : 26
      if (tall) fit(i, i ? [12, i === 1 ? 92 : 52, W - 12, t - (i === 1 ? 44 : 16)] : [12, base + px * .1, W - 12, t - 8])
      else { const l = right + Math.min(56, W * .04); fit(i, i ? [l, Math.max(head, Hh * .07), W - Math.max(20, side), Hh * (i === 1 ? .9 : .94)] : [l, base - px * .03, W - side, Hh - 16]) }
    })
    for (let i = 0; i <= LAST; i++) if (!bounds[i]) { KEYS[i].set(KEYS[0].subarray(U), U); bounds[i] = bounds[0] }
  }
  function words() {
    const c = document.createElement('canvas'), x = c.getContext('2d', { alpha: false }); c.width = Math.ceil(word.w * S); c.height = Math.ceil(word.h * S); x.scale(c.width / word.w, c.height / word.h)
    const cs = getComputedStyle(title); x.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; x.fontKerning = 'normal'; x.fillStyle = '#fff'; for (const l of word.lines) x.fillText(...l); r.words(c)
  }
  // Two parts, so that the later steps arriving (or their fonts) never touch what the first screen shows.
  let old = '', rest = ''
  const by8 = v => Math.ceil(v * S / 8) * 8, most = f => Math.max(...bounds.map(f)) * 1.06
  const room = () => [by8(2 * most(b => b.x) + 6), by8(most(b => b.up) + 3), by8(most(b => b.down) + 3), by8(SHADE * most(b => b.u))]
  function alloc() { cut = room(); r.size(Math.round(W * S), Math.round(Hh * S), cut[0], cut[1] + cut[2], cut[3]) }
  const later = window.requestIdleCallback || (f => setTimeout(f, 200))
  function resize(force) {
    const w = wrap.clientWidth, h = wrap.clientHeight, dpr = devicePixelRatio || 1; if (!w || !h) return
    W = w; Hh = h; measure()
    const sum = K => K.flatMap(q => [q[U], q[SX], q[SY]]).map(v => v.toFixed(1)).join(), top = [w, h, dpr, scale, word.x, word.y, word.w, sum(KEYS.slice(0, 1))].join(), low = sum(KEYS.slice(1))
    if (top !== old || force === true) { old = top; rest = low; S = clamp(dpr, 1.5, 2) * scale; alloc(); words() }
    else if (low !== rest) { rest = low; if (shown === 0) { later(() => { if (room().join() !== cut.join()) { alloc(); paint() } }, { timeout: 900 }); return } alloc() } else return
    key(shown); paint()
  }

  const first = () => { touched = true }
  canvas.addEventListener('pointerdown', e => { if (e.button) return; first(); drag = { x: e.clientX, y: e.clientY }; hand = spin; canvas.setPointerCapture(e.pointerId); wake() })
  canvas.addEventListener('pointermove', e => {
    if (!drag) { if (e.pointerType === 'mouse') { aimTo = (e.clientX / innerWidth - .5) * -.2; wake() } return }
    const q = 5 / Math.max(W, 700); hand += (e.clientX - drag.x) * q; if (e.pointerType === 'mouse') tipTo = clamp(tipTo + (e.clientY - drag.y) * q * .5, -TIP, TIP); drag.x = e.clientX; drag.y = e.clientY; wake()
  })
  const up = () => { drag = null; speed = clamp(speed, -9, 9); wake() }
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up)
  for (const t of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(t, first, { passive: true, once: true, capture: true })
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; last = 0; if (visible) wake() }).observe(wrap)
  document.addEventListener('visibilitychange', () => { last = 0; if (!document.hidden) wake() })
  new ResizeObserver(() => resize()).observe(wrap)
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); visible = false; wrap.dispatchEvent(new Event('lost')) })
  return {
    resize, wake, last: LAST, busy: () => !!raf,
    dark(on) { s.dark = +on; if (old) paint() }, to(q) { p = q; if (!touched) shown = q; wake() }, name(f) { labels = f; tell() },
    turn(a) { spin = hand = a; speed = 0; key(shown); paint() },
  }
}
// Imbue: distance of the baseline below the middle of its line, in em.
const BASE = .35
