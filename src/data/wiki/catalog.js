import { ADDITIONS, CHAPTERS, CORRECTIONS, SOURCES } from './entries.js'

// The earlier double entries refer to the same articles. Remap their saved progress.
const redirects = new Map([
  ['w6r6cwn', 'w1i7vffb'], // 长安门
  ['w1ply7g8', 'wjt9bgp'], // 满月雕弓
  ['w18aa5qh', 'w1xwzchm'], // ライザー
])

function chapter([index, time, credit]) {
  const [source, edition, video] = SOURCES[index]
  const [minutes, seconds] = time.split(':').map(Number)
  let url = ''
  if (video) {
    const site = video.startsWith('BV') ? 'https://www.bilibili.com/video/' : 'https://youtu.be/'
    url = site + video + '?t=' + (minutes * 60 + seconds)
  }
  return { source, edition, time, credit, url }
}

export function offlineCatalog(bundled) {
  const changes = new Map(CORRECTIONS)
  const rows = bundled.filter(w => !redirects.has(w.id)).map(w => {
    const patch = changes.get(w.id)
    if (!patch) return w
    return { ...w, ...patch, aliases: [...new Set([...w.aliases, ...(patch.aliases || [])])] }
  })
  for (const [id, nameJa, nameZh, aliases, fields] of ADDITIONS) {
    rows.push({
      id, nameJa, nameZh, aliases, wiki: null, series: null, type: null, difficulty: null,
      bars: null, creator: null, origin: null, year: null, nameRomaji: null, videos: [],
      tags: [], pitfalls: '', ...fields,
      detail: fields?.wiki ? fields : null,
    })
  }
  const chapters = new Map(CHAPTERS.map(([id, ...refs]) => [id, refs.map(chapter)]))
  for (const w of rows) {
    w.clips = chapters.get(w.id) || []
    // Share one search index across the library, global search and stage editor.
    w.searchText = [w.nameJa, w.nameZh, w.nameRomaji, w.series, w.wiki, ...w.aliases,
      ...w.clips.map(c => c.source + ' ' + c.edition + ' ' + c.time)]
      .filter(Boolean).join(' ').normalize('NFKC').toLowerCase()
  }
  return rows
}

// Only the old identity fields are consulted when a saved favorite needs migration.
// Never apply old downloads to the shipped names, links or metadata.
export function favoriteRedirects(skills, items) {
  const ids = new Map(redirects)
  const needed = new Set(items.filter(id => /^(?:page-|clip-)\d+/.test(id)))
  if (!needed.size) return ids
  try {
    const saved = JSON.parse(localStorage.getItem('wota:wiki:v1'))
    if (!Array.isArray(saved?.edits)) return ids
    const byTitle = new Map(skills.filter(w => w.wiki).map(w => [w.wiki, w.id]))
    const byName = new Map()
    for (const w of skills) {
      for (const n of new Set([w.nameJa, w.nameZh, ...w.aliases].filter(Boolean))) {
        byName.set(n, byName.has(n) ? null : w.id)
      }
    }
    for (const edit of saved.edits) {
      if (!needed.has(edit?.id)) continue
      const id = byTitle.get(edit.wiki) || byName.get(edit.nameJa) || byName.get(edit.nameZh)
      if (id) ids.set(edit.id, id)
    }
  } catch { /* Missing or damaged v18 cache cannot invalidate local favorites. */ }
  return ids
}
