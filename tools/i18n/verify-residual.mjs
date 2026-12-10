import fs from 'fs'
const zh = JSON.parse(fs.readFileSync('zh-report.json','utf8'))
const en = JSON.parse(fs.readFileSync('orig-report.json','utf8'))
const nameish = /^[A-Z][a-z]+$/
const okWords = new Set(['REIT','NOI','AFFO','FFO','NAV','EPS','LTV','IPO','AGM','PR','CEO','CFO','COO','KPI','M','Q','Y','Map','ID','OK','US','EU','GDP','EBITDA','IRR','ROI','BPS','FCF','TTM','YOY','QOQ','A','B','C','D','E','F','G','H','I','J','K','L','N','O','P','R','S','T','U','V','W','X','Z'])
// proper nouns we deliberately keep in Latin script
const proper = /^(Gary|Levi|Kessler|Harlow|Jenkins|Chen|Okafor|Petrova|Williams|Hassan|Eleanor|Sebastian|Voss|Dahl|Mansour|Grace|Jack|Bob|Tex|Pryce|Sato|Brenner|Quint|Hal|Ren|Wex|Riverton|Meridian|Albanacht|Aleph|Wexmoor|Rennick|Halden|Halstead|Bracken|Marlow|Crane|Vane|Ashby)$/i

const perScreen = new Map()
for (const s of zh.screens) {
  const seen = new Set()
  for (const [w, n] of s.tokens) {
    if (!/[A-Za-z]{2}/.test(w)) continue
    if (okWords.has(w)) continue
    if (proper.test(w)) continue
    if (nameish.test(w) && w.length > 3) continue      // person/company names in title case
    if (!seen.has(w)) { seen.add(w); const arr = perScreen.get(w) || []; arr.push(s.label + '×' + n); perScreen.set(w, arr) }
  }
}
const rows = [...perScreen.entries()].map(([w, where]) => ({ w, n: where.length, where: where.slice(0, 3).join(',') }))
rows.sort((a, b) => b.n - a.n)
const zhText = fs.readFileSync('zh-dom.txt','utf8')
// crude English-sentence detector: 3+ latin words in a row inside visible text
const sentences = (zhText.match(/[A-Za-z][A-Za-z'’,.\-]*(?:\s+[A-Za-z][A-Za-z'’,.\-]*){3,}/g) || [])
fs.writeFileSync('residual.json', JSON.stringify(rows, null, 1))
fs.writeFileSync('residual-sentences.txt', sentences.join('\n'))
console.log(JSON.stringify({ tokens: rows.length, top: rows.slice(0, 45).map(r => r.w + ' (' + r.n + ') ' + r.where), sentences: sentences.length, sentenceSample: sentences.slice(0, 8) }, null, 1))