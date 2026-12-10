import * as acorn from 'acorn'
import fs from 'fs'
import path from 'path'
const dir = '../repo/js'
const files = fs.readdirSync(dir).filter(f => f.endsWith('.js') && f !== 'i18n.js' && f !== 'i18n-zh.js')
const PAT = /^\s*\/\s*[A-Za-z]/
let tagged = 0
const added = []
for(const f of files){
  const p = path.join(dir, f)
  const src = fs.readFileSync(p, 'utf8')
  let ast; try { ast = acorn.parse(src, {ecmaVersion:2022, sourceType:'script', locations:true}) } catch(e){ continue }
  const sites = []
  ;(function visit(node, parent, key){
    if(!node || typeof node.type !== 'string') return
    if(node.type === 'Literal' && typeof node.value === 'string' && PAT.test(node.value)){
      const before = src.slice(Math.max(0, node.start - 6), node.start)
      if(!/__LS\(\s*$/.test(before)) sites.push({ start: node.start, end: node.end, v: node.value })
    }
    if(node.type === 'TemplateLiteral'){
      const key2 = node.quasis.map(q => q.value.cooked ?? q.value.raw).join('')
      if(PAT.test(key2)){
        const before = src.slice(Math.max(0, node.start - 3), node.start)
        if(!/__L$/.test(before)) sites.push({ start: node.start, end: node.start, tpl: true, v: key2 })
      }
    }
    for(const k of Object.keys(node)){
      if(k === 'loc') continue
      if(node.type === 'TemplateElement' && k === 'value') continue
      const c = node[k]
      if(Array.isArray(c)){ for(const x of c) if(x && typeof x.type === 'string') visit(x, node, k) }
      else if(c && typeof c.type === 'string') visit(c, node, k)
    }
  })(ast, null, null)
  if(!sites.length) continue
  sites.sort((a,b) => b.start - a.start)
  let out = src
  for(const s of sites){
    if(s.tpl){ out = out.slice(0, s.start) + '__L' + out.slice(s.start); added.push(s.v) }
    else { out = out.slice(0, s.end) + ')' + out.slice(s.end); out = out.slice(0, s.start) + '__LS(' + out.slice(s.start); added.push(s.v) }
    tagged++
  }
  fs.writeFileSync(p, out)
}
fs.writeFileSync('tagged2-keys.json', JSON.stringify([...new Set(added)]))
console.log(JSON.stringify({ tagged, files: files.length, keys: [...new Set(added)].slice(0, 20) }, null, 1))