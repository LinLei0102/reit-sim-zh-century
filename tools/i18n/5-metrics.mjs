import fs from 'fs'
import path from 'path'
const dir = '../repo/js'
const files = fs.readdirSync(dir).filter(f => f.endsWith('.js'))
const TICK = String.fromCharCode(96)
const reTpl = new RegExp('__L' + TICK, 'g')
let ls = 0, l = 0
const per = []
for(const f of files){
  const s = fs.readFileSync(path.join(dir, f), 'utf8')
  const a = (s.match(/__LS\(/g) || []).length, b = (s.match(reTpl) || []).length
  ls += a; l += b
  if(a + b) per.push([f, a, b])
}
const dictSrc = fs.readFileSync(path.join(dir, 'i18n-zh.js'), 'utf8')
const dict = JSON.parse(dictSrc.slice(dictSrc.indexOf('{'), dictSrc.lastIndexOf('}') + 1))
const keys = Object.keys(dict)
const withHole = keys.filter(k => k.indexOf('\u0000') >= 0).length
const corpus = JSON.parse(fs.readFileSync('corpus-final.json', 'utf8'))
const unsafe = new Set(JSON.parse(fs.readFileSync('unsafe-ids.json', 'utf8')))
const zhChars = keys.reduce((a, k) => a + (dict[k].match(/[\u4e00-\u9fff]/g) || []).length, 0)
const enChars = keys.reduce((a, k) => a + k.length, 0)
console.log(JSON.stringify({
  jsFiles: files.length, tagSites: ls + l, templateTags: l, stringTags: ls,
  dictEntries: keys.length, templateKeys: withHole,
  corpusKeys: corpus.length, protectedKeys: unsafe.size, passthrough: corpus.length - unsafe.size - keys.length,
  enChars, zhChars, dictBytes: dictSrc.length,
  topFiles: per.sort((a,b)=>(b[1]+b[2])-(a[1]+a[2])).slice(0,8)
}, null, 1))