import fs from 'fs'
import puppeteer from 'puppeteer-core'

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const URL = process.env.URL || 'http://127.0.0.1:8199/'
const MODE = process.env.OUT || 'zh'
fs.mkdirSync('shots', { recursive: true })

const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox','--disable-gpu','--window-size=1440,960'] })
const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 960 })
const errors = []
page.on('pageerror', e => errors.push(e.message + ' @ ' + (e.stack||'').split('\n')[1]))
await page.evaluateOnNewDocument((l) => { try { localStorage.setItem('reitsim2.lang', l); localStorage.removeItem('reitsim2.save') } catch(e){} }, MODE)
await page.goto(URL, { waitUntil: 'networkidle2' })
await new Promise(r => setTimeout(r, 500))
await page.evaluate(() => {
  const n = document.getElementById('input-player-name'); if (n) n.value = 'YG'
  const c = document.getElementById('input-reit-name'); if (c) c.value = 'Aleph'
  const t = document.getElementById('input-tutorial'); if (t) t.checked = false
})
await page.click('#btn-new-game-go').catch(()=>{})
await new Promise(r => setTimeout(r, 1200))

const seen = new Map()
const scavenge = async () => page.evaluate(() => {
  const out = []
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  let n
  while ((n = w.nextNode())) {
    const el = n.parentElement; if (!el) continue
    const cs = getComputedStyle(el)
    if (cs.display === 'none' || cs.visibility === 'hidden' || el.offsetParent === null) continue
    for (const m of (n.nodeValue||'').matchAll(/[A-Za-z][A-Za-z'’.-]{1,}/g)) out.push(m[0])
  }
  return out
})

const rounds = []
for (let i = 0; i < 90; i++) {
  const done = await page.evaluate(() => !!(window.GameState && GameState.meta && GameState.meta.gameOver))
  if (done) break
  await page.evaluate(() => {
    const open = document.getElementById('modal-overlay')
    if (!open || open.classList.contains('hidden')) return
    const choice = document.querySelectorAll('#modal-body .decision-choice')
    if (choice.length) { choice[0].click(); return }
    const acts = [...document.querySelectorAll('#modal-actions button')].filter(b => !b.disabled)
    if (acts.length) { (acts.find(b => b.className.includes('btn-primary')) || acts[0]).click(); return }
    const close = document.getElementById('btn-help-close') || document.querySelector('.modal-close')
    if (close) close.click()
  })
  await page.evaluate(() => { const b = document.getElementById('btn-advance-quarter'); if (b && !b.disabled) b.click() })
  await new Promise(r => setTimeout(r, 260))
  for (const t of await scavenge()) seen.set(t, (seen.get(t) || 0) + 1)
  const st = await page.evaluate(() => ({ y: GameState.meta.year, q: GameState.meta.quarter, over: !!GameState.meta.gameOver, cash: Math.round(GameState.company ? GameState.company.cash || 0 : 0) }))
  rounds.push(st)
  if (i % 12 === 0) await page.screenshot({ path: 'shots/' + MODE + '_play_' + i + '.png' })
}
const final = await page.evaluate(() => ({ over: !!(GameState.meta && GameState.meta.gameOver), y: GameState.meta && GameState.meta.year, q: GameState.meta && GameState.meta.quarter }))
await page.screenshot({ path: 'shots/' + MODE + '_play_end.png' })
const saveJson = await page.evaluate(() => { try { return localStorage.getItem('reitsim2.save') } catch(e) { return null } })
if (saveJson) fs.writeFileSync(MODE + '-save.json', saveJson)
const bodyText = await page.evaluate(() => document.body.innerText)
fs.writeFileSync(MODE + '-playtext.txt', bodyText)
const tokens = [...seen.entries()].sort((a,b)=>b[1]-a[1])
fs.writeFileSync(MODE + '-playtokens.json', JSON.stringify(tokens))
console.log(JSON.stringify({ final, errors: errors.slice(0,8), rounds: rounds.length, save: !!saveJson, tokens: tokens.length }, null, 1))
await browser.close()