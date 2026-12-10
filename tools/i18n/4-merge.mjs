import fs from 'fs'
import path from 'path'

const PHRE = /⟦(\d+)⟧/g
const TAGRE = /<\/?([a-zA-Z][a-zA-Z0-9]*)/g
const ATTRRE = /\s([a-zA-Z-]+)=/g

const corpus = JSON.parse(fs.readFileSync('corpus-final.json','utf8'))
const byId = new Map(corpus.map(e => [e.id, e]))
const unsafeIds = new Set(fs.existsSync('unsafe-ids.json') ? JSON.parse(fs.readFileSync('unsafe-ids.json','utf8')) : [])
const zhDir = 'zh'
const overrides = (fs.existsSync('overrides.json') ? JSON.parse(fs.readFileSync('overrides.json','utf8')) : [])
  .concat(fs.existsSync('manual.json') ? JSON.parse(fs.readFileSync('manual.json','utf8')) : [])
const files = fs.existsSync(zhDir) ? fs.readdirSync(zhDir).filter(f=>/^chunk-\d+\.json$/.test(f)).sort() : []

const dict = {}
const problems = []
const missingIds = new Set(byId.keys())
let translated = 0, passthrough = 0, checked = 0, skippedUnsafe = 0

function phs(s){ const out=[]; let m; PHRE.lastIndex=0; while((m=PHRE.exec(s))) out.push(+m[1]); return out }
function tags(s){ const out=[]; let m; TAGRE.lastIndex=0; while((m=TAGRE.exec(s))) out.push(m[1].toLowerCase()+'|'+(s[m.index+1]==='/'?'/':'o')); return out.sort().join(',') }
function attrs(s){ const out=[]; let m; ATTRRE.lastIndex=0; while((m=ATTRRE.exec(s))) out.push(m[1].toLowerCase()); return out.sort().join(',') }

for(const o of overrides){
  if(o.en !== undefined && o.id === undefined){
    const raw = o.en
    const a = phs(raw), b = phs(o.zh)
    if(a.length !== b.length || a.some((v,i)=>v!==b[i])){ problems.push('override(en) 占位符不一致: '+raw.slice(0,40)); continue }
    if(tags(raw) !== tags(o.zh)){ problems.push('override(en) 标签不一致: '+raw.slice(0,40)); continue }
    dict[raw] = o.zh; translated++; continue
  }
  if(!byId.has(o.id)){ problems.push('override 未知 id '+o.id); continue }
  const en = byId.get(o.id).en
  const a = phs(en), b = phs(o.zh)
  if(a.length !== b.length || a.some((v,i)=>v!==b[i])){ problems.push('override '+o.id+' 占位符不一致'); continue }
  if(tags(en) !== tags(o.zh)){ problems.push('override '+o.id+' HTML 标签不一致'); continue }
  dict[byId.get(o.id).raw] = o.zh.replace(PHRE, '\u0000')
  missingIds.delete(o.id)
  translated++
}

for(const f of files){
  let arr
  try { arr = JSON.parse(fs.readFileSync(path.join(zhDir,f),'utf8')) } catch(e){ problems.push(f+': JSON 解析失败 '+e.message); continue }
  if(!Array.isArray(arr)){ problems.push(f+': 不是数组'); continue }
  for(const item of arr){
    const id = item && item.id, zh = item && item.zh
    if(!byId.has(id)){ problems.push(f+': 未知 id '+id); continue }
    if(unsafeIds.has(id)){ missingIds.delete(id); skippedUnsafe++; continue }
    if(typeof zh !== 'string' || !zh.trim()){ problems.push(f+': '+id+' 空译文'); continue }
    const en = byId.get(id).en
    missingIds.delete(id)
    checked++
    const a = phs(en), b = phs(zh)
    if(a.length !== b.length || a.some((v,i)=>v!==b[i])){ problems.push(f+': '+id+' 占位符不一致 en='+JSON.stringify(a)+' zh='+JSON.stringify(b)); continue }
    if(tags(en) !== tags(zh)){ problems.push(f+': '+id+' HTML 标签不一致'); continue }
    if(attrs(en) !== attrs(zh)){ problems.push(f+': '+id+' 属性名不一致'); continue }
    const raw = byId.get(id).raw
    const val = zh.replace(PHRE, '\u0000')
    if(val === raw){ passthrough++; continue }
    dict[raw] = val
    translated++
  }
}

const out = '/* REIT SIM 2.0 — 简体中文语言包（自动生成，请勿手改）\n   键 = 源码中的英文字面量（模板串的插值位置用 \\u0000 表示）\n   值 = 简体中文。缺键时运行时回退英文原文。 */\nwindow.REIT_ZH = ' + JSON.stringify(dict, null, 0) + ';\n'
fs.writeFileSync('../repo/js/i18n-zh.js', out)

console.log(JSON.stringify({
  chunkFiles: files.length, checked, translated, passthrough, skippedUnsafe,
  missing: missingIds.size, missingSample: [...missingIds].slice(0,5),
  problems: problems.length, problemSample: problems.slice(0,12),
  dictBytes: out.length
}, null, 1))