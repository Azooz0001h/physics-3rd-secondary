#!/usr/bin/env node
// Local zero-dependency Content Studio for physics-3rd-secondary.
// Run with: npm run studio  ->  http://127.0.0.1:4322
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const HOST = '127.0.0.1'
const PORT = 4322
const BACKUP_DIR = path.join(ROOT, '.studio-backup')
const ALLOWED_EXACT = new Set(['src/data/updates.ts', 'src/data/story.ts'])
const LESSON_DIRS = {
  'src/content/lessons/': 'ar',
  'src/content/lessons-en/': 'en',
}
const REQUIRED_KEYS = ['title', 'unit', 'lesson', 'prerequisites', 'tags']
const KEY_ORDER = ['title', 'unit', 'lesson', 'prerequisites', 'tags', 'simulationUrl', 'videoScript', 'videos']
const YT_RE = /^[A-Za-z0-9_-]{11}$/

class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message)
    this.status = status
    this.extra = extra
  }
}

const toPosix = (p) => p.split(path.sep).join('/')
const stripBom = (s) => (s.charCodeAt(0) === 0xfeff ? s.slice(1) : s)

function resolveAllowed(rel, opts = {}) {
  if (typeof rel !== 'string' || !rel.trim()) throw new HttpError(400, 'Missing path')
  const raw = rel.trim().replace(/\\/g, '/').replace(/^\.\//, '')
  if (raw.includes('\0') || raw.split('/').some((seg) => seg === '..' || seg === '') || /^[A-Za-z]:/.test(raw) || raw.startsWith('/')) {
    throw new HttpError(400, 'Invalid path')
  }
  const abs = path.resolve(ROOT, raw)
  const relCheck = toPosix(path.relative(ROOT, abs))
  if (relCheck !== raw && relCheck !== raw.replace(/\/+/g, '/')) throw new HttpError(400, 'Invalid path')
  const allowed = relCheck.startsWith('src/content/') || ALLOWED_EXACT.has(relCheck)
  if (!allowed) throw new HttpError(403, 'Writes are only allowed inside src/content/**, src/data/updates.ts and src/data/story.ts')
  if (opts.mustExist !== false && !fs.existsSync(abs)) throw new HttpError(404, 'File not found: ' + relCheck)
  if (fs.existsSync(abs) && fs.statSync(abs).isDirectory()) throw new HttpError(400, 'Path is a directory')
  return { rel: relCheck, abs }
}

function ensureBackupIgnored() {
  try {
    const gitDir = path.join(ROOT, '.git')
    if (!fs.existsSync(gitDir) || !fs.statSync(gitDir).isDirectory()) return
    const exclude = path.join(gitDir, 'info', 'exclude')
    fs.mkdirSync(path.dirname(exclude), { recursive: true })
    const cur = fs.existsSync(exclude) ? fs.readFileSync(exclude, 'utf8') : ''
    if (!cur.split(/\r?\n/).some((l) => l.trim() === '.studio-backup/')) {
      fs.appendFileSync(exclude, (cur && !cur.endsWith('\n') ? '\n' : '') + '.studio-backup/\n')
    }
  } catch {}
}

function newTimestamp(prefixDir = BACKUP_DIR) {
  const base = new Date().toISOString().replace(/[:.]/g, '-')
  let ts = base
  let n = 1
  while (fs.existsSync(path.join(prefixDir, ts))) ts = base + '-' + n++
  return ts
}

function makeBackup(rel, buffer) {
  ensureBackupIgnored()
  const ts = newTimestamp()
  const dest = path.join(BACKUP_DIR, ts, ...rel.split('/'))
  fs.mkdirSync(path.dirname(dest), { recursive: true })
  fs.writeFileSync(dest, buffer)
  return { timestamp: ts, path: rel }
}

function writeWithBackup(rel, content) {
  const { abs } = resolveAllowed(rel)
  const original = fs.readFileSync(abs)
  const meta = makeBackup(rel, original)
  fs.writeFileSync(abs, Buffer.isBuffer(content) ? content : Buffer.from(content, 'utf8'))
  return meta
}

// ---------- Frontmatter parsing / serialization ----------
function detectEol(text) {
  return text.includes('\r\n') ? '\r\n' : '\n'
}

function splitLines(text) {
  return text.split(/\r?\n/)
}

function parseQuoted(raw) {
  const s = raw.trim()
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    const quote = s[0]
    const inner = s.slice(1, -1)
    let out = ''
    for (let i = 0; i < inner.length; i++) {
      const ch = inner[i]
      if (ch === '\\' && i + 1 < inner.length) {
        const n = inner[++i]
        if (n === 'n') out += '\n'
        else if (n === 'r') out += '\r'
        else if (n === 't') out += '\t'
        else if (n === 'u' && /^[0-9a-fA-F]{4}$/.test(inner.slice(i + 1, i + 5))) {
          out += String.fromCharCode(parseInt(inner.slice(i + 1, i + 5), 16))
          i += 4
        } else out += n
      } else if (ch === quote) {
        throw new Error('Unexpected quote in string')
      } else out += ch
    }
    return out
  }
  return s
}

function parseStringList(raw) {
  const s = raw.trim()
  if (!s.startsWith('[') || !s.endsWith(']')) throw new Error('Expected inline array')
  const inner = s.slice(1, -1).trim()
  if (!inner) return []
  const out = []
  let i = 0
  while (i < inner.length) {
    while (i < inner.length && /[\s,]/.test(inner[i])) i++
    if (i >= inner.length) break
    const q = inner[i]
    if (q !== '"' && q !== "'") throw new Error('Expected quoted string in array')
    let val = ''
    i++
    let closed = false
    while (i < inner.length) {
      const ch = inner[i++]
      if (ch === '\\' && i < inner.length) {
        const n = inner[i++]
        if (n === 'n') val += '\n'
        else if (n === 'r') val += '\r'
        else if (n === 't') val += '\t'
        else val += n
      } else if (ch === q) {
        closed = true
        break
      } else val += ch
    }
    if (!closed) throw new Error('Unterminated string in array')
    out.push(val)
    while (i < inner.length && /\s/.test(inner[i])) i++
    if (i < inner.length && inner[i] === ',') i++
  }
  return out
}

function stripBlockEmptyTail(lines) {
  const tail = []
  const body = lines.slice()
  while (body.length && body[body.length - 1].trim() === '') {
    tail.unshift(body.pop())
  }
  return { body, tail }
}

function parseVideoValueBlock(lines) {
  const { body } = stripBlockEmptyTail(lines)
  const videos = []
  let cur = null
  for (const line of body) {
    if (!line.trim()) continue
    const itemStart = line.match(/^\s*-\s+([A-Za-z][A-Za-z0-9_]*):\s*(.*)$/)
    const prop = itemStart ? itemStart : line.match(/^\s+([A-Za-z][A-Za-z0-9_]*):\s*(.*)$/)
    if (!prop) throw new Error('Invalid videos entry: ' + line.trim())
    if (itemStart) {
      cur = {}
      videos.push(cur)
    }
    if (!cur) throw new Error('Invalid videos list')
    const key = prop[1]
    const valRaw = prop[2].trim()
    if (key === 'minutes') cur.minutes = valRaw === '' ? undefined : Number(valRaw)
    else cur[key] = parseQuoted(valRaw)
  }
  return videos
}

function parseFrontmatter(fmLines) {
  const blocks = []
  let current = null
  for (let i = 0; i < fmLines.length; i++) {
    const line = fmLines[i]
    const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*):(?:\s(.*)|\s*)$/)
    if (m) {
      current = { key: m[1], start: i, end: i + 1, inline: m[2] ?? '' }
      blocks.push(current)
    } else if (current) {
      current.end = i + 1
    } else if (line.trim() !== '') {
      throw new Error('Unexpected frontmatter line: ' + line)
    }
  }
  for (const b of blocks) {
    b.rawLines = fmLines.slice(b.start, b.end)
  }
  const fm = { videos: undefined, videoScript: undefined, simulationUrl: undefined }
  for (const b of blocks) {
    const { body } = stripBlockEmptyTail(b.rawLines)
    const rest = body.slice(1)
    if (b.key === 'title' || b.key === 'unit' || b.key === 'simulationUrl') {
      b.value = parseQuoted(b.inline.trim())
    } else if (b.key === 'lesson') {
      b.value = Number(b.inline.trim())
    } else if (b.key === 'prerequisites' || b.key === 'tags') {
      b.value = parseStringList([b.inline.trim(), ...rest.map((l) => l.trim())].join(' '))
    } else if (b.key === 'videoScript') {
      b.value = String(b.inline).trim().toLowerCase() === 'true'
    } else if (b.key === 'videos') {
      b.value = b.inline.trim().startsWith('[') ? [] : parseVideoValueBlock(rest)
    } else {
      b.value = parseQuoted(b.inline.trim())
    }
    fm[b.key] = b.value
  }
  return { blocks, fm }
}

function parseLessonRaw(raw) {
  const text = stripBom(raw)
  const eol = detectEol(text)
  const lines = splitLines(text)
  if (lines[0] !== '---') {
    const first = lines[0] || ''
    const artifact = /^(sure|here|certainly|okay|of course|below|as an ai|this is|تم|اتفضل|دي|أهو)/i.test(first.trim())
    throw new Error(artifact ? 'Chat-paste artifact found at line 1; file must start with "---"' : 'First line must be exactly "---"')
  }
  let close = -1
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].trim() === '---') { close = i; break }
  }
  if (close === -1) throw new Error('Missing closing frontmatter fence "---"')
  const fmLines = lines.slice(1, close)
  const parsedFm = parseFrontmatter(fmLines)
  return {
    raw: text,
    eol,
    lines,
    close,
    fmLines,
    blocks: parsedFm.blocks,
    frontmatter: parsedFm.fm,
    body: lines.slice(close + 1).join(eol),
  }
}

const jsonQuote = (s) => JSON.stringify(String(s ?? ''))
const inlineArray = (arr) => '[' + (Array.isArray(arr) ? arr : []).map(jsonQuote).join(', ') + ']'

function serializeBlock(key, value) {
  if (key === 'title' || key === 'unit' || key === 'simulationUrl') return [key + ': ' + jsonQuote(value)]
  if (key === 'lesson') return ['lesson: ' + Number(value)]
  if (key === 'prerequisites' || key === 'tags') return [key + ': ' + inlineArray(value)]
  if (key === 'videoScript') return ['videoScript: ' + (value ? 'true' : 'false')]
  if (key === 'videos') {
    const lines = ['videos:']
    for (const v of value || []) {
      lines.push('  - part: ' + jsonQuote(v.part ?? ''))
      lines.push('    youtubeId: ' + jsonQuote(v.youtubeId ?? ''))
      if (v.title !== undefined && v.title !== null && String(v.title).trim() !== '') lines.push('    title: ' + jsonQuote(v.title))
      if (v.minutes !== undefined && v.minutes !== null && v.minutes !== '' && Number.isFinite(Number(v.minutes))) lines.push('    minutes: ' + Number(v.minutes))
    }
    return lines
  }
  return [key + ': ' + jsonQuote(value)]
}

function normList(v) {
  if (Array.isArray(v)) return v.map((x) => String(x).trim()).filter(Boolean)
  if (typeof v === 'string') return v.split(/\r?\n/).map((x) => x.trim()).filter(Boolean)
  return []
}

function normVideos(v) {
  if (!Array.isArray(v)) return []
  return v.map((row) => {
    const out = {
      part: String(row.part ?? '').trim(),
      youtubeId: String(row.youtubeId ?? '').trim(),
    }
    if (row.title !== undefined && row.title !== null && String(row.title).trim() !== '') out.title = String(row.title).trim()
    if (row.minutes !== undefined && row.minutes !== null && String(row.minutes).trim() !== '') out.minutes = Number(row.minutes)
    return out
  })
}

function sameValue(key, a, b) {
  if (key === 'videos') return JSON.stringify(normVideos(a)) === JSON.stringify(normVideos(b))
  if (key === 'prerequisites' || key === 'tags') return JSON.stringify(normList(a)) === JSON.stringify(normList(b))
  if (key === 'lesson') return Number(a) === Number(b)
  return a === b
}

function buildLessonFromStructured(oldRaw, incoming) {
  const parsed = parseLessonRaw(oldRaw)
  const old = parsed.frontmatter
  const desired = {
    title: String(incoming.title ?? '').trim(),
    unit: String(incoming.unit ?? '').trim(),
    lesson: Number(incoming.lesson),
    prerequisites: normList(incoming.prerequisites),
    tags: normList(incoming.tags),
  }
  const has = (k) => Object.prototype.hasOwnProperty.call(incoming, k)
  if (has('simulationUrl')) {
    const u = String(incoming.simulationUrl ?? '').trim()
    if (u) desired.simulationUrl = u
  } else if (old.simulationUrl) desired.simulationUrl = old.simulationUrl
  if (has('videoScript') && incoming.videoScript !== undefined && incoming.videoScript !== null && incoming.videoScript !== '') {
    desired.videoScript = incoming.videoScript === true || incoming.videoScript === 'true'
  } else if (old.videoScript !== undefined) desired.videoScript = old.videoScript
  if (has('videos')) {
    const vids = normVideos(incoming.videos)
    if (vids.length) desired.videos = vids
  } else if (old.videos && old.videos.length) desired.videos = old.videos

  const oldKeys = parsed.blocks.map((b) => b.key)
  const orderedKeys = oldKeys.filter((k) => Object.prototype.hasOwnProperty.call(desired, k))
  for (const k of KEY_ORDER) {
    if (Object.prototype.hasOwnProperty.call(desired, k) && !orderedKeys.includes(k)) orderedKeys.push(k)
  }
  const outFm = []
  let lastEmittedBlock = -1
  parsed.blocks.forEach((b, idx) => {
    if (!orderedKeys.includes(b.key)) return
    const { tail } = stripBlockEmptyTail(b.rawLines)
    const unchanged = oldKeys.includes(b.key) && sameValue(b.key, old[b.key], desired[b.key])
    const serialized = unchanged ? stripBlockEmptyTail(b.rawLines).body : serializeBlock(b.key, desired[b.key])
    outFm.push(...serialized, ...tail)
    if (orderedKeys.indexOf(b.key) > lastEmittedBlock) lastEmittedBlock = orderedKeys.indexOf(b.key)
  })
  // Append keys that did not exist in the original frontmatter, in canonical order.
  const originalKeySet = new Set(oldKeys)
  for (const k of KEY_ORDER) {
    if (!Object.prototype.hasOwnProperty.call(desired, k) || originalKeySet.has(k)) continue
    outFm.push(...serializeBlock(k, desired[k]))
  }
  const rawBody = typeof incoming.body === 'string' ? incoming.body : parsed.body
  const bodyLf = rawBody.replace(/\r\n?/g, '\n')
  const newBody = parsed.eol === '\r\n' ? bodyLf.replace(/\n/g, '\r\n') : bodyLf
  const content = ['---', ...outFm, '---'].join(parsed.eol) + parsed.eol + newBody
  return { content, frontmatter: desired, body: newBody }
}

function countDollarBlocks(body) {
  return (body.match(/\$\$/g) || []).length
}

function lintLessonContent(content, rel) {
  const errors = []
  let parsed
  try {
    parsed = parseLessonRaw(content)
  } catch (e) {
    return { ok: false, errors: [e.message] }
  }
  const fm = parsed.frontmatter
  for (const k of REQUIRED_KEYS) {
    if (fm[k] === undefined || fm[k] === null || fm[k] === '' || (Array.isArray(fm[k]) && k !== 'prerequisites' && k !== 'tags' && fm[k].length === 0)) {
      errors.push('Missing required frontmatter key: ' + k)
    }
  }
  if (typeof fm.title !== 'string' || !fm.title.trim()) errors.push('title must be a non-empty string')
  if (typeof fm.unit !== 'string' || !fm.unit.trim()) errors.push('unit must be a non-empty string')
  if (!Number.isInteger(Number(fm.lesson)) || Number(fm.lesson) < 1) errors.push('lesson must be a positive integer')
  if (!Array.isArray(fm.prerequisites)) errors.push('prerequisites must be a list')
  if (!Array.isArray(fm.tags)) errors.push('tags must be a list')
  if (fm.simulationUrl) {
    try { new URL(fm.simulationUrl) } catch { errors.push('simulationUrl must be a valid URL') }
  }
  if (fm.videos !== undefined) {
    if (!Array.isArray(fm.videos)) errors.push('videos must be a list')
    else {
      fm.videos.forEach((v, i) => {
        const label = 'videos row ' + (i + 1)
        if (!v.part || !String(v.part).trim()) errors.push(label + ': part is required')
        if (!YT_RE.test(String(v.youtubeId ?? ''))) errors.push(label + ': youtubeId must be 11 chars [A-Za-z0-9_-]')
        if (v.minutes !== undefined && !Number.isFinite(Number(v.minutes))) errors.push(label + ': minutes must be a number')
      })
    }
  }
  if (countDollarBlocks(parsed.body) % 2 !== 0) errors.push('Uneven number of "$$" math delimiters in body')
  // lesson number uniqueness per collection
  const lessonMatch = rel.match(/^src\/content\/(lessons-en|lessons)\/(.+\.mdx)$/)
  if (lessonMatch && Number.isInteger(Number(fm.lesson))) {
    const dir = path.join(ROOT, 'src', 'content', lessonMatch[1])
    try {
      for (const f of fs.readdirSync(dir)) {
        if (!f.endsWith('.mdx') || f === path.basename(rel)) continue
        const other = fs.readFileSync(path.join(dir, f), 'utf8')
        const m = other.match(/^lesson:\s*(\d+)\s*$/m)
        if (m && Number(m[1]) === Number(fm.lesson)) {
          errors.push('Duplicate lesson number ' + fm.lesson + ' in ' + lessonMatch[1] + ' (also used by ' + f + ')')
        }
      }
    } catch {}
  }
  return { ok: errors.length === 0, errors, parsed }
}

// ---------- updates.ts / story.ts ----------
function scanArrayBounds(src) {
  const startMatch = /export\s+const\s+updates\s*:\s*Update\[\]\s*=\s*\[/.exec(src)
  if (!startMatch) throw new Error('Could not find updates array in updates.ts')
  const open = startMatch.index + startMatch[0].length - 1
  let depth = 0
  let quote = null
  let esc = false
  for (let i = open; i < src.length; i++) {
    const ch = src[i]
    if (quote) {
      if (esc) esc = false
      else if (ch === '\\') esc = true
      else if (ch === quote) quote = null
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') { quote = ch; continue }
    if (ch === '[') depth++
    else if (ch === ']') {
      depth--
      if (depth === 0) return { open, close: i }
    }
  }
  throw new Error('Unterminated updates array')
}

function parseJsStringToken(raw) {
  const s = raw.trim()
  if ((s.startsWith("'") && s.endsWith("'")) || (s.startsWith('"') && s.endsWith('"'))) return parseQuoted(s)
  return s
}

function splitTopLevelObjects(src) {
  const res = []
  let quote = null, esc = false, depth = 0, start = -1
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (quote) {
      if (esc) esc = false
      else if (ch === '\\') esc = true
      else if (ch === quote) quote = null
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') { quote = ch; continue }
    if (ch === '{') { if (depth === 0) start = i; depth++ }
    else if (ch === '}') { depth--; if (depth === 0 && start >= 0) { res.push(src.slice(start, i + 1)); start = -1 } }
  }
  return res
}

function parseUpdates(src) {
  const { open, close } = scanArrayBounds(src)
  const inner = src.slice(open + 1, close)
  const objs = splitTopLevelObjects(inner)
  const rows = []
  for (const obj of objs) {
    const body = obj.slice(1, -1)
    const row = { type: 'new', date: '', ar: '', en: '' }
    // Extract property values without splitting inside quoted strings.
    let i = 0
    while (i < body.length) {
      while (i < body.length && /[\s,]/.test(body[i])) i++
      const km = /^([A-Za-z_][A-Za-z0-9_]*)\s*:\s*/.exec(body.slice(i))
      if (!km) break
      const key = km[1]
      i += km[0].length
      let valRaw = ''
      const ch = body[i]
      if (ch === "'" || ch === '"' || ch === '`') {
        const q = ch
        let j = i + 1, esc = false
        for (; j < body.length; j++) {
          if (esc) { esc = false; continue }
          if (body[j] === '\\') { esc = true; continue }
          if (body[j] === q) break
        }
        valRaw = body.slice(i, j + 1)
        i = j + 1
      } else {
        let j = i
        while (j < body.length && body[j] !== ',' && body[j] !== '\n') j++
        valRaw = body.slice(i, j).trim()
        i = j
      }
      if (key === 'date' || key === 'type' || key === 'ar' || key === 'en') row[key] = parseJsStringToken(valRaw)
      else if (key === 'lesson') {
        const n = Number(valRaw)
        if (Number.isFinite(n)) row.lesson = n
      }
      while (i < body.length && /[\s,]/.test(body[i])) i++
    }
    rows.push(row)
  }
  return rows
}

function jsSingleQuote(s) {
  return "'" + String(s ?? '').replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r/g, '\\r').replace(/\n/g, '\\n') + "'"
}

function isIsoDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))) return false
  const d = new Date(String(s) + 'T00:00:00Z')
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === String(s)
}

function regenerateUpdates(src, rows) {
  const errors = []
  if (!Array.isArray(rows) || rows.length === 0) errors.push('At least one update row is required')
  rows.forEach((r, idx) => {
    const n = idx + 1
    if (!['new', 'update', 'soon'].includes(r.type)) errors.push('Row ' + n + ': type must be new, update or soon')
    if (!isIsoDate(r.date)) errors.push('Row ' + n + ': date must be ISO YYYY-MM-DD')
    if (!String(r.ar ?? '').trim()) errors.push('Row ' + n + ': Arabic text is required')
    if (!String(r.en ?? '').trim()) errors.push('Row ' + n + ': English text is required')
    if (r.lesson !== undefined && r.lesson !== null && r.lesson !== '' && !Number.isFinite(Number(r.lesson))) errors.push('Row ' + n + ': lesson must be a number')
  })
  if (errors.length) throw new HttpError(400, 'Updates lint failed', { errors })
  const { open, close } = scanArrayBounds(src)
  const eol = detectEol(src)
  const entries = rows.map((r) => {
    const lines = [
      '  {',
      '    date: ' + jsSingleQuote(r.date) + ',',
      '    type: ' + jsSingleQuote(r.type) + ',',
      '    ar: ' + jsSingleQuote(String(r.ar).trim()) + ',',
      '    en: ' + jsSingleQuote(String(r.en).trim()) + ',',
    ]
    if (r.lesson !== undefined && r.lesson !== null && r.lesson !== '') lines.push('    lesson: ' + Number(r.lesson) + ',')
    lines.push('  }')
    return lines.join(eol)
  }).join(',' + eol)
  const replacement = '[' + eol + entries + eol + ']'
  return src.slice(0, open) + replacement + src.slice(close + 1)
}

function parseStory(src) {
  const pages = []
  for (const line of splitLines(src)) {
    const nm = /\bn:\s*(\d+),/.exec(line)
    if (!nm || !/captionAr\s*:/.test(line)) continue
    const ca = /captionAr:\s*('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")/.exec(line)
    const ce = /captionEn:\s*('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")/.exec(line)
    pages.push({
      n: Number(nm[1]),
      captionAr: ca ? parseJsStringToken(ca[1]) : '',
      captionEn: ce ? parseJsStringToken(ce[1]) : '',
    })
  }
  return pages.sort((a, b) => a.n - b.n)
}

function regenerateStory(src, captions) {
  if (!Array.isArray(captions) || captions.length === 0) throw new HttpError(400, 'Missing story captions')
  const map = new Map()
  for (const c of captions) {
    const n = Number(c.n)
    if (!Number.isInteger(n) || n < 1 || n > 12) throw new HttpError(400, 'Story page numbers must be 1..12')
    if (map.has(n)) throw new HttpError(400, 'Duplicate story page ' + n)
    map.set(n, { captionAr: String(c.captionAr ?? ''), captionEn: String(c.captionEn ?? '') })
  }
  const eol = detectEol(src)
  const lines = splitLines(src)
  let changed = 0
  const out = lines.map((line) => {
    const nm = /\bn:\s*(\d+),/.exec(line)
    if (!nm) return line
    const n = Number(nm[1])
    if (!map.has(n)) return line
    const cap = map.get(n)
    let next = line.replace(/captionAr:\s*(?:'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")/, 'captionAr: ' + jsSingleQuote(cap.captionAr))
    next = next.replace(/captionEn:\s*(?:'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")/, 'captionEn: ' + jsSingleQuote(cap.captionEn))
    if (next !== line) changed++
    return next
  })
  if (map.size !== 12) throw new HttpError(400, 'Story captions must include all 12 pages')
  return { content: out.join(eol), changed }
}

// ---------- Git / backups ----------
function runGit(args) {
  return spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', windowsHide: true })
}

function gitStatus() {
  const porcelainR = runGit(['status', '--porcelain'])
  const diffR = runGit(['diff', '--stat'])
  const porcelain = (porcelainR.stdout || '').trimEnd()
  const diffStat = (diffR.stdout || '').trimEnd()
  return { ok: true, porcelain, diffStat, status: porcelain, diff: diffStat }
}

function listBackups() {
  if (!fs.existsSync(BACKUP_DIR)) return []
  const walk = (dir, base) => {
    let out = []
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name)
      const rel = toPosix(path.relative(base, full))
      if (ent.isDirectory()) out = out.concat(walk(full, base))
      else if (ent.isFile()) {
        const st = fs.statSync(full)
        out.push({ path: rel, size: st.size, mtime: st.mtime.toISOString() })
      }
    }
    return out
  }
  const groups = []
  for (const ent of fs.readdirSync(BACKUP_DIR, { withFileTypes: true })) {
    if (!ent.isDirectory()) continue
    const dir = path.join(BACKUP_DIR, ent.name)
    groups.push({ timestamp: ent.name, files: walk(dir, dir) })
  }
  groups.sort((a, b) => (a.timestamp < b.timestamp ? 1 : a.timestamp > b.timestamp ? -1 : 0))
  return groups
}

function restoreBackup(body) {
  let timestamp = body.timestamp || body.dir
  let relRaw = body.path || body.relpath || body.rel || body.file
  if (body.backupPath) {
    const bp = String(body.backupPath).replace(/\\/g, '/')
    const m = bp.match(/^\.studio-backup\/([^/]+)\/(.+)$/)
    if (!m) throw new HttpError(400, 'Invalid backupPath')
    timestamp = m[1]
    relRaw = m[2]
  }
  if (!timestamp || !relRaw) throw new HttpError(400, 'timestamp and path are required')
  if (String(timestamp).includes('..') || String(timestamp).includes('/') || String(timestamp).includes('\\')) throw new HttpError(400, 'Invalid timestamp')
  const { rel } = resolveAllowed(relRaw)
  const src = path.resolve(BACKUP_DIR, String(timestamp), ...rel.split('/'))
  const inside = toPosix(path.relative(BACKUP_DIR, src))
  if (inside.startsWith('..') || path.isAbsolute(inside) || !fs.existsSync(src)) throw new HttpError(404, 'Backup file not found')
  const bytes = fs.readFileSync(src)
  const meta = writeWithBackup(rel, bytes)
  return { ok: true, restored: rel, bytes: bytes.length, backup: meta }
}

// ---------- HTTP ----------
function sendJson(res, status, obj) {
  const data = JSON.stringify(obj)
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
  res.end(data)
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (c) => {
      size += c.length
      if (size > 20 * 1024 * 1024) { reject(new HttpError(413, 'Request body too large')); req.destroy(); return }
      chunks.push(c)
    })
    req.on('end', () => {
      if (!chunks.length) return resolve({})
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))) }
      catch { reject(new HttpError(400, 'Invalid JSON body')) }
    })
    req.on('error', reject)
  })
}

function buildTree() {
  const lessons = { ar: [], en: [] }
  for (const [prefix, lang] of Object.entries(LESSON_DIRS)) {
    const dir = path.join(ROOT, ...prefix.split('/'))
    if (!fs.existsSync(dir)) continue
    const items = []
    for (const f of fs.readdirSync(dir)) {
      if (!f.endsWith('.mdx')) continue
      const rel = prefix + f
      try {
        const parsed = parseLessonRaw(fs.readFileSync(path.join(dir, f), 'utf8'))
        const fm = parsed.frontmatter
        items.push({
          kind: 'lesson',
          lang,
          slug: f.slice(0, -4),
          file: rel,
          path: rel,
          lesson: Number(fm.lesson),
          title: fm.title || '',
          unit: fm.unit || '',
        })
      } catch (e) {
        items.push({ kind: 'lesson', lang, slug: f.slice(0, -4), file: rel, path: rel, lesson: 9999, title: f, unit: '', error: e.message })
      }
    }
    items.sort((a, b) => (a.lesson - b.lesson) || a.slug.localeCompare(b.slug))
    lessons[lang] = items
  }
  let updates = []
  try { updates = parseUpdates(fs.readFileSync(path.join(ROOT, 'src/data/updates.ts'), 'utf8')) } catch {}
  let story = []
  try { story = parseStory(fs.readFileSync(path.join(ROOT, 'src/data/story.ts'), 'utf8')) } catch {}
  return { ok: true, lessons, updates, story }
}

async function handleApi(req, res, url) {
  const p = url.pathname
  if (req.method === 'GET' && p === '/api/tree') return sendJson(res, 200, buildTree())
  if (req.method === 'GET' && p === '/api/status') return sendJson(res, 200, gitStatus())
  if (req.method === 'GET' && p === '/api/backups') return sendJson(res, 200, { ok: true, backups: listBackups() })
  if (req.method === 'GET' && p === '/api/file') {
    const { rel, abs } = resolveAllowed(url.searchParams.get('path') || '')
    const raw = fs.readFileSync(abs, 'utf8')
    const lessonMatch = rel.match(/^src\/content\/(lessons-en|lessons)\/(.+\.mdx)$/)
    if (lessonMatch) {
      const parsed = parseLessonRaw(raw)
      const lang = lessonMatch[1] === 'lessons-en' ? 'en' : 'ar'
      return sendJson(res, 200, {
        ok: true,
        kind: 'lesson',
        path: rel,
        lang,
        slug: path.basename(rel, '.mdx'),
        frontmatter: parsed.frontmatter,
        body: parsed.body,
      })
    }
    if (rel === 'src/data/updates.ts') {
      return sendJson(res, 200, { ok: true, kind: 'updates', path: rel, updates: parseUpdates(raw) })
    }
    if (rel === 'src/data/story.ts') {
      return sendJson(res, 200, { ok: true, kind: 'story', path: rel, captions: parseStory(raw) })
    }
    return sendJson(res, 200, { ok: true, kind: 'raw', path: rel, content: raw })
  }
  if (req.method === 'POST' && p === '/api/save') {
    const body = await readJsonBody(req)
    const { rel, abs } = resolveAllowed(body.path)
    const oldRaw = fs.readFileSync(abs, 'utf8')
    if (rel === 'src/data/updates.ts') {
      const rows = body.updates || (body.content ? null : null)
      if (Array.isArray(rows)) {
        const next = regenerateUpdates(oldRaw, rows)
        if (next === oldRaw) return sendJson(res, 200, { ok: true, unchanged: true, path: rel, backup: null })
        const backup = writeWithBackup(rel, next)
        return sendJson(res, 200, { ok: true, path: rel, backup, unchanged: false })
      }
      if (typeof body.content === 'string') {
        // validate by parsing rows out of the raw content
        const next = body.content
        const { open, close } = scanArrayBounds(next)
        const rowsCheck = parseUpdates(next)
        const regenerated = regenerateUpdates(next, rowsCheck)
        void open; void close
        return sendJson(res, 200, { ok: true, path: rel, backup: writeWithBackup(rel, regenerated), unchanged: regenerated === oldRaw })
      }
      throw new HttpError(400, 'Missing updates rows')
    }
    if (rel === 'src/data/story.ts') {
      const captions = body.captions || body.story
      if (!Array.isArray(captions)) throw new HttpError(400, 'Missing story captions')
      const result = regenerateStory(oldRaw, captions)
      if (result.content === oldRaw) return sendJson(res, 200, { ok: true, unchanged: true, path: rel, backup: null })
      const backup = writeWithBackup(rel, result.content)
      return sendJson(res, 200, { ok: true, path: rel, backup, unchanged: false })
    }
    if (rel.endsWith('.mdx') || rel.startsWith('src/content/')) {
      let nextContent
      if (body.frontmatter || body.body !== undefined) {
        const nested = body.frontmatter && typeof body.frontmatter === 'object' ? body.frontmatter : {}
        const incoming = Object.assign({}, nested, body)
        const built = buildLessonFromStructured(oldRaw, incoming)
        nextContent = built.content
      } else if (typeof body.content === 'string') {
        nextContent = body.content
      } else {
        throw new HttpError(400, 'Missing frontmatter/body or content')
      }
      const lint = lintLessonContent(nextContent, rel)
      if (!lint.ok) throw new HttpError(400, 'Lesson lint failed', { errors: lint.errors })
      if (nextContent === oldRaw) return sendJson(res, 200, { ok: true, unchanged: true, path: rel, backup: null })
      const backup = writeWithBackup(rel, nextContent)
      return sendJson(res, 200, { ok: true, path: rel, backup, unchanged: false })
    }
    throw new HttpError(403, 'Writes are only allowed inside src/content/**, src/data/updates.ts and src/data/story.ts')
  }
  if (req.method === 'POST' && p === '/api/restore') {
    const body = await readJsonBody(req)
    return sendJson(res, 200, restoreBackup(body))
  }
  if (req.method === 'POST' && p === '/api/commit') {
    const body = await readJsonBody(req)
    const message = String(body.message ?? '').trim()
    if (!message) throw new HttpError(400, 'Commit message is required')
    ensureBackupIgnored()
    const add = runGit(['add', '-A'])
    if (add.status !== 0) {
      return sendJson(res, 400, { ok: false, error: 'git add failed', output: (add.stderr || '') + (add.stdout || '') })
    }
    const commit = runGit(['commit', '-m', message])
    const output = (commit.stdout || '') + (commit.stderr || '')
    if (commit.status !== 0) return sendJson(res, 400, { ok: false, error: 'git commit failed (maybe nothing to commit?)', output })
    return sendJson(res, 200, { ok: true, output })
  }
  if (req.method === 'POST' && p === '/api/push') {
    const push = runGit(['push'])
    const output = (push.stdout || '') + (push.stderr || '')
    if (push.status !== 0) return sendJson(res, 400, { ok: false, error: 'git push failed', output })
    return sendJson(res, 200, { ok: true, output })
  }
  if (req.method === 'POST' && p === '/api/commit-push') {
    const body = await readJsonBody(req)
    const message = String(body.message ?? '').trim()
    if (!message) throw new HttpError(400, 'Commit message is required')
    ensureBackupIgnored()
    const add = runGit(['add', '-A'])
    if (add.status !== 0) {
      return sendJson(res, 400, { ok: false, error: 'git add failed', output: (add.stderr || '') + (add.stdout || '') })
    }
    const commit = runGit(['commit', '-m', message])
    const commitOutput = (commit.stdout || '') + (commit.stderr || '')
    if (commit.status !== 0) return sendJson(res, 400, { ok: false, error: 'git commit failed (maybe nothing to commit?)', output: commitOutput })
    const push = runGit(['push'])
    const pushOutput = (push.stdout || '') + (push.stderr || '')
    const output = commitOutput + pushOutput
    if (push.status !== 0) return sendJson(res, 400, { ok: false, error: 'Committed locally, but git push failed', output })
    return sendJson(res, 200, { ok: true, output })
  }
  throw new HttpError(404, 'Unknown API route')
}

const HTML = String.raw`<!doctype html>
<html lang="en" dir="ltr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Content Studio — Physics 3rd Secondary</title>
<style>
  :root {
    --bg: #0b1220;
    --surface: #101a2c;
    --surface-2: #16243b;
    --border: #22324a;
    --text: #e6edf7;
    --muted: #93a4bd;
    --primary: #3b82f6;
    --accent: #f59e0b;
    --success: #4ade80;
    --danger: #f87171;
    color-scheme: dark;
  }
  * { box-sizing: border-box; scrollbar-width: thin; scrollbar-color: #2a3b57 var(--bg); }
  *::-webkit-scrollbar { width: 8px; height: 8px; }
  *::-webkit-scrollbar-track { background: var(--bg); }
  *::-webkit-scrollbar-thumb { background: #2a3b57; border-radius: 8px; }
  *::-webkit-scrollbar-thumb:hover { background: var(--primary); }
  *:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; box-shadow: 0 0 0 4px rgba(59, 130, 246, .22); }
  html, body { height: 100%; }
  body { margin: 0; background: var(--bg); color: var(--text); font: 14px/1.5 "Segoe UI", system-ui, -apple-system, sans-serif; }
  button, input, select, textarea { font: inherit; color: inherit; }
  button { cursor: pointer; }
  a { color: var(--primary); }
  .toolbar {
    position: sticky; top: 0; z-index: 50; display: flex; align-items: center; gap: 12px;
    min-height: 58px; padding: 10px 18px; background: rgba(11, 18, 32, .94);
    border-bottom: 1px solid var(--border); backdrop-filter: blur(8px);
  }
  .brand { display: flex; align-items: center; gap: 10px; font-weight: 800; letter-spacing: .2px; white-space: nowrap; }
  .brand-dot { width: 10px; height: 10px; border-radius: 50%; background: var(--primary); box-shadow: 0 0 0 4px rgba(59, 130, 246, .2); }
  .brand small { color: var(--muted); font-weight: 500; }
  .toolbar-path { flex: 1; min-width: 0; color: var(--muted); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; direction: ltr; }
  .toolbar-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }
  .save-state { font-size: 12px; color: var(--muted); white-space: nowrap; }
  .save-state.dirty { color: var(--accent); }
  .btn {
    display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 34px;
    padding: 6px 12px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface);
    color: var(--text); text-decoration: none; font-weight: 600; transition: background .15s, border-color .15s, transform .1s;
  }
  .btn:hover { background: var(--surface-2); border-color: #355078; }
  .btn:active { transform: translateY(1px); }
  .btn.primary { background: var(--primary); border-color: var(--primary); color: #fff; }
  .btn.primary:hover { background: #2563eb; }
  .btn.accent { border-color: rgba(245, 158, 11, .5); color: var(--accent); }
  .btn.success { border-color: rgba(74, 222, 128, .45); color: var(--success); }
  .btn.danger { border-color: rgba(248, 113, 113, .5); color: var(--danger); }
  .btn.small { min-height: 28px; padding: 3px 9px; font-size: 12px; }
  .btn[disabled] { opacity: .45; cursor: not-allowed; }
  .icon-btn { width: 28px; height: 28px; display: inline-flex; align-items: center; justify-content: center; border: 1px solid var(--border); border-radius: 6px; background: var(--surface); color: var(--muted); padding: 0; }
  .icon-btn:hover { color: var(--text); border-color: #355078; background: var(--surface-2); }
  .app { display: grid; grid-template-columns: 320px minmax(0, 1fr); min-height: calc(100vh - 58px); }
  .sidebar { border-right: 1px solid var(--border); background: var(--surface); height: calc(100vh - 58px); overflow-y: auto; position: sticky; top: 58px; padding: 14px; display: flex; flex-direction: column; gap: 14px; }
  .search-input { width: 100%; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--border); background: var(--bg); color: var(--text); }
  .search-input::placeholder { color: #6f819c; }
  .nav-section-title { display: flex; align-items: center; justify-content: space-between; margin: 0 0 6px; font-size: 11px; font-weight: 800; letter-spacing: .8px; text-transform: uppercase; color: var(--muted); }
  .nav-count { background: var(--surface-2); border: 1px solid var(--border); border-radius: 999px; padding: 0 7px; font-size: 10px; color: var(--muted); }
  .nav-list { display: flex; flex-direction: column; gap: 4px; margin-bottom: 14px; }
  .nav-item { width: 100%; text-align: left; display: flex; align-items: flex-start; gap: 8px; padding: 7px 8px; border: 1px solid transparent; border-radius: 8px; background: transparent; color: var(--text); }
  .nav-item:hover { background: var(--surface-2); border-color: var(--border); }
  .nav-item.active { background: rgba(59, 130, 246, .14); border-color: rgba(59, 130, 246, .55); }
  .nav-item .num { flex: none; min-width: 24px; height: 22px; display: inline-flex; align-items: center; justify-content: center; border-radius: 6px; background: var(--surface-2); color: var(--accent); font-size: 11px; font-weight: 800; }
  .nav-item .nav-text { min-width: 0; display: flex; flex-direction: column; }
  .nav-item .nav-title { font-size: 12.5px; line-height: 1.35; overflow-wrap: anywhere; }
  .nav-item .nav-slug { font-size: 10.5px; color: var(--muted); direction: ltr; text-align: left; overflow-wrap: anywhere; }
  .git-panel { margin-top: auto; border-top: 1px solid var(--border); padding-top: 14px; display: flex; flex-direction: column; gap: 8px; }
  .git-panel h3 { margin: 0; font-size: 12px; letter-spacing: .7px; text-transform: uppercase; color: var(--accent); }
  .git-status { margin: 0; padding: 8px; border: 1px solid var(--border); border-radius: 8px; background: var(--bg); color: var(--muted); font: 11px/1.45 Consolas, ui-monospace, monospace; white-space: pre-wrap; overflow-wrap: anywhere; max-height: 150px; overflow: auto; direction: ltr; text-align: left; }
  .git-row { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
  .git-row input { flex: 1; min-width: 0; padding: 6px 8px; border-radius: 8px; border: 1px solid var(--border); background: var(--bg); }
  .backup-list { display: flex; flex-direction: column; gap: 8px; max-height: 240px; overflow-y: auto; }
  .backup-group { border: 1px solid var(--border); border-radius: 8px; padding: 6px 8px; background: var(--bg); }
  .backup-time { font: 10.5px/1.4 Consolas, monospace; color: var(--accent); direction: ltr; word-break: break-all; }
  .backup-file { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 3px 0; border-top: 1px dashed var(--border); margin-top: 4px; }
  .backup-file span { font-size: 10.5px; color: var(--muted); direction: ltr; text-align: left; overflow-wrap: anywhere; }
  .main { min-width: 0; padding: 22px clamp(16px, 3vw, 34px) 60px; }
  .welcome { max-width: 720px; margin: 60px auto; border: 1px solid var(--border); border-radius: 16px; background: var(--surface); padding: 28px; }
  .welcome h1 { margin: 0 0 8px; font-size: 24px; }
  .welcome p { margin: 8px 0; color: var(--muted); }
  .editor { max-width: 1120px; margin: 0 auto; }
  .editor-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; flex-wrap: wrap; margin-bottom: 16px; }
  .editor-head h1 { margin: 0 0 4px; font-size: 22px; line-height: 1.3; overflow-wrap: anywhere; }
  .editor-sub { color: var(--muted); font-size: 12px; direction: ltr; text-align: left; overflow-wrap: anywhere; }
  .preview-hint { font-size: 12px; color: var(--muted); margin-top: 4px; }
  .card { border: 1px solid var(--border); border-radius: 12px; background: var(--surface); padding: 16px; margin-bottom: 16px; }
  .card h2 { margin: 0 0 12px; font-size: 15px; color: var(--accent); }
  .error-box { max-width: 1120px; margin: 0 auto 16px; border: 1px solid rgba(248, 113, 113, .6); background: rgba(248, 113, 113, .1); color: #fecaca; border-radius: 10px; padding: 12px 14px; font-size: 13px; }
  .error-box strong { display: block; margin-bottom: 4px; color: var(--danger); }
  .error-box ul { margin: 4px 0 0; padding-left: 20px; }
  .form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 16px; }
  .field { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
  .field.full { grid-column: 1 / -1; }
  .field label { font-size: 11.5px; font-weight: 700; color: var(--muted); letter-spacing: .4px; text-transform: uppercase; }
  .field input, .field select, .field textarea, .table-input {
    width: 100%; min-width: 0; padding: 8px 10px; border: 1px solid var(--border); border-radius: 8px; background: var(--bg); color: var(--text);
  }
  .field input:focus, .field select:focus, .field textarea:focus, .table-input:focus { border-color: var(--primary); }
  .list-rows { display: flex; flex-direction: column; gap: 6px; margin-bottom: 6px; }
  .list-row { display: flex; gap: 6px; align-items: center; }
  .list-row input { flex: 1; }
  .videos-table, .updates-table, .story-table { width: 100%; border-collapse: collapse; }
  .videos-table th, .updates-table th, .story-table th { text-align: left; font-size: 11px; color: var(--muted); text-transform: uppercase; letter-spacing: .5px; padding: 4px 6px; border-bottom: 1px solid var(--border); }
  .videos-table td, .updates-table td, .story-table td { padding: 5px 4px; vertical-align: middle; border-bottom: 1px solid rgba(34, 50, 74, .55); }
  .videos-table td.actions, .updates-table td.actions { white-space: nowrap; }
  .videos-table td.actions .icon-btn, .updates-table td.actions .icon-btn { margin-right: 3px; }
  .table-wrap { overflow-x: auto; max-width: 100%; }
  .snippet-bar { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px; }
  .snippet-bar .btn { font-size: 11.5px; }
  #body-editor { width: 100%; min-height: 460px; resize: vertical; padding: 12px; border: 1px solid var(--border); border-radius: 10px; background: var(--bg); color: var(--text); font: 12.5px/1.6 Consolas, "Cascadia Mono", ui-monospace, monospace; tab-size: 2; white-space: pre; overflow: auto; }
  .story-table td:first-child { width: 64px; color: var(--accent); font-weight: 800; text-align: center; direction: ltr; }
  .updates-table td.type-cell { width: 110px; }
  .updates-table td.date-cell { width: 140px; }
  .story-table td { vertical-align: top; }
  .muted { color: var(--muted); }
  .toasts { position: fixed; right: 18px; bottom: 18px; z-index: 100; display: flex; flex-direction: column; gap: 8px; max-width: min(420px, calc(100vw - 36px)); }
  .toast { border: 1px solid var(--border); border-left: 4px solid var(--primary); background: var(--surface); color: var(--text); border-radius: 8px; padding: 10px 14px; box-shadow: 0 10px 28px rgba(0, 0, 0, .45); animation: toast-in .18s ease-out; overflow-wrap: anywhere; }
  .toast.success { border-left-color: var(--success); }
  .toast.error { border-left-color: var(--danger); color: #fecaca; }
  .toast.warn { border-left-color: var(--accent); }
  @keyframes toast-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
  @media (max-width: 920px) {
    .app { grid-template-columns: 1fr; }
    .sidebar { position: static; height: auto; max-height: 46vh; border-right: none; border-bottom: 1px solid var(--border); }
    .form-grid { grid-template-columns: 1fr; }
    .toolbar { flex-wrap: wrap; }
  }

  /* ---- UI polish ---- */
  ::selection { background: rgba(59, 130, 246, .45); color: #fff; }
  [hidden] { display: none !important; }
  body {
    background:
      radial-gradient(900px 520px at 105% -10%, rgba(59, 130, 246, .12), transparent 62%),
      radial-gradient(720px 440px at -10% 110%, rgba(245, 158, 11, .07), transparent 62%),
      var(--bg);
    background-attachment: fixed;
  }
  .toolbar {
    min-height: 64px; padding: 12px 20px;
    background: rgba(11, 18, 32, .82);
    box-shadow: 0 6px 24px rgba(0, 0, 0, .22);
    backdrop-filter: blur(14px) saturate(1.2);
  }
  .brand { gap: 11px; font-size: 15px; }
  .brand-dot {
    width: 26px; height: 26px; border-radius: 8px;
    background: linear-gradient(135deg, var(--primary), #6366f1 60%, var(--accent));
    box-shadow: 0 0 0 4px rgba(59, 130, 246, .16), 0 6px 16px rgba(59, 130, 246, .35);
    position: relative;
  }
  .brand-dot::after { content: ''; position: absolute; inset: 8px; border-radius: 50%; background: #fff; opacity: .92; }
  .brand small { font-size: 11px; border: 1px solid var(--border); border-radius: 999px; padding: 1px 8px; background: var(--surface); color: var(--muted); }
  .toolbar-path {
    font-family: Consolas, ui-monospace, monospace; font-size: 11.5px;
    background: rgba(16, 26, 44, .75); border: 1px solid var(--border);
    border-radius: 10px; padding: 7px 12px;
  }
  .save-state {
    display: inline-flex; align-items: center; gap: 6px;
    border: 1px solid var(--border); border-radius: 999px;
    padding: 4px 10px; background: var(--surface); font-size: 11.5px;
  }
  .save-state::before { content: ''; width: 7px; height: 7px; border-radius: 50%; background: var(--success); box-shadow: 0 0 8px rgba(74, 222, 128, .7); }
  .save-state.dirty { color: var(--accent); border-color: rgba(245, 158, 11, .45); }
  .save-state.dirty::before { background: var(--accent); box-shadow: 0 0 8px rgba(245, 158, 11, .7); }
  .btn {
    border-radius: 10px; transition: background .16s, border-color .16s, transform .12s, box-shadow .16s, filter .16s;
  }
  .btn:hover { transform: translateY(-1px); box-shadow: 0 6px 16px rgba(0, 0, 0, .25); }
  .btn:active { transform: translateY(0); box-shadow: none; }
  .btn.primary {
    background: linear-gradient(180deg, #4f8ff7, #2563eb);
    border-color: #3b82f6; color: #fff; box-shadow: 0 4px 14px rgba(37, 99, 235, .32);
  }
  .btn.primary:hover { filter: brightness(1.07); background: linear-gradient(180deg, #4f8ff7, #2563eb); }
  .btn.success { border-color: rgba(74, 222, 128, .42); color: var(--success); background: rgba(74, 222, 128, .08); }
  .btn.success:hover { background: rgba(74, 222, 128, .14); }
  .btn.accent { border-color: rgba(245, 158, 11, .45); color: var(--accent); background: rgba(245, 158, 11, .07); }
  .btn.accent:hover { background: rgba(245, 158, 11, .13); }
  .btn.busy::after, .btn.is-busy::after {
    content: ''; width: 12px; height: 12px; border-radius: 50%;
    border: 2px solid currentColor; border-right-color: transparent;
    animation: studio-spin .7s linear infinite;
  }
  @keyframes studio-spin { to { transform: rotate(360deg); } }
  .btn.small { min-height: 30px; padding: 4px 11px; font-size: 12px; }
  .icon-btn { width: 30px; height: 30px; border-radius: 8px; transition: all .15s; }
  .app { grid-template-columns: 336px minmax(0, 1fr); min-height: calc(100vh - 64px); }
  .sidebar {
    top: 64px; height: calc(100vh - 64px); padding: 16px 14px;
    background: linear-gradient(180deg, rgba(16, 26, 44, .96), rgba(11, 18, 32, .96));
    scrollbar-color: #2a3b57 transparent;
  }
  .search-wrap { position: relative; }
  .search-icon {
    position: absolute; left: 11px; top: 50%; transform: translateY(-50%);
    color: var(--muted); font-size: 15px; pointer-events: none;
  }
  .search-input {
    padding: 10px 12px 10px 34px; border-radius: 11px;
    background: rgba(11, 18, 32, .85); transition: border-color .15s, box-shadow .15s;
  }
  .search-input:focus { border-color: var(--primary); box-shadow: 0 0 0 3px rgba(59, 130, 246, .18); outline: none; }
  .nav-section-title {
    margin: 4px 2px 8px; font-size: 10.5px; letter-spacing: .9px;
  }
  .nav-count { background: rgba(59, 130, 246, .12); border-color: rgba(59, 130, 246, .3); color: #9cc2ff; }
  .nav-list { gap: 5px; margin-bottom: 16px; }
  .nav-item {
    padding: 8px 10px; border-radius: 11px; transition: background .15s, border-color .15s, transform .12s;
  }
  .nav-item:hover { transform: translateX(2px); border-color: rgba(59, 130, 246, .25); }
  .nav-item.active {
    background: linear-gradient(135deg, rgba(59, 130, 246, .22), rgba(99, 102, 241, .1));
    border-color: rgba(59, 130, 246, .65);
    box-shadow: 0 4px 16px rgba(37, 99, 235, .18), inset 3px 0 0 var(--primary);
  }
  .nav-item .num {
    min-width: 26px; height: 24px; border-radius: 7px;
    background: linear-gradient(180deg, #1d3150, #14233b);
    border: 1px solid rgba(255, 255, 255, .06); color: var(--accent);
  }
  .nav-item.active .num { background: linear-gradient(180deg, var(--primary), #2563eb); color: #fff; border-color: transparent; }
  .nav-item .nav-title { font-size: 12.5px; font-weight: 600; }
  .git-panel {
    margin-top: auto; border: 1px solid var(--border); border-radius: 14px;
    padding: 12px; gap: 9px;
    background: linear-gradient(180deg, rgba(11, 18, 32, .9), rgba(11, 18, 32, .65));
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, .03);
  }
  .git-panel h3 { display: flex; align-items: center; gap: 7px; font-size: 11px; }
  .git-panel h3::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: var(--accent); }
  .git-status {
    max-height: 132px; border-radius: 10px; padding: 9px 10px;
    background: rgba(6, 11, 20, .75); border-color: rgba(34, 50, 74, .8);
    font-size: 10.5px; color: #a9bad3;
  }
  .git-row { gap: 6px; }
  .git-row input {
    padding: 8px 10px; border-radius: 9px; background: rgba(6, 11, 20, .75);
    transition: border-color .15s, box-shadow .15s;
  }
  .git-row input:focus { outline: none; border-color: var(--primary); box-shadow: 0 0 0 3px rgba(59, 130, 246, .16); }
  .git-row .btn { flex: 1 1 auto; }
  #btn-commit-push { flex: 1 1 100%; min-height: 34px; }
  .backup-list { max-height: 200px; scrollbar-color: #2a3b57 transparent; }
  .backup-group { border-radius: 10px; background: rgba(6, 11, 20, .65); }
  .main { padding: 24px clamp(16px, 3vw, 36px) 70px; }
  .card {
    border-radius: 16px; padding: 18px 20px; margin-bottom: 18px;
    background: linear-gradient(180deg, rgba(22, 36, 59, .82), rgba(16, 26, 44, .96));
    box-shadow: 0 10px 30px rgba(0, 0, 0, .18), inset 0 1px 0 rgba(255, 255, 255, .03);
  }
  .card h2 { display: flex; align-items: center; gap: 9px; font-size: 13.5px; letter-spacing: .3px; }
  .card h2::before { content: ''; width: 4px; height: 16px; border-radius: 3px; background: linear-gradient(180deg, var(--accent), #f97316); }
  .editor-head {
    align-items: center; padding: 18px 20px; margin-bottom: 18px;
    border: 1px solid var(--border); border-radius: 16px;
    background: linear-gradient(135deg, rgba(59, 130, 246, .13), rgba(16, 26, 44, .92) 55%);
    box-shadow: 0 10px 30px rgba(0, 0, 0, .16);
  }
  .editor-head h1 { font-size: clamp(19px, 1.7vw, 24px); margin-bottom: 6px; }
  .editor-sub { font-family: Consolas, ui-monospace, monospace; font-size: 11.5px; color: #9cb2d1; }
  .editor-meta { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
  .chip {
    display: inline-flex; align-items: center; gap: 5px; padding: 2px 9px;
    border-radius: 999px; border: 1px solid var(--border); background: rgba(11, 18, 32, .6);
    color: var(--muted); font-size: 10.5px; font-weight: 700; letter-spacing: .3px;
  }
  .chip.accent { color: var(--accent); border-color: rgba(245, 158, 11, .35); }
  .preview-box { text-align: right; }
  .preview-box .btn { min-height: 38px; padding: 8px 14px; }
  .preview-hint {
    margin-top: 6px; font-size: 11px; color: var(--muted);
    background: rgba(11, 18, 32, .55); border: 1px solid var(--border);
    border-radius: 8px; padding: 4px 8px; display: inline-block;
  }
  .field label { font-size: 10.5px; letter-spacing: .6px; color: #8ea3c2; }
  .field input, .field select, .field textarea, .table-input {
    border-radius: 10px; padding: 9px 11px; background: rgba(6, 11, 20, .72);
    transition: border-color .15s, box-shadow .15s, background .15s;
  }
  .field input:hover, .table-input:hover { border-color: #355078; }
  .field input:focus, .field select:focus, .field textarea:focus, .table-input:focus {
    outline: none; border-color: var(--primary); box-shadow: 0 0 0 3px rgba(59, 130, 246, .16);
  }
  .videos-table th, .updates-table th, .story-table th {
    padding: 7px 6px; background: rgba(6, 11, 20, .45); border-bottom-color: var(--border);
  }
  .videos-table td, .updates-table td, .story-table td { padding: 6px 5px; }
  .videos-table tbody tr:hover td, .updates-table tbody tr:hover td { background: rgba(59, 130, 246, .05); }
  .snippet-bar { gap: 6px; padding: 8px; border: 1px dashed var(--border); border-radius: 12px; background: rgba(6, 11, 20, .35); margin-bottom: 10px; }
  .snippet-bar .btn { font-size: 11px; border-radius: 8px; min-height: 28px; padding: 3px 9px; color: #cfe0fb; }
  .snippet-bar .btn:hover { border-color: rgba(59, 130, 246, .55); color: #fff; }
  #body-editor {
    min-height: 520px; border-radius: 12px; padding: 14px;
    background: rgba(6, 11, 20, .82); box-shadow: inset 0 2px 12px rgba(0, 0, 0, .25);
    transition: border-color .15s, box-shadow .15s;
  }
  #body-editor:focus { outline: none; border-color: var(--primary); box-shadow: inset 0 2px 12px rgba(0, 0, 0, .25), 0 0 0 3px rgba(59, 130, 246, .16); }
  .story-table td:first-child, .updates-table td.date-cell { font-family: Consolas, ui-monospace, monospace; }
  .welcome {
    position: relative; overflow: hidden; border-radius: 20px; padding: 32px;
    background: linear-gradient(160deg, rgba(22, 36, 59, .95), rgba(16, 26, 44, .96));
    box-shadow: 0 20px 50px rgba(0, 0, 0, .25);
  }
  .welcome::before {
    content: ''; position: absolute; width: 320px; height: 320px; right: -120px; top: -160px;
    background: radial-gradient(circle, rgba(59, 130, 246, .28), transparent 68%);
  }
  .welcome-badge {
    display: inline-flex; align-items: center; gap: 7px; margin-bottom: 12px;
    padding: 4px 11px; border-radius: 999px; font-size: 11px; font-weight: 700;
    color: var(--success); background: rgba(74, 222, 128, .08); border: 1px solid rgba(74, 222, 128, .3);
  }
  .welcome h1 { font-size: clamp(26px, 3vw, 34px); letter-spacing: -.3px; margin-bottom: 6px; }
  .welcome-lead { color: #b4c4dc !important; font-size: 14.5px; max-width: 54ch; }
  .welcome-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin: 22px 0; }
  .welcome-card {
    border: 1px solid var(--border); border-radius: 14px; padding: 14px;
    background: rgba(11, 18, 32, .55); display: flex; flex-direction: column; gap: 4px;
  }
  .welcome-card strong { font-size: 13px; }
  .welcome-card span { color: var(--muted); font-size: 12px; line-height: 1.55; }
  .welcome kbd, .welcome code {
    font-family: Consolas, ui-monospace, monospace; font-size: 11.5px;
    background: rgba(59, 130, 246, .1); border: 1px solid rgba(59, 130, 246, .28);
    border-radius: 6px; padding: 1px 6px; color: #cfe0fb;
  }
  .toast {
    border-radius: 11px; padding: 11px 14px; font-size: 13px;
    background: linear-gradient(180deg, #152640, #101a2c);
    border-left-width: 4px; box-shadow: 0 14px 34px rgba(0, 0, 0, .5);
  }
  .toast.success { border-color: rgba(74, 222, 128, .32); border-left-color: var(--success); }
  .toast.error { border-color: rgba(248, 113, 113, .35); border-left-color: var(--danger); }
  .toast.warn { border-left-color: var(--accent); }
  .toasts { right: 20px; bottom: 20px; }
  .error-box { border-radius: 12px; }

  /* ---- centered commit / push flash ---- */
  .center-flash {
    position: fixed; inset: 0; z-index: 300;
    display: flex; align-items: center; justify-content: center; padding: 20px;
    pointer-events: none; opacity: 0; transition: opacity .2s ease;
    background: radial-gradient(circle at center, rgba(11, 18, 32, .38), rgba(11, 18, 32, .12) 55%, transparent 75%);
  }
  .center-flash.show { opacity: 1; }
  .flash-card {
    width: min(460px, 92vw); padding: 24px 26px 22px; text-align: center;
    border: 1px solid rgba(74, 222, 128, .55); border-radius: 18px;
    background: linear-gradient(180deg, #162640, #0e1728);
    box-shadow: 0 28px 80px rgba(0, 0, 0, .62), 0 0 0 1px rgba(255, 255, 255, .03), 0 0 42px rgba(74, 222, 128, .12);
    transform: translateY(14px) scale(.94); transition: transform .24s cubic-bezier(.2, .9, .3, 1.15);
  }
  .center-flash.show .flash-card { transform: translateY(0) scale(1); }
  .center-flash.error .flash-card {
    border-color: rgba(248, 113, 113, .6);
    box-shadow: 0 28px 80px rgba(0, 0, 0, .62), 0 0 42px rgba(248, 113, 113, .14);
  }
  .flash-icon {
    width: 56px; height: 56px; margin: 0 auto 12px; border-radius: 50%;
    display: flex; align-items: center; justify-content: center;
    font-size: 28px; font-weight: 800; color: #06210f;
    background: linear-gradient(180deg, #86efac, #4ade80);
    box-shadow: 0 0 0 8px rgba(74, 222, 128, .14), 0 10px 24px rgba(74, 222, 128, .28);
  }
  .center-flash.error .flash-icon {
    color: #2b0808; background: linear-gradient(180deg, #fca5a5, #f87171);
    box-shadow: 0 0 0 8px rgba(248, 113, 113, .14), 0 10px 24px rgba(248, 113, 113, .28);
  }
  .flash-title { font-size: 18px; font-weight: 800; margin-bottom: 6px; line-height: 1.4; }
  .flash-detail { color: #a9bad3; font-size: 12.5px; line-height: 1.65; overflow-wrap: anywhere; }
  .flash-detail:empty { display: none; }
  .center-flash.error .flash-title { color: #fecaca; }

  @media (max-width: 920px) {
    .toolbar { min-height: 56px; padding: 10px 14px; }
    .app { grid-template-columns: 1fr; min-height: calc(100vh - 56px); }
    .sidebar { position: static; top: auto; height: auto; max-height: 46vh; border-right: none; border-bottom: 1px solid var(--border); }
    .welcome-grid { grid-template-columns: 1fr; }
    .welcome { padding: 22px 18px; }
    .editor-head { padding: 14px; }
  }
</style>
</head>
<body>
<header class="toolbar">
  <div class="brand"><span class="brand-dot" aria-hidden="true"></span><span>Content Studio</span><small>local admin</small></div>
  <div class="toolbar-path" id="toolbar-path">No file selected</div>
  <div class="toolbar-actions">
    <span class="save-state" id="save-state">Ready</span>
    <button type="button" class="btn" id="btn-refresh" title="Reload tree and git status">↻ Refresh</button>
    <button type="button" class="btn primary" id="btn-save" title="Save current file (Ctrl+S)">💾 Save</button>
  </div>
</header>
<div class="app">
  <aside class="sidebar">
    <div class="search-wrap">
      <span class="search-icon" aria-hidden="true">⌕</span>
      <input id="search" class="search-input" type="search" placeholder="Search lessons by title or slug…" autocomplete="off" aria-label="Search lessons by title or slug">
    </div>
    <nav id="nav" aria-label="Content tree"></nav>
    <section class="git-panel" aria-label="Git panel">
      <h3>Git</h3>
      <pre class="git-status" id="git-status">Loading…</pre>
      <div class="git-row">
        <input id="commit-msg" type="text" placeholder="Commit message" aria-label="Commit message">
        <button type="button" class="btn success small" id="btn-commit">Commit</button>
      </div>
      <div class="git-row">
        <button type="button" class="btn primary small" id="btn-commit-push" title="Commit all changes and push to GitHub">Commit &amp; Push</button>
        <button type="button" class="btn small" id="btn-push">Push</button>
        <button type="button" class="btn small" id="btn-git-refresh">↻</button>
      </div>
      <h3>Backups</h3>
      <div class="backup-list" id="backup-list"><span class="muted">No backups yet.</span></div>
    </section>
  </aside>
  <main class="main">
    <div id="error-box" class="error-box" role="alert" hidden></div>
    <div id="editor-root">
      <div class="welcome">
        <span class="welcome-badge">● Local Admin Workspace</span>
        <h1>Content Studio</h1>
        <p class="welcome-lead">Edit lessons, updates and story captions from one clean workspace — every save is backed up first.</p>
        <div class="welcome-grid">
          <div class="welcome-card"><strong>✏️ Structured editors</strong><span>Frontmatter form, videos table, updates &amp; captions.</span></div>
          <div class="welcome-card"><strong>⚡ Live preview</strong><span>Open the lesson on the dev server in Arabic or English.</span></div>
          <div class="welcome-card"><strong>🚀 Commit &amp; Push</strong><span>One button: asks for a commit title, commits and pushes.</span></div>
        </div>
        <p>Pick a lesson or data file from the sidebar. Press <kbd>Ctrl+S</kbd> to save. Run <code>npm run dev</code> in another terminal for live previews.</p>
        <p class="muted">Allowed write targets: <code>src/content/**</code>, <code>src/data/updates.ts</code>, <code>src/data/story.ts</code>.</p>
      </div>
    </div>
  </main>
</div>
<div class="center-flash" id="center-flash" role="status" aria-live="assertive" aria-atomic="true" hidden>
  <div class="flash-card">
    <div class="flash-icon" id="flash-icon" aria-hidden="true">✓</div>
    <div class="flash-title" id="flash-title"></div>
    <div class="flash-detail" id="flash-detail" dir="auto"></div>
  </div>
</div>
<div class="toasts" id="toasts" aria-live="polite"></div>
<script>
(function () {
  'use strict';
  var state = { tree: null, current: null, dirty: false, search: '' };
  var editorRoot = document.getElementById('editor-root');
  var navEl = document.getElementById('nav');
  var errorBox = document.getElementById('error-box');
  var saveStateEl = document.getElementById('save-state');
  var toolbarPath = document.getElementById('toolbar-path');

  function esc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function api(url, opts) {
    return fetch(url, opts).then(function (res) {
      return res.json().catch(function () { return { ok: false, error: 'HTTP ' + res.status }; }).then(function (data) {
        if (!res.ok || data.ok === false) {
          var err = new Error(data.error || ('HTTP ' + res.status));
          err.data = data;
          throw err;
        }
        return data;
      });
    });
  }
  function toast(msg, type) {
    var el = document.createElement('div');
    el.className = 'toast ' + (type || '');
    el.textContent = msg;
    var box = document.getElementById('toasts');
    box.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 4400);
  }
  var flashTimer = null;
  function centerFlash(title, detail, type) {
    var box = document.getElementById('center-flash');
    if (!box) return;
    box.className = 'center-flash ' + (type === 'error' ? 'error' : 'success');
    document.getElementById('flash-icon').textContent = type === 'error' ? '!' : '✓';
    document.getElementById('flash-title').textContent = title || '';
    document.getElementById('flash-detail').textContent = detail || '';
    box.hidden = false;
    void box.offsetWidth;
    box.classList.add('show');
    if (flashTimer) clearTimeout(flashTimer);
    flashTimer = setTimeout(function () {
      box.classList.remove('show');
      setTimeout(function () { if (!box.classList.contains('show')) box.hidden = true; }, 240);
    }, type === 'error' ? 6000 : 3800);
  }
  function setSaveState(text, dirty) {
    saveStateEl.textContent = text;
    saveStateEl.className = 'save-state' + (dirty ? ' dirty' : '');
  }
  function markDirty() {
    state.dirty = true;
    setSaveState('Unsaved changes', true);
  }
  function setError(errors, title) {
    if (!errors || (Array.isArray(errors) && !errors.length)) {
      errorBox.hidden = true;
      errorBox.innerHTML = '';
      return;
    }
    var list = Array.isArray(errors) ? errors : [String(errors)];
    var html = '<strong>' + esc(title || 'Please fix the following') + '</strong>';
    if (list.length === 1) html += '<div>' + esc(list[0]) + '</div>';
    else html += '<ul>' + list.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ul>';
    errorBox.innerHTML = html;
    errorBox.hidden = false;
  }

  function snippetFor(name, lang) {
    var en = lang === 'en';
    var q = en ? 'en' : 'ar';
    if (name === 'VideoEmbed') {
      return ['<VideoEmbed', '  youtubeId="dQw4w9WgXcQ"', '  title="' + (en ? 'Video title' : 'عنوان الفيديو') + '"', '  lang="' + q + '"', '/>'].join('\n');
    }
    if (name === 'Figure') {
      return '<Figure src="images/chapter-01/example.svg" alt="' + (en ? 'Image description' : 'وصف الصورة') + '" caption="' + (en ? 'Image caption' : 'تعليق الصورة') + '" width={800} height={450} size="full" align="center" />';
    }
    if (name === 'InteractiveFormula') {
      return [
        '<InteractiveFormula' + (en ? ' lang="en"' : ''),
        '  formula="V = I * R"',
        '  variables={{',
        '    V: { label: "' + (en ? 'Potential difference (V)' : 'فرق الجهد (V)') + '", unit: "V", default: "12" },',
        '    I: { label: "' + (en ? 'Current (I)' : 'شدة التيار (I)') + '", unit: "A", default: "2" }',
        '  }}',
        '/>'
      ].join('\n');
    }
    if (name === 'InteractiveQuiz') {
      return [
        '<InteractiveQuiz' + (en ? ' lang="en"' : ''),
        '  title="' + (en ? 'Quick quiz' : 'اختبار سريع') + '"',
        '  questions={[',
        '    {',
        '      question: "' + (en ? 'First question?' : 'السؤال الأول؟') + '",',
        '      options: ["' + (en ? 'Option 1' : 'اختيار 1') + '", "' + (en ? 'Option 2' : 'اختيار 2') + '", "' + (en ? 'Option 3' : 'اختيار 3') + '", "' + (en ? 'Option 4' : 'اختيار 4') + '"],',
        '      correctIndex: 0,',
        '      explanation: "' + (en ? 'Answer explanation' : 'توضيح الإجابة') + '"',
        '    }',
        '  ]}',
        '/>'
      ].join('\n');
    }
    if (name === 'SimulationEmbed') {
      return [
        '<SimulationEmbed',
        '  src="https://phet.colorado.edu/sims/html/ohms-law/latest/ohms-law_' + q + '.html"',
        '  title="' + (en ? 'Ohm law simulation' : 'محاكاة قانون أوم') + '"',
        '/>'
      ].join('\n');
    }
    if (name === 'LessonSummary') {
      return [
        '<LessonSummary' + (en ? ' lang="en"' : ''),
        '  title="' + (en ? 'Lesson summary' : 'ملخص الدرس') + '"',
        '  formulas={[',
        '    { name: "' + (en ? 'Ohm law' : 'قانون أوم') + '", latex: "V = I R", note: "' + (en ? 'At constant temperature' : 'عند ثبوت درجة الحرارة') + '" }',
        '  ]}',
        '  concepts={[',
        '    { term: "' + (en ? 'Resistance' : 'المقاومة') + '", definition: "' + (en ? 'Opposition to electric current' : 'ممانعة الموصل للتيار الكهربي') + '" }',
        '  ]}',
        '  keyPoints={[',
        '    "' + (en ? 'First key point' : 'النقطة الأساسية الأولى') + '"',
        '  ]}',
        '/>'
      ].join('\n');
    }
    if (name === 'VideoScript') {
      return [
        '<VideoScript' + (en ? ' lang="en"' : ''),
        '  lessonTitle="' + (en ? 'Lesson title' : 'عنوان الدرس') + '"',
        '  totalMinutes={10}',
        '  sections={[',
        '    { title: "' + (en ? 'Introduction' : 'مقدمة') + '", duration: "' + (en ? '2 min' : '2 د') + '", content: "' + (en ? 'Section content' : 'محتوى القسم') + '", visualCue: "' + (en ? 'On-screen visual' : 'العرض على الشاشة') + '" }',
        '  ]}',
        '/>'
      ].join('\n');
    }
    return '';
  }

  function insertSnippet(name) {
    var ta = document.getElementById('body-editor');
    if (!ta || !state.current) return;
    var text = snippetFor(name, state.current.lang);
    var start = ta.selectionStart;
    var end = ta.selectionEnd;
    var val = ta.value;
    var before = val.slice(0, start);
    var after = val.slice(end);
    var padBefore = '';
    if (before && !before.endsWith('\n\n')) padBefore = before.endsWith('\n') ? '\n' : '\n\n';
    var padAfter = '';
    if (after && !after.startsWith('\n\n')) padAfter = after.startsWith('\n') ? '\n' : '\n\n';
    var insert = padBefore + text + padAfter;
    ta.value = before + insert + after;
    var pos = before.length + padBefore.length + text.length;
    ta.selectionStart = pos;
    ta.selectionEnd = pos;
    ta.focus();
    markDirty();
  }

  function renderNav() {
    if (!state.tree) { navEl.innerHTML = ''; return; }
    var q = state.search.trim().toLowerCase();
    function filterLessons(list) {
      if (!q) return list;
      return list.filter(function (it) {
        return String(it.title || '').toLowerCase().indexOf(q) >= 0 || String(it.slug || '').toLowerCase().indexOf(q) >= 0 || String(it.lesson || '').indexOf(q) >= 0;
      });
    }
    function lessonHtml(it) {
      var active = state.current && state.current.path === it.path ? ' active' : '';
      return '<button type="button" class="nav-item' + active + '" data-path="' + esc(it.path) + '">' +
        '<span class="num">' + esc(it.lesson) + '</span>' +
        '<span class="nav-text"><span class="nav-title" dir="auto">' + esc(it.title) + '</span><span class="nav-slug">' + esc(it.slug) + '</span></span>' +
        '</button>';
    }
    var ar = filterLessons(state.tree.lessons.ar || []);
    var en = filterLessons(state.tree.lessons.en || []);
    var updatesActive = state.current && state.current.kind === 'updates' ? ' active' : '';
    var storyActive = state.current && state.current.kind === 'story' ? ' active' : '';
    var html = '';
    html += '<div class="nav-section-title"><span>Lessons AR</span><span class="nav-count">' + ar.length + ' / ' + (state.tree.lessons.ar || []).length + '</span></div>';
    html += '<div class="nav-list">' + (ar.length ? ar.map(lessonHtml).join('') : '<span class="muted">No matches</span>') + '</div>';
    html += '<div class="nav-section-title"><span>Lessons EN</span><span class="nav-count">' + en.length + ' / ' + (state.tree.lessons.en || []).length + '</span></div>';
    html += '<div class="nav-list">' + (en.length ? en.map(lessonHtml).join('') : '<span class="muted">No matches</span>') + '</div>';
    html += '<div class="nav-section-title"><span>Data</span></div>';
    html += '<div class="nav-list">' +
      '<button type="button" class="nav-item' + updatesActive + '" data-path="src/data/updates.ts"><span class="num">U</span><span class="nav-text"><span class="nav-title">Updates</span><span class="nav-slug">src/data/updates.ts</span></span></button>' +
      '<button type="button" class="nav-item' + storyActive + '" data-path="src/data/story.ts"><span class="num">S</span><span class="nav-text"><span class="nav-title">Story captions</span><span class="nav-slug">src/data/story.ts</span></span></button>' +
      '</div>';
    navEl.innerHTML = html;
  }

  function listHtml(name, label, items) {
    var rows = (items || []).map(function (v) { return listRowHtml(v); }).join('');
    return '<div class="field full" data-list="' + esc(name) + '"><label>' + esc(label) + '</label><div class="list-rows">' + rows + '</div>' +
      '<button type="button" class="btn small add-row" data-add-list="' + esc(name) + '">+ Add ' + esc(label.toLowerCase()) + '</button></div>';
  }
  function listRowHtml(value) {
    return '<div class="list-row"><input class="list-input" type="text" dir="auto" value="' + esc(value) + '"><button type="button" class="icon-btn" data-remove-list="1" aria-label="Remove item">×</button></div>';
  }
  function videoRowHtml(v) {
    v = v || {};
    return '<tr data-video-row>' +
      '<td><input class="table-input" data-field="part" dir="auto" value="' + esc(v.part || '') + '" placeholder="Part title"></td>' +
      '<td style="min-width:130px"><input class="table-input" data-field="youtubeId" dir="ltr" maxlength="11" value="' + esc(v.youtubeId || '') + '" placeholder="11-char ID"></td>' +
      '<td><input class="table-input" data-field="title" dir="auto" value="' + esc(v.title || '') + '" placeholder="Optional title"></td>' +
      '<td style="width:88px"><input class="table-input" data-field="minutes" type="number" min="0" step="1" dir="ltr" value="' + esc(v.minutes == null ? '' : v.minutes) + '" placeholder="min"></td>' +
      '<td class="actions"><button type="button" class="icon-btn" data-video-action="up" aria-label="Move row up" title="Move up">↑</button>' +
      '<button type="button" class="icon-btn" data-video-action="down" aria-label="Move row down" title="Move down">↓</button>' +
      '<button type="button" class="icon-btn" data-video-action="remove" aria-label="Remove video row" title="Remove">×</button></td>' +
      '</tr>';
  }

  function previewUrl(cur) {
    return 'http://localhost:4321/physics-3rd-secondary/' + (cur.lang === 'en' ? 'en/' : '') + 'lessons/' + encodeURIComponent(cur.slug) + '/';
  }

  function renderLessonEditor(cur) {
    var fm = cur.frontmatter || {};
    var videos = Array.isArray(fm.videos) ? fm.videos : [];
    var snippets = ['VideoEmbed', 'Figure', 'InteractiveFormula', 'InteractiveQuiz', 'SimulationEmbed', 'LessonSummary', 'VideoScript'];
    var html = '<div class="editor">' +
      '<div class="editor-head">' +
        '<div><h1 id="editor-title" dir="auto">' + esc(fm.title || cur.slug) + '</h1><div class="editor-sub">' + esc(cur.path) + '</div>' +
        '<div class="editor-meta"><span class="chip accent">' + (cur.lang === 'en' ? 'English' : 'العربية') + '</span><span class="chip">Lesson ' + esc(fm.lesson == null ? '?' : fm.lesson) + '</span><span class="chip">MDX</span></div></div>' +
        '<div class="preview-box"><a class="btn accent" id="preview-link" href="' + esc(previewUrl(cur)) + '" target="_blank" rel="noopener">Live preview ↗</a>' +
        '<div><div class="preview-hint">شغّل npm run dev في terminal تاني</div></div></div>' +
      '</div>' +
      '<div class="card"><h2>Frontmatter</h2><div class="form-grid">' +
        '<div class="field full"><label for="f-title">Title</label><input id="f-title" type="text" dir="auto" value="' + esc(fm.title || '') + '"></div>' +
        '<div class="field full"><label for="f-unit">Unit</label><input id="f-unit" type="text" dir="auto" value="' + esc(fm.unit || '') + '"></div>' +
        '<div class="field"><label for="f-lesson">Lesson number</label><input id="f-lesson" type="number" min="1" step="1" dir="ltr" value="' + esc(fm.lesson == null ? '' : fm.lesson) + '"></div>' +
        '<div class="field"><label for="f-sim">Simulation URL</label><input id="f-sim" type="url" dir="ltr" value="' + esc(fm.simulationUrl || '') + '" placeholder="https://..."></div>' +
        listHtml('prerequisites', 'Prerequisites', fm.prerequisites || []) +
        listHtml('tags', 'Tags', fm.tags || []) +
      '</div></div>' +
      '<div class="card"><h2>Videos</h2><div class="table-wrap"><table class="videos-table"><thead><tr>' +
        '<th>part</th><th>youtubeId</th><th>title</th><th>minutes</th><th></th>' +
      '</tr></thead><tbody id="videos-body">' + videos.map(videoRowHtml).join('') + '</tbody></table></div>' +
      '<button type="button" class="btn small" id="add-video">+ Add video row</button></div>' +
      '<div class="card"><h2>Body (raw MDX)</h2><div class="snippet-bar">' +
        snippets.map(function (s) { return '<button type="button" class="btn small" data-snippet="' + s + '">+ ' + s + '</button>'; }).join('') +
      '</div><textarea id="body-editor" spellcheck="false" dir="ltr" aria-label="Raw MDX body"></textarea></div>' +
      '</div>';
    editorRoot.innerHTML = html;
    var ta = document.getElementById('body-editor');
    if (ta) ta.value = cur.body || '';
  }

  function updateRowHtml(r, i) {
    var types = ['new', 'update', 'soon'];
    var opts = types.map(function (t) { return '<option value="' + t + '"' + ((r.type || 'new') === t ? ' selected' : '') + '>' + t + '</option>'; }).join('');
    return '<tr data-update-row>' +
      '<td class="type-cell"><select class="table-input" data-field="type" aria-label="Update type">' + opts + '</select></td>' +
      '<td class="date-cell"><input class="table-input" data-field="date" dir="ltr" value="' + esc(r.date || '') + '" placeholder="YYYY-MM-DD"></td>' +
      '<td><input class="table-input" data-field="ar" dir="auto" value="' + esc(r.ar || '') + '"></td>' +
      '<td><input class="table-input" data-field="en" dir="auto" value="' + esc(r.en || '') + '"></td>' +
      '<td class="actions"><button type="button" class="icon-btn" data-remove-update="' + i + '" aria-label="Remove update row" title="Remove">×</button></td>' +
      '</tr>';
  }
  function renderUpdatesEditor(cur) {
    var rows = Array.isArray(cur.updates) ? cur.updates : [];
    var html = '<div class="editor">' +
      '<div class="editor-head"><div><h1>Updates</h1><div class="editor-sub">' + esc(cur.path) + '</div>' +
      '<div class="editor-meta"><span class="chip accent">' + rows.length + ' rows</span><span class="chip">updates.ts</span></div></div></div>' +
      '<div class="card"><h2>Updates rows</h2><div class="table-wrap"><table class="updates-table"><thead><tr>' +
      '<th>type</th><th>date (ISO)</th><th>ar</th><th>en</th><th></th></tr></thead><tbody id="updates-body">' +
      rows.map(updateRowHtml).join('') + '</tbody></table></div>' +
      '<button type="button" class="btn small" id="add-update">+ Add update row</button></div></div>';
    editorRoot.innerHTML = html;
  }

  function storyRowHtml(c) {
    return '<tr data-story-row data-n="' + esc(c.n) + '">' +
      '<td>' + esc(c.n) + '</td>' +
      '<td><input class="table-input" data-field="captionAr" dir="auto" value="' + esc(c.captionAr || '') + '"></td>' +
      '<td><input class="table-input" data-field="captionEn" dir="auto" value="' + esc(c.captionEn || '') + '"></td>' +
      '</tr>';
  }
  function renderStoryEditor(cur) {
    var captions = Array.isArray(cur.captions) ? cur.captions.slice() : [];
    for (var n = 1; n <= 12; n++) {
      if (!captions.some(function (c) { return Number(c.n) === n; })) captions.push({ n: n, captionAr: '', captionEn: '' });
    }
    captions.sort(function (a, b) { return Number(a.n) - Number(b.n); });
    var html = '<div class="editor">' +
      '<div class="editor-head"><div><h1>Story captions</h1><div class="editor-sub">' + esc(cur.path) + '</div>' +
      '<div class="editor-meta"><span class="chip accent">12 pages</span><span class="chip">captionAr / captionEn only</span></div></div></div>' +
      '<div class="card"><h2>12 story pages (captions only)</h2><div class="table-wrap"><table class="story-table"><thead><tr>' +
      '<th>Page</th><th>Caption AR</th><th>Caption EN</th></tr></thead><tbody id="story-body">' +
      captions.map(storyRowHtml).join('') + '</tbody></table></div></div></div>';
    editorRoot.innerHTML = html;
  }

  function renderEditor() {
    var cur = state.current;
    if (!cur) return;
    toolbarPath.textContent = cur.path || '';
    if (cur.kind === 'lesson') renderLessonEditor(cur);
    else if (cur.kind === 'updates') renderUpdatesEditor(cur);
    else if (cur.kind === 'story') renderStoryEditor(cur);
    else { editorRoot.innerHTML = '<div class="welcome"><h1>Raw file</h1><p class="muted">This file type is not editable in the studio UI.</p></div>'; }
  }

  function openPath(relPath) {
    if (state.dirty && !window.confirm('You have unsaved changes. Discard them?')) return;
    api('/api/file?path=' + encodeURIComponent(relPath)).then(function (data) {
      state.current = data;
      state.dirty = false;
      setError(null);
      setSaveState('Loaded', false);
      renderEditor();
      renderNav();
    }).catch(function (e) {
      setError([e.message], 'Could not open file');
      toast(e.message, 'error');
    });
  }

  function collectList(name) {
    var inputs = editorRoot.querySelectorAll('[data-list="' + name + '"] .list-input');
    var out = [];
    for (var i = 0; i < inputs.length; i++) {
      var v = inputs[i].value.trim();
      if (v) out.push(v);
    }
    return out;
  }
  function collectVideos() {
    var rows = editorRoot.querySelectorAll('#videos-body tr');
    var out = [];
    for (var i = 0; i < rows.length; i++) {
      var tr = rows[i];
      var row = {
        part: tr.querySelector('[data-field="part"]').value,
        youtubeId: tr.querySelector('[data-field="youtubeId"]').value.trim()
      };
      var title = tr.querySelector('[data-field="title"]').value;
      var minsRaw = tr.querySelector('[data-field="minutes"]').value.trim();
      if (title.trim() !== '') row.title = title;
      if (minsRaw !== '') row.minutes = Number(minsRaw);
      out.push(row);
    }
    return out;
  }
  function collectUpdates() {
    var rows = editorRoot.querySelectorAll('#updates-body tr');
    var out = [];
    var orig = (state.current && state.current.updates) || [];
    for (var i = 0; i < rows.length; i++) {
      var tr = rows[i];
      var row = {
        type: tr.querySelector('[data-field="type"]').value,
        date: tr.querySelector('[data-field="date"]').value.trim(),
        ar: tr.querySelector('[data-field="ar"]').value,
        en: tr.querySelector('[data-field="en"]').value
      };
      if (orig[i] && orig[i].lesson !== undefined) row.lesson = orig[i].lesson;
      out.push(row);
    }
    return out;
  }
  function collectStory() {
    var rows = editorRoot.querySelectorAll('#story-body tr');
    var out = [];
    for (var i = 0; i < rows.length; i++) {
      var tr = rows[i];
      out.push({
        n: Number(tr.getAttribute('data-n')),
        captionAr: tr.querySelector('[data-field="captionAr"]').value,
        captionEn: tr.querySelector('[data-field="captionEn"]').value
      });
    }
    return out;
  }

  function saveCurrent() {
    if (!state.current) { toast('Select a file first', 'warn'); return; }
    var cur = state.current;
    var payload;
    if (cur.kind === 'lesson') {
      payload = {
        path: cur.path,
        title: document.getElementById('f-title').value,
        unit: document.getElementById('f-unit').value,
        lesson: document.getElementById('f-lesson').value,
        prerequisites: collectList('prerequisites'),
        tags: collectList('tags'),
        simulationUrl: document.getElementById('f-sim').value,
        videos: collectVideos(),
        body: document.getElementById('body-editor').value
      };
    } else if (cur.kind === 'updates') {
      payload = { path: cur.path, kind: 'updates', updates: collectUpdates() };
    } else if (cur.kind === 'story') {
      payload = { path: cur.path, kind: 'story', captions: collectStory() };
    } else {
      toast('This file has no editor', 'error');
      return;
    }
    setSaveState('Saving…', true);
    api('/api/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      .then(function (res) {
        state.dirty = false;
        setError(null);
        setSaveState(res.unchanged ? 'No changes' : 'Saved', false);
        if (cur.kind === 'lesson') {
          cur.frontmatter = {
            title: payload.title.trim(),
            unit: payload.unit.trim(),
            lesson: Number(payload.lesson),
            prerequisites: payload.prerequisites,
            tags: payload.tags,
            simulationUrl: payload.simulationUrl.trim() || undefined,
            videos: payload.videos
          };
          var h = document.getElementById('editor-title');
          if (h) h.textContent = payload.title.trim() || cur.slug;
        } else if (cur.kind === 'updates') cur.updates = payload.updates;
        else if (cur.kind === 'story') cur.captions = payload.captions;
        toast(res.unchanged ? 'No changes to save' : 'Saved ' + cur.path, 'success');
        loadTree();
        loadStatus();
        loadBackups();
      })
      .catch(function (e) {
        setSaveState('Unsaved changes', true);
        var errs = (e.data && e.data.errors && e.data.errors.length) ? e.data.errors : [e.message];
        setError(errs, (e.data && e.data.error) ? e.data.error : 'Save failed');
        toast(e.message, 'error');
      });
  }

  function loadTree() {
    return api('/api/tree').then(function (data) {
      state.tree = data;
      renderNav();
    }).catch(function (e) { toast(e.message, 'error'); });
  }
  function loadStatus() {
    return api('/api/status').then(function (data) {
      var pre = document.getElementById('git-status');
      var text = '';
      if (data.status) text += data.status;
      if (data.diffStat) text += (text ? '\n\n' : '') + data.diffStat;
      pre.textContent = text || 'Working tree clean';
    }).catch(function (e) { document.getElementById('git-status').textContent = 'Status error: ' + e.message; });
  }
  function renderBackups(backups) {
    var box = document.getElementById('backup-list');
    if (!backups || !backups.length) { box.innerHTML = '<span class="muted">No backups yet.</span>'; return; }
    box.innerHTML = backups.map(function (g) {
      var files = (g.files || []).map(function (f) {
        return '<div class="backup-file"><span>' + esc(f.path) + ' <small>(' + esc(f.size) + ' B)</small></span>' +
          '<button type="button" class="btn small danger" data-restore="1" data-timestamp="' + esc(g.timestamp) + '" data-path="' + esc(f.path) + '">Restore</button></div>';
      }).join('');
      return '<div class="backup-group"><div class="backup-time">' + esc(g.timestamp) + '</div>' + files + '</div>';
    }).join('');
  }
  function loadBackups() {
    return api('/api/backups').then(function (data) { renderBackups(data.backups); }).catch(function (e) { toast(e.message, 'error'); });
  }

  var gitButtonByLabel = { commit: 'btn-commit', push: 'btn-push', 'commit-push': 'btn-commit-push' };
  function setGitBusy(busy, label) {
    ['btn-commit', 'btn-push', 'btn-commit-push'].forEach(function (id) {
      var b = document.getElementById(id);
      if (!b) return;
      b.disabled = !!busy;
      b.classList.toggle('is-busy', !!(busy && id === gitButtonByLabel[label]));
    });
  }
  function flashGitResult(label, body, data) {
    var msg = body && body.message ? String(body.message).trim() : '';
    if (label === 'commit') {
      centerFlash('تم عمل Commit بنجاح', msg ? 'Commit message: ' + msg : 'Changes committed locally', 'success');
    } else if (label === 'push') {
      centerFlash('تم الـ Push على GitHub بنجاح', 'Your commits are now on GitHub', 'success');
    } else {
      centerFlash('تم الـ Commit والـ Push بنجاح', msg ? msg : 'Changes committed and pushed to GitHub', 'success');
    }
  }
  function gitAction(url, body, okMsg, label) {
    setGitBusy(true, label);
    api(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })
      .then(function (data) {
        setError(null);
        toast(okMsg, 'success');
        flashGitResult(label, body, data);
        if (label === 'commit' || label === 'commit-push') document.getElementById('commit-msg').value = '';
        if (data.output) console.log(label + ': ' + data.output);
        loadStatus();
        loadBackups();
        loadTree();
      })
      .catch(function (e) {
        var lines = [e.message];
        if (e.data && e.data.output) lines = lines.concat(String(e.data.output).trim().split('\n').filter(Boolean));
        setError(lines, 'Git failed');
        toast(e.message, 'error');
        centerFlash('فشلت العملية', lines.join(' — '), 'error');
        loadStatus();
      })
      .then(function () { setGitBusy(false, label); });
  }

  // ---- bindings ----
  navEl.addEventListener('click', function (e) {
    var btn = e.target.closest('.nav-item');
    if (!btn) return;
    openPath(btn.getAttribute('data-path'));
  });
  document.getElementById('search').addEventListener('input', function (e) {
    state.search = e.target.value || '';
    renderNav();
  });
  document.getElementById('btn-refresh').addEventListener('click', function () {
    Promise.all([loadTree(), loadStatus(), loadBackups()]).then(function () { toast('Refreshed', 'success'); });
  });
  document.getElementById('btn-save').addEventListener('click', saveCurrent);
  document.getElementById('btn-git-refresh').addEventListener('click', loadStatus);
  document.getElementById('btn-commit').addEventListener('click', function () {
    var msg = document.getElementById('commit-msg').value.trim();
    if (!msg) { toast('Enter a commit message first', 'warn'); return; }
    gitAction('/api/commit', { message: msg }, 'Commit created', 'commit');
  });
  document.getElementById('btn-push').addEventListener('click', function () {
    gitAction('/api/push', {}, 'Pushed to origin', 'push');
  });
  document.getElementById('btn-commit-push').addEventListener('click', function () {
    var input = document.getElementById('commit-msg');
    var msg = window.prompt('اكتب عنوان الـ commit (Commit message):', input.value.trim());
    if (msg === null) return;
    msg = msg.trim();
    if (!msg) { toast('Commit message is required', 'warn'); return; }
    input.value = msg;
    gitAction('/api/commit-push', { message: msg }, 'Committed and pushed to GitHub', 'commit-push');
  });
  document.getElementById('backup-list').addEventListener('click', function (e) {
    var btn = e.target.closest('[data-restore]');
    if (!btn) return;
    var ts = btn.getAttribute('data-timestamp');
    var p = btn.getAttribute('data-path');
    if (!window.confirm('Restore ' + p + ' from backup ' + ts + '? Current file will be backed up first.')) return;
    api('/api/restore', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ timestamp: ts, path: p }) })
      .then(function () {
        state.dirty = false;
        setError(null);
        toast('Restored ' + p, 'success');
        loadTree();
        loadStatus();
        loadBackups();
        if (state.current && state.current.path === p) openPath(p);
      })
      .catch(function (err) { setError([err.message], 'Restore failed'); toast(err.message, 'error'); });
  });

  editorRoot.addEventListener('input', function (e) {
    if (e.target && (e.target.matches('input, textarea, select'))) markDirty();
  });
  editorRoot.addEventListener('change', function (e) {
    if (e.target && (e.target.matches('input, textarea, select'))) markDirty();
  });
  editorRoot.addEventListener('click', function (e) {
    var addList = e.target.closest('[data-add-list]');
    if (addList) {
      var wrap = addList.closest('[data-list]');
      var rows = wrap.querySelector('.list-rows');
      rows.insertAdjacentHTML('beforeend', listRowHtml(''));
      var last = rows.querySelector('.list-row:last-child .list-input');
      if (last) last.focus();
      markDirty();
      return;
    }
    var remList = e.target.closest('[data-remove-list]');
    if (remList) {
      var row = remList.closest('.list-row');
      if (row) row.remove();
      markDirty();
      return;
    }
    var snip = e.target.closest('[data-snippet]');
    if (snip) {
      insertSnippet(snip.getAttribute('data-snippet'));
      return;
    }
    var addVideo = e.target.closest('#add-video');
    if (addVideo) {
      var tbody = document.getElementById('videos-body');
      tbody.insertAdjacentHTML('beforeend', videoRowHtml({}));
      var inp = tbody.querySelector('tr:last-child [data-field="part"]');
      if (inp) inp.focus();
      markDirty();
      return;
    }
    var vAct = e.target.closest('[data-video-action]');
    if (vAct) {
      var tr = vAct.closest('tr');
      var action = vAct.getAttribute('data-video-action');
      if (action === 'remove') tr.remove();
      else if (action === 'up' && tr.previousElementSibling) tr.parentNode.insertBefore(tr, tr.previousElementSibling);
      else if (action === 'down' && tr.nextElementSibling) tr.parentNode.insertBefore(tr.nextElementSibling, tr);
      markDirty();
      return;
    }
    var addUpdate = e.target.closest('#add-update');
    if (addUpdate) {
      var currentRows = collectUpdates();
      var today = new Date().toISOString().slice(0, 10);
      currentRows.unshift({ type: 'new', date: today, ar: '', en: '' });
      state.current.updates = currentRows;
      renderUpdatesEditor(state.current);
      markDirty();
      return;
    }
    var remUpdate = e.target.closest('[data-remove-update]');
    if (remUpdate) {
      var idx = Number(remUpdate.getAttribute('data-remove-update'));
      var list = collectUpdates();
      list.splice(idx, 1);
      state.current.updates = list;
      renderUpdatesEditor(state.current);
      markDirty();
    }
  });
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      saveCurrent();
    }
  });

  loadTree();
  loadStatus();
  loadBackups();
})();
</script>
</body>
</html>`

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', 'http://' + HOST + ':' + PORT)
    if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
      res.end(HTML)
      return
    }
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url)
    if (req.method === 'GET') {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end('Not found')
      return
    }
    throw new HttpError(405, 'Method not allowed')
  } catch (err) {
    const status = err instanceof HttpError ? err.status : 500
    const message = err && err.message ? err.message : String(err)
    const extra = err instanceof HttpError ? err.extra : {}
    if (status >= 500) console.error('[studio]', err)
    if (!res.headersSent) sendJson(res, status, { ok: false, error: message, ...extra })
    else res.end()
  }
})

server.listen(PORT, HOST, () => {
  ensureBackupIgnored()
  console.log('Content Studio running at http://' + HOST + ':' + PORT)
  console.log('Editing repo: ' + ROOT)
})

process.on('SIGINT', () => server.close(() => process.exit(0)))
process.on('SIGTERM', () => server.close(() => process.exit(0)))
