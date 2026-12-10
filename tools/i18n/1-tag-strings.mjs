import * as acorn from 'acorn'
import fs from 'fs'
import path from 'path'

const root = process.argv[2] || '../repo'
const DRY = process.argv.includes('--dry')
const PH = '\u0000'
const LOGIC_METHODS = new Set(['includes','indexOf','lastIndexOf','startsWith','endsWith','match','matchAll','replace','replaceAll','split','join','trim','toLowerCase','toUpperCase','padStart','padEnd','querySelector','querySelectorAll','getElementById','getElementsByClassName','getElementsByTagName','closest','contains','add','remove','toggle','setAttribute','getAttribute','hasAttribute','addEventListener','removeEventListener','splice','filter','find','findIndex','some','every','sort','localeCompare','charAt','slice','substring','substr','parseFloat','parseInt','Number','Boolean','isNaN','test','exec','dispatchEvent','toFixed','toString','valueOf'])
const LOGIC_OPS = new Set(['===','!==','==','!=','<','>','<=','>=','in','instanceof'])
const CSSY = /(^\s*[.#]?[\w-]+\s*\{[^}]*:[^}]*\}|^\s*[a-z-]+\s*:\s*[^;{]+;\s*$)/
const PATHY = /^(assets\/|https?:\/\/|\.{0,2}\/|[\w./-]+\.(jpg|jpeg|png|webp|svg|gif|mp3|ogg|wav|css|js|json|html|woff2?|ttf)$)/i
const SKIP_FILES = new Set(['i18n.js','i18n-zh.js'])

const files = []
function walkDir(dir){ for(const e of fs.readdirSync(dir,{withFileTypes:true})){ const p=path.join(dir,e.name); if(e.isDirectory()){ if(e.name==='node_modules') continue; walkDir(p) } else if(p.endsWith('.js')) files.push(p) } }
walkDir(path.join(root,'js'))

const keys = new Set()
let tagged = 0, wrappedStr = 0
const stats = new Map()
const report = []

function keyOf(node){
  if(node.type === 'Literal') return node.value
  let s = ''
  node.quasis.forEach((q,i)=>{ s += (q.value.cooked !== undefined ? q.value.cooked : q.value.raw); if(i<node.expressions.length) s += PH })
  return s
}

for(const f of files){
  const base = path.basename(f)
  if(SKIP_FILES.has(base)) continue
  const src = fs.readFileSync(f,'utf8')
  let ast
  try { ast = acorn.parse(src, {ecmaVersion:2022, sourceType:'script', locations:true}) } catch(e){ report.push('PARSE-FAIL '+base+': '+e.message); continue }
  const edits = []   // {at, text} inserts before, or {start,end,wrap}
  const wraps = []

  function visit(node, parent, key){
    if(!node || typeof node.type !== 'string') return
    let v = null
    if(node.type === 'Literal' && typeof node.value === 'string') v = node.value
    else if(node.type === 'TemplateLiteral') v = keyOf(node)

    if(v !== null){
      const txt = (v || '').replace(new RegExp(PH,'g'),' ')
      let skip = null
      if(parent){
        if(parent.type === 'Property' && key === 'key') skip = 'prop-key'
        else if(parent.type === 'MemberExpression' && key === 'property') skip = 'member-prop'
        else if(parent.type === 'MethodDefinition' || parent.type === 'PropertyDefinition') skip = 'class-key'
        else if(parent.type === 'BinaryExpression' && LOGIC_OPS.has(parent.operator)) skip = 'binary'
        else if(parent.type === 'UnaryExpression') skip = 'unary'
        else if(parent.type === 'SwitchCase' && key === 'test') skip = 'switch'
        else if(parent.type === 'TaggedTemplateExpression' && key === 'quasi') skip = 'tagged'
        else if(parent.type === 'ExpressionStatement' && parent.directive !== undefined && key === 'expression') skip = 'directive'
        else if(parent.type === 'IfStatement' || parent.type === 'WhileStatement' || parent.type === 'DoWhileStatement') skip = 'test'
        else if(parent.type === 'NewExpression' && parent.callee && parent.callee.type === 'Identifier' && (parent.callee.name === 'RegExp' || parent.callee.name === 'Function')) skip = 'regexp'
        else if(parent.type === 'CallExpression' && key === 'arguments'){
          const c = parent.callee
          if(c && c.type === 'MemberExpression' && c.property && c.property.type === 'Identifier' && LOGIC_METHODS.has(c.property.name)) skip = 'method'
          if(c && c.type === 'Identifier' && (c.name === 'RegExp' || c.name === 'Function' || c.name === 'eval' || c.name === 'require')) skip = 'call'
        }
      }
      if(skip) stats.set(skip, (stats.get(skip)||0)+1)
      else {
        const trimmed = txt.trim()
        const hasTag = /<\/?[a-zA-Z][^>]*>/.test(txt)
        const prose = trimmed.length >= 2 && /[A-Za-z]{2}/.test(trimmed) && (hasTag || (!CSSY.test(txt) && !PATHY.test(trimmed)))
        if(prose){
          keys.add(v)
          if(node.type === 'TemplateLiteral'){
            // tag the template: insert '__L' right at the backtick
            wraps.push({ start: node.start, end: node.start, text: '__L' })
            tagged++
          } else {
            wraps.push({ start: node.start, end: node.start, text: '__LS(' })
            wraps.push({ start: node.end, end: node.end, text: ')' })
            wrappedStr++
          }
        } else stats.set('non-prose', (stats.get('non-prose')||0)+1)
      }
    }
    for(const k of Object.keys(node)){
      if(k === 'loc') continue
      if(node.type === 'TemplateElement' && k === 'value') continue
      const c = node[k]
      if(Array.isArray(c)){ for(const x of c) if(x && typeof x.type === 'string') visit(x, node, k) }
      else if(c && typeof c.type === 'string') visit(c, node, k)
    }
  }
  visit(ast, null, null)

  if(!wraps.length){ report.push(base+': 0 tags'); continue }
  wraps.sort((a,b)=> b.start - a.start || b.end - a.end)
  let out = src
  for(const w of wraps){ out = out.slice(0, w.start) + w.text + out.slice(w.start) }
  if(!DRY) fs.writeFileSync(f, out)
  report.push(base+': '+wraps.length+' inserts')
}

fs.writeFileSync('tagged-keys.json', JSON.stringify([...keys]))
console.log(JSON.stringify({ files: files.length, templates: tagged, strings: wrappedStr, uniqueKeys: keys.size, skipped: [...stats.entries()].sort((a,b)=>b[1]-a[1]), dry: DRY, report: report.slice(0,60) }, null, 1))