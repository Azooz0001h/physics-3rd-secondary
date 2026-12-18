import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const srcDir = path.join(root, 'assets-src', 'story-originals')
const outDir = path.join(root, 'public', 'images', 'chapter-01-story')
const WIDTHS = [
  { width: 800, maxBytes: 300 * 1024 },
  { width: 1600, maxBytes: 700 * 1024 }
]
const QUALITIES = [72, 65, 60]
const PAGES = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'))

function runFfmpeg(args) {
  const res = spawnSync('ffmpeg', args, { encoding: 'utf8' })
  if (res.error) {
    if (res.error.code === 'ENOENT') throw new Error('ffmpeg not found on PATH')
    throw res.error
  }
  if (res.status !== 0) {
    throw new Error(`ffmpeg exited ${res.status}: ${(res.stderr || '').trim()}`)
  }
}

function kb(bytes) {
  return (bytes / 1024).toFixed(1)
}

fs.mkdirSync(outDir, { recursive: true })

const rows = []
let failures = 0
let totalBytes = 0

for (const nn of PAGES) {
  const input = path.join(srcDir, `page-${nn}.jpg`)
  if (!fs.existsSync(input)) {
    console.error(`Missing original: ${input}`)
    failures++
    continue
  }
  const row = { page: nn, outputs: [] }
  for (const { width, maxBytes } of WIDTHS) {
    const output = path.join(outDir, `page-${nn}-${width}.webp`)
    let usedQ = 0
    let bytes = 0
    let ok = false
    for (const q of QUALITIES) {
      runFfmpeg([
        '-y',
        '-loglevel', 'error',
        '-i', input,
        '-vf', `scale=${width}:-2`,
        '-c:v', 'libwebp',
        '-quality', String(q),
        output
      ])
      usedQ = q
      bytes = fs.statSync(output).size
      if (bytes <= maxBytes) {
        ok = true
        break
      }
      console.log(`! page-${nn}-${width}.webp q${q} = ${kb(bytes)}KB > ${kb(maxBytes)}KB, retrying lower quality`)
    }
    totalBytes += bytes
    if (!ok) {
      failures++
      console.error(`FAIL page-${nn}-${width}.webp still ${kb(bytes)}KB at q${usedQ} (limit ${kb(maxBytes)}KB)`)
    }
    row.outputs.push({ width, bytes, q: usedQ, ok })
  }
  rows.push(row)
}

console.log('')
console.log('Page | 800w file            | 800w size | 1600w file           | 1600w size | q800/q1600')
console.log('-----+----------------------+-----------+----------------------+------------+-----------')
for (const row of rows) {
  const [a, b] = row.outputs
  console.log(
    `${row.page}   | page-${row.page}-800.webp   | ${kb(a.bytes).padStart(7)}KB | page-${row.page}-1600.webp  | ${kb(b.bytes).padStart(8)}KB | q${a.q}/q${b.q}`
  )
}
console.log('')
console.log(`Total shipped WebP payload: ${kb(totalBytes)}KB (${(totalBytes / 1024 / 1024).toFixed(2)}MB)`)

if (failures > 0) {
  console.error(`\nFailed: ${failures} file(s) exceeded the size budget.`)
  process.exit(1)
}
