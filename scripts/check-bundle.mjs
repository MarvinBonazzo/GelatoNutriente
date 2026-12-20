// Fails when the JavaScript needed to open the app grows over the limit. Run after "vite build".
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const limitKb = 400
const assets = 'dist/assets'
const files = readdirSync(assets).filter(file => file.endsWith('.js'))
const size = file => statSync(join(assets, file)).size / 1000

/** A chunk with everything it imports statically, which the browser must download together. */
function withImports(file, found = new Set()) {
  if (found.has(file)) return found
  found.add(file)
  for (const [, name] of readFileSync(join(assets, file), 'utf8').matchAll(/(?:from|import)\s*["']\.\/([^"']+\.js)["']/g)) withImports(name, found)
  return found
}
const total = set => [...set].reduce((sum, file) => sum + size(file), 0)
const html = readFileSync('dist/index.html', 'utf8')
const entries = [...html.matchAll(/(?:src|href)="\.\/assets\/([^"]+\.js)"/g)].map(match => match[1])
if (!entries.length) throw new Error('Nessun file JavaScript trovato in dist/index.html.')

const initial = new Set(entries.flatMap(file => [...withImports(file)]))
const firstPage = files.find(file => file.startsWith('DietEditor-'))
const opened = new Set([...initial, ...(firstPage ? withImports(firstPage) : [])])
console.log(`JavaScript iniziale: ${total(initial).toFixed(1)} kB (limite ${limitKb}). Con la prima pagina: ${total(opened).toFixed(1)} kB.`)
const unused = files.filter(file => /^(html2canvas|purify|index\.es)/.test(file))
if (unused.length) { console.error(`File che l'app non usa mai: ${unused.join(', ')}`); process.exitCode = 1 }
if (total(initial) > limitKb) { console.error(`Il JavaScript iniziale supera il limite di ${limitKb} kB.`); process.exitCode = 1 }
