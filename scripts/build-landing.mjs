// src/landing/ -> src/landing/.out/index.html (served by src/pages/index.html.ts) and public/fonts, public/icon.svg.
// One HTML file carries the whole first screen: text, styles, first-screen fonts and the renderer.
import { build, transform } from 'esbuild'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'

process.chdir(path.join(import.meta.dirname, '..'))
const site = (process.env.SITE_URL || 'https://justusepostgres.github.io').replace(/\/+$/, '')
const read = f => fs.readFileSync('src/landing/' + f, 'utf8'), b64 = f => fs.readFileSync(`src/landing/fonts/${f}.woff2`).toString('base64')

// Shaders: comments and spare white space go.
const glsl = { name: 'glsl', setup(b) { b.onLoad({ filter: /gl\.js$/ }, a => ({ contents: fs.readFileSync(a.path, 'utf8').replace(/= (?:\w+ \+ )?`[\s\S]*?`/g, s => s.replace(/\/\/.*$/gm, '').replace(/\s+/g, ' ').replace(/ ?([{}();,=+\-*/<>?:]) ?/g, '$1')) })) } }
const js = async f => (await build({ entryPoints: ['src/landing/' + f], bundle: true, minify: true, format: 'iife', target: 'es2022', write: false, plugins: [glsl] })).outputFiles[0].text.trim().replace(/<\/script/g, '<\\/script')
const css = async f => (await transform(read(f).replace(/{{(\w+)}}/g, (_, n) => n === 'dark' ? read('dark.css').trim() : b64(n)), { loader: 'css', minify: true, target: ['safari16', 'chrome111', 'firefox115'] })).code.trim()

const parts = { 'head.js': read('head.js').trim(), 'lamp.js': read('lamp.js').trim(), 'fonts.js': read('fonts.js').trim(), 'first.css': await css('first.css'), 'rest.css': await css('rest.css'), 'first.js': await js('first.js'), 'more.js': await js('more.js') }
let page = read('page.html').replaceAll('{{site}}', site)
for (const [k, v] of Object.entries(parts)) page = page.replace(`{{${k}}}`, () => v)
page = page.replace(/<pre[\s\S]*?<\/pre>|<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|>\s+</g, s => /^>\s/.test(s) ? (s.includes('\n') ? '><' : '> <') : s)

fs.mkdirSync('src/landing/.out', { recursive: true }); fs.writeFileSync('src/landing/.out/index.html', page)
fs.mkdirSync('public/fonts', { recursive: true })
for (const n of ['imbue', 'piazzolla', 'redhatmono']) fs.copyFileSync(`src/landing/fonts/${n}.woff2`, `public/fonts/${n}.woff2`)
fs.copyFileSync('src/landing/icon.svg', 'public/icon.svg')
const gz = s => (zlib.gzipSync(s, { level: 9 }).length / 1024).toFixed(1) + ' kB'
console.log(`landing: ${gz(page)} gzipped, ${gz(page.slice(0, page.indexOf('<i id="pin1"')))} to the end of the first screen`)
