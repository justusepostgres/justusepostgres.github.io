const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], root = document.documentElement, scene = window.scene

// Names over the opened core ------------------------------------------------
if (scene) {
  const box = $('.labels'), names = $$('.labels span'), lines = $$('.labels i'), of = [1, 0, 2]
  let wide = null
  document.fonts.ready.then(() => { wide = null })
  scene.name((q, spot, top, W) => {
    const o = Math.min(1, Math.max(0, (.24 - Math.abs(q - 1)) * 10)); box.classList.toggle('on', o > 0); if (!o) return
    box.style.opacity = o; wide ||= names.map(n => n.offsetWidth)
    // Left to right as they stand, pushed apart until none touch, then back inside the page.
    const at = of.map((g, i) => { const [x, y] = spot(g, .62); return { i, x, y, l: x - wide[i] / 2 } }).sort((a, b) => a.x - b.x), gap = 14, end = W - 14
    at.forEach((a, n) => { a.l = Math.max(a.l, n ? at[n - 1].l + wide[at[n - 1].i] + gap : 14) })
    for (let n = at.length - 1, r = end; n >= 0; n--) { const a = at[n]; a.l = Math.min(a.l, r - wide[a.i]); r = a.l - gap }
    const y0 = Math.max(48, top - 40)
    for (const a of at) { const x = a.l + wide[a.i] / 2, y = y0 + 25, dx = a.x - x, dy = Math.max(6, a.y - y); names[a.i].style.transform = `translate(${a.l}px,${y0}px)`; lines[a.i].style.transform = `translate(${x}px,${y}px) rotate(${-Math.atan2(dx, dy)}rad) scaleY(${Math.hypot(dx, dy)})` }
    // The rails lie in front: their name goes underneath, without a line.
    const [bx, by] = spot(3, -.95); names[3].style.transform = `translate(${Math.min(end - wide[3], Math.max(14, bx - wide[3] / 2))}px,${by + 20}px)`
  })
}

// Light and dark, shared with the documentation of every project through one key ----------------
const lamp = $('#lamp'), night = matchMedia('(prefers-color-scheme: dark)'), isDark = () => root.dataset.theme ? root.dataset.theme === 'dark' : night.matches
function light() { const d = isDark(); lamp.textContent = d ? 'Light' : 'Dark'; lamp.setAttribute('aria-label', `Switch to ${d ? 'light' : 'dark'} mode`); $('meta[name=theme-color]').content = d ? '#0b0f17' : '#f7f2ec'; $$('img.pic').forEach(i => { i.src = `img/${i.dataset.n}${d ? 'd' : ''}.webp` }); window.scene?.dark(d) }
lamp.addEventListener('click', () => {
  const flip = () => { root.dataset.theme = isDark() ? 'light' : 'dark'; try { localStorage.setItem('starlight-theme', root.dataset.theme) } catch {} light() }
  if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(flip); else flip()
})
night.addEventListener('change', light)
addEventListener('storage', e => { if (e.key === 'starlight-theme') { if (e.newValue === 'light' || e.newValue === 'dark') root.dataset.theme = e.newValue; else delete root.dataset.theme; light() } })
light()

// Copy ----------------------------------------------------------------------
$$('.copy').forEach(b => b.addEventListener('click', async () => {
  const text = $('#' + b.dataset.of).textContent
  let ok = true
  try { await navigator.clipboard.writeText(text) } catch {
    const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;top:0;opacity:0'; t.readOnly = true; document.body.append(t); t.select(); ok = document.execCommand('copy'); t.remove(); b.focus({ preventScroll: true })
  }
  b.textContent = ok ? 'Copied' : 'Select it'; setTimeout(() => { b.textContent = 'Copy' }, 1600)
}))
document.fonts.ready.then(() => scene?.resize())
