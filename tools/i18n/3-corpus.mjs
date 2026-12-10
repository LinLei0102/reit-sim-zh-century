import fs from 'fs'
const keys = new Set(JSON.parse(fs.readFileSync(process.argv[2] || 'tagged-keys.json','utf8')))
const html = fs.readFileSync('../repo/index.html','utf8')
// strip the inline <script> block: its text is code, not display text
const startTag = html.search(/<script>\s*\n\s*\/\* 2\.0 navigation/)
let doc = html
let inline = ''
if(startTag >= 0){
  const end = html.indexOf('</script>', startTag)
  inline = html.slice(startTag, end)
  doc = html.slice(0, startTag) + html.slice(end)
}
const seen = new Map()
for(const k of keys) seen.set(k, 0)
// text runs between tags
const parts = doc.split(/<[^>]*>/)
for(const p of parts){
  const t = p.replace(/&nbsp;/g,' ').trim()
  if(t.length >= 2 && /[A-Za-z]{2}/.test(t) && !/^[{}\s]+$/.test(t)) if(!seen.has(t)) seen.set(t, 1)
}
// display attributes
const attrRe = /\b(title|placeholder|aria-label|alt)="([^"]*)"/g
let m
while((m = attrRe.exec(doc))){
  const t = m[2].trim()
  if(t.length >= 2 && /[A-Za-z]{2}/.test(t) && !seen.has(t)) seen.set(t, 2)
}
// <title> and meta description
const tm = doc.match(/<title>([^<]*)<\/title>/)
if(tm){ const t = tm[1].trim(); if(!seen.has(t)) seen.set(t, 3) }

const out = []
for(const [k, origin] of seen){
  if(!k || k.length > 4000) continue
  out.push({ id: 'K' + out.length, en: k, origin })
}
// guard: placeholder syntax must not collide with real text
let collide = 0
for(const e of out){ if(/\{\d+\}/.test(e.en)) collide++ }

const ph = s => { let i = 0; return s.split('\u0000').map((p,idx,arr)=> idx === arr.length-1 ? p : p + '⟦' + (i++) + '⟧').join('') }
let chars = 0
const flat = out.map(e => ({ id: e.id, en: ph(e.en), raw: e.en, origin: e.origin }))
for(const e of flat) chars += e.en.length
fs.writeFileSync('corpus-final.json', JSON.stringify(flat))

// chunks: keep source order, ~280 keys and <= 11000 chars
const chunks = []
let cur = [], curChars = 0
for(const e of flat){
  cur.push(e); curChars += e.en.length + 10
  if(cur.length >= 280 || curChars >= 11000){ chunks.push(cur); cur = []; curChars = 0 }
}
if(cur.length) chunks.push(cur)
fs.mkdirSync('chunks', { recursive: true })
chunks.forEach((c,i)=>{ const n = String(i+1).padStart(2,'0'); fs.writeFileSync('chunks/chunk-'+n+'.json', JSON.stringify(c.map(e=>({id:e.id, en:e.en})), null, 0)) })
console.log(JSON.stringify({ total: flat.length, chars, collisions: collide, chunks: chunks.length, firstChunkSample: chunks[0].slice(0,4).map(e=>e.en.slice(0,90)), sizes: chunks.map(c=>c.length) }, null, 1))