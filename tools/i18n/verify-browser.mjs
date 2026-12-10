import fs from 'fs'
import puppeteer from 'puppeteer-core'

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const URL = process.env.URL || 'http://127.0.0.1:8199/'
const OUT = process.env.OUT || 'zh'
fs.mkdirSync('shots', { recursive: true })

const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox','--disable-gpu','--window-size=1440,960'] })
const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 960 })
const errors = []
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message))
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text().slice(0,160)) })

await page.evaluateOnNewDocument((lang) => { try { localStorage.setItem('reitsim2.lang', lang) } catch(e){} }, process.env.LANG_MODE || 'zh')

const scan = () => page.evaluate(() => {
  const words = new Map(), undefinedHits = []
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  let n
  while ((n = w.nextNode())) {
    const el = n.parentElement
    if (!el) continue
    const cs = getComputedStyle(el)
    if (cs.display === 'none' || cs.visibility === 'hidden' || el.offsetParent === null) continue
    const t = n.nodeValue || ''
    if (/undefined|NaN|\[object/.test(t)) undefinedHits.push(t.trim().slice(0, 80))
    for (const m of t.matchAll(/[A-Za-z][A-Za-z'’.-]{1,}/g)) words.set(m[0], (words.get(m[0]) || 0) + 1)
  }
  // attribute text the player can hover / see
  const attrs = new Map()
  document.querySelectorAll('[title],[placeholder],[aria-label]').forEach(el => {
    for (const a of ['title','placeholder','aria-label']) {
      const v = el.getAttribute(a); if (!v || !/[A-Za-z]{2}/.test(v)) continue
      for (const m of v.matchAll(/[A-Za-z][A-Za-z'’.-]{1,}/g)) attrs.set(m[0], (attrs.get(m[0]) || 0) + 1)
    }
  })
  return { words: [...words.entries()].sort((a,b)=>b[1]-a[1]), attrs: [...attrs.entries()].sort((a,b)=>b[1]-a[1]), undefinedHits }
})

const screens = []
const collect = async (label) => {
  const r = await scan()
  screens.push({ label, tokens: r.words, attrTokens: r.attrs, undefinedHits: r.undefinedHits,
                 textLen: await page.evaluate(() => document.body.innerText.length) })
  await page.screenshot({ path: 'shots/' + (process.env.LANG_MODE||'zh') + '_' + label.replace(/[^a-z0-9]+/gi,'_') + '.png' })
}

await page.goto(URL, { waitUntil: 'networkidle2' })
await new Promise(r => setTimeout(r, 700))
await collect('start')

await page.evaluate(() => {
  const n = document.getElementById('input-player-name'); if (n) n.value = 'YG'
  const c = document.getElementById('input-reit-name'); if (c) c.value = 'Aleph'
})
await page.click('#btn-new-game-go').catch(()=>{})
await new Promise(r => setTimeout(r, 1400))
await page.evaluate(() => { if (window.UI && UI.closeModal) UI.closeModal() })
await new Promise(r => setTimeout(r, 400))
await collect('map')

for (const view of ['properties','finance','board','stories','staff']) {
  await page.evaluate(v => { const b = document.querySelector('.tb-tab[data-view="' + v + '"]'); if (b) b.click() }, view)
  await new Promise(r => setTimeout(r, 1100))
  await collect(view)
}

await page.evaluate(() => { if (window.__I18N) __I18N.open() })
await new Promise(r => setTimeout(r, 500))
await collect('settings')
await page.evaluate(() => { const e = document.getElementById('i18n-settings'); if (e) e.remove() })
await page.evaluate(() => { if (window.UI && UI.showHelp) UI.showHelp() })
await new Promise(r => setTimeout(r, 700))
await collect('help')
await page.evaluate(() => { if (window.UI && UI.closeHelp) UI.closeHelp() })

for (let i = 0; i < 8; i++) {
  await page.evaluate(() => { const b = document.getElementById('btn-advance-quarter'); if (b) b.click() })
  await new Promise(r => setTimeout(r, 900))
  const modal = await page.evaluate(() => {
    const m = document.getElementById('modal-overlay')
    const open = m && !m.classList.contains('hidden')
    if (!open) return null
    const body = (document.getElementById('modal-body') || {}).innerText || ''
    return { title: (document.getElementById('modal-title')||{}).innerText || '', body: body.slice(0, 300) }
  })
  if (modal) { screens.push({ label: 'modal-' + i, tokens: [], attrTokens: [], undefinedHits: [], modal }); await page.screenshot({ path: 'shots/' + (process.env.LANG_MODE||'zh') + '_modal_' + i + '.png' }) }
  await page.evaluate(() => { const acts = document.querySelectorAll('#modal-actions button'); if (acts.length) acts[0].click() })
  await new Promise(r => setTimeout(r, 400))
}
await collect('after-quarters')

const diag = await page.evaluate(() => ({ hasL: typeof window.__L, hasI18N: typeof window.__I18N, htmlLang: document.documentElement.lang, dictKeys: window.REIT_ZH ? Object.keys(window.REIT_ZH).length : -1, gear: !!document.getElementById('btn-settings'), title: document.title }))
fs.writeFileSync(OUT + '-dom.txt', await page.evaluate(() => document.body.innerText))
fs.writeFileSync(OUT + '-report.json', JSON.stringify({ diag, errors, screens }, null, 1))

const total = screens.reduce((a,s)=>a + s.tokens.length, 0)
console.log(JSON.stringify({ diag, errors: errors.slice(0,6), screens: screens.map(s=>({ l: s.label, n: s.tokens.length, undef: s.undefinedHits.length })), uniqueLatinTokens: total }, null, 1))
await browser.close()