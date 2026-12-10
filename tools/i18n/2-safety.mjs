import * as acorn from 'acorn'
import fs from 'fs'
import path from 'path'

const root = '../repo'
const PH = '\u0000'
const LOGIC_METHODS = new Set(['includes','indexOf','lastIndexOf','startsWith','endsWith','match','matchAll','replace','replaceAll','split','join','trim','toLowerCase','toUpperCase','querySelector','querySelectorAll','getElementById','getElementsByClassName','getElementsByTagName','closest','contains','add','remove','toggle','setAttribute','getAttribute','hasAttribute','addEventListener','removeEventListener','splice','filter','find','findIndex','some','every','sort','localeCompare','test','exec','dispatchEvent','slice','substring','substr','parseFloat','parseInt','Number','Boolean','isNaN','toString'])
const LOGIC_OPS = new Set(['===','!==','==','!=','<','>','<=','>=','in','instanceof'])

const files = []
function walkDir(dir){ for(const e of fs.readdirSync(dir,{withFileTypes:true})){ const p=path.join(dir,e.name); if(e.isDirectory()){ if(e.name==='node_modules') continue; walkDir(p) } else if(p.endsWith('.js')) files.push(p) } }
walkDir(path.join(root,'js'))

const unsafe = new Map()   // value -> reason
const keyNames = new Set()  // every property name used anywhere: a string equal to one is a table key, never display text
function mark(v, why){ if(!unsafe.has(v)) unsafe.set(v, why) }
function noteKey(n){ if(typeof n === 'string' && n) keyNames.add(n) }
function keyOf(node){
  if(node.type === 'Literal') return node.value
  let s = ''
  node.quasis.forEach((q,i)=>{ s += (q.value.cooked !== undefined ? q.value.cooked : q.value.raw); if(i<node.expressions.length) s += PH })
  return s
}

for(const f of files){
  if(/i18n(-zh)?\.js$/.test(f)) continue
  const src = fs.readFileSync(f,'utf8')
  let ast; try { ast = acorn.parse(src, {ecmaVersion:2022, sourceType:'script', locations:true}) } catch(e){ continue }
  (function visit(node, parent, key){
    if(!node || typeof node.type !== 'string') return
    if(parent && parent.type === 'Property' && key === 'key' && node.type === 'Identifier') noteKey(node.name)
    if(parent && parent.type === 'MemberExpression' && key === 'property' && node.type === 'Identifier') noteKey(node.name)
    if(node.type === 'Literal' && typeof node.value === 'string' || node.type === 'TemplateLiteral'){
      const v = keyOf(node)
      if(parent && parent.type === 'Property' && key === 'key') noteKey(v)
      if(parent && parent.type === 'MemberExpression' && key === 'property') noteKey(v)
      /* identifiers are table keys too */
      if(node.type === 'Property' && key === 'key' && node.key && node.key.type === 'Identifier') noteKey(node.key.name)
      if(node.type === 'MemberExpression' && key === 'property' && node.property && node.property.type === 'Identifier') noteKey(node.property.name)
      if(parent){
        if(parent.type === 'Property' && key === 'key') mark(v,'prop-key')
        else if(parent.type === 'MemberExpression' && key === 'property') mark(v,'member-prop')
        else if(parent.type === 'BinaryExpression' && LOGIC_OPS.has(parent.operator)) mark(v,'cmp')
        else if(parent.type === 'UnaryExpression') mark(v,'unary')
        else if(parent.type === 'SwitchCase' && key === 'test') mark(v,'switch')
        else if(parent.type === 'CallExpression' && key === 'arguments'){
          const c = parent.callee
          if(c && c.type === 'MemberExpression' && c.property && c.property.type === 'Identifier' && LOGIC_METHODS.has(c.property.name)) mark(v,'method')
        }
        // enum-ish: value of an object property, lowercase single token
        if(parent.type === 'Property' && key === 'value' && /^[a-z][A-Za-z0-9_-]*$/.test(v)) mark(v,'enum-value')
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
}

// identifier-shaped keys: lowercase single token, or dotted/path shaped, or all-caps constant
function identifierish(s){
  if(/\s/.test(s)) return false
  if(/^\s|\s$/.test(s)) return false   // bare concatenation fragment: cannot be a code identifier
  if(/[_.\/:@-]/.test(s)) return true            // ids, paths, css classes, slugs
  if(/[a-z][A-Z]/.test(s)) return true            // camelCase
  // all-caps single tokens are UI labels here (CASH, SHARE PRICE); the table-key rule covers real constants
  if(/\d/.test(s) && /[a-zA-Z]/.test(s)) return true  // mixed alnum tokens
  return false
}

const corpus = JSON.parse(fs.readFileSync('corpus-final.json','utf8'))
const stats = { total: corpus.length, unsafeLogic: 0, identifier: 0, clean: 0 }
const flagged = []
for(const e of corpus){
  let why = unsafe.get(e.raw)
  if(!why && identifierish(e.raw.trim())) why = 'identifier'
  if(why){ if(why === 'identifier') stats.identifier++; else stats.unsafeLogic++; if(flagged.length < 25) flagged.push([e.id, e.en.slice(0,60), why]) }
  else stats.clean++
}
for(const e of corpus){
  if(!keyNames.has(e.raw.trim())) continue
  if(e.origin > 0) continue                                   // static HTML text/attributes are display text by construction
  if(/\s/.test(e.raw.trim())) continue                        // multi-word phrases are never table keys
  if(/^\s|\s$/.test(e.raw)) continue                            // concatenation fragment (" qtrs"): cannot be a lookup key
  if(/^[A-Z][a-z]+$/.test(e.raw.trim()) && !/[A-Z]/.test(e.raw.trim().slice(1))) continue  // single Titlecase word: a label, not a key
  unsafe.set(e.raw, 'table-key')
}
const unsafeIds = []
for(const e of corpus){
  const why = unsafe.get(e.raw) || (identifierish(e.raw.trim()) ? 'identifier' : null)
  if(why) unsafeIds.push(e.id)
}
fs.writeFileSync('unsafe-ids.json', JSON.stringify(unsafeIds))
console.log(JSON.stringify({ stats, flagged, unsafeTotal: unsafe.size }, null, 1))