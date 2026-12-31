import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { WAZA } from '../../src/data/waza.js'
import { CHAPTERS, SOURCES, CORRECTIONS } from '../../src/data/wiki/entries.js'
import { favoriteRedirects } from '../../src/data/wiki/catalog.js'

const data = await readFile(new URL('../../data/wiki-raw.jsonl', import.meta.url), 'utf8')
const expected = new Set(data.trim().split('\n').map(line => JSON.parse(line).title))
assert.equal(expected.size, 616)
for (const name of [
  '二羽蝶', '二羽劍〈二羽剑〉', '二羽槍〈二羽枪〉', '二羽亡靈桜〈二羽亡灵樱〉',
  '二羽の紋章〈二羽纹章〉', '二羽桜花落〈二羽樱花落〉', '紅〈红〉',
  '重構時間壓縮〈重构时间压缩〉', '最后之剑', '無銘〈无铭〉',
]) expected.add(name)
const titles = WAZA.map(w => w.wiki).filter(Boolean)
assert.deepEqual(new Set(titles), expected)
assert.equal(titles.length, 626)
const ids = new Set(WAZA.map(w => w.id))
const skills = new Map(WAZA.map(w => [w.nameJa, w]))
assert.equal(skills.size, WAZA.length)
assert.equal(ids.size, WAZA.length)
assert.equal(new Map(CHAPTERS).size, CHAPTERS.length)
for (const [id] of [...CHAPTERS, ...CORRECTIONS]) assert.ok(ids.has(id), id)
const sources = new Set()
for (const [name, edition, id] of SOURCES) {
  assert.ok(!id || /^(?:BV[0-9A-Za-z]{10}|[\w-]{11})$/.test(id), id)
  assert.ok(name && typeof edition === 'string')
  sources.add(name)
}
assert.equal(sources.size, 17)
for (const w of WAZA) {
  assert.ok(w.searchText.includes(w.nameJa.normalize('NFKC').toLowerCase()))
  assert.ok(!w.related || expected.has(w.related))
  if (w.id.startsWith('ref19-')) assert.ok(!w.wiki && (w.clips.length || w.related))
  const seen = new Set()
  for (const c of w.clips) {
    assert.match(c.time, /^\d{2}:[0-5]\d$/)
    const key = [c.source, c.edition, c.time].join('|')
    assert.ok(!seen.has(key), w.nameJa + key)
    seen.add(key)
    if (c.url) {
      const url = new URL(c.url)
      assert.ok(['https://www.bilibili.com', 'https://youtu.be'].includes(url.origin))
      const [m, s] = c.time.split(':').map(Number)
      assert.equal(Number(url.searchParams.get('t')), 60 * m + s)
    }
  }
}
const segments = WAZA.filter(w => !w.wiki && w.clips.length)
assert.equal(segments.length, 413)
assert.equal(WAZA.filter(w => w.clips.length).length, 638)
assert.equal(WAZA.flatMap(w => w.clips).length, 963)
assert.equal(WAZA.filter(w => w.searchText.includes('影夜')).length, 52)
const lilith = skills.get('谐谑のリリス')
assert.equal(lilith.id, 'clip-kage-lilith')
assert.ok(lilith.searchText.includes('谐谑之莉莉丝'))
for (const [name, time] of [['谐谑のリリス','03:33'], ['始祖莉莉丝','03:33'], ['鏡之莉莉丝','03:43'], ['羽之莉莉丝','03:43']]) {
  const skill = skills.get(name)
  assert.equal(skill.wiki, null)
  assert.equal(skill.clips[0].time, time)
  assert.ok(skill.clips[0].source.startsWith('影夜'))
}
assert.notEqual(skills.get('紅').id, skills.get('红').id)
assert.ok(!skills.get('G=D').aliases.includes('ペリカン'))
assert.ok(!skills.has('AKB豚'))
assert.ok(skills.get('ゆーと式ムラマサ').aliases.includes('アケカス式ムラマサ'))
for (const name of ['CieL', 'CielA', '青雀', '青雀黑']) {
  assert.ok(skills.get(name).clips.some(c => c.source.includes('U-Na')))
}
const oldClip = 'clip-222-始祖莉莉丝'
const storage = {
  'wota:wiki:v1': JSON.stringify({ edits: [
    {id: oldClip, nameJa: '始祖莉莉丝', wiki: null},
    {id: 'page-1', wiki: '二羽蝶'},
    {id: 'page-2', nameZh: '烈剑'},
  ] }),
  'wota:collections:v1': JSON.stringify({ collections: [{id:'fav', name:'喜爱技', items:[
    { wazaId:oldClip, status:'learned' }, { wazaId:'page-1', status:'learned' },
    { wazaId:'w6r6cwn', status:'proficient' }, { wazaId:'w1i7vffb', status:'unlearned' },
  ]}] }),
}
globalThis.localStorage = {getItem: k => storage[k]}
const { collections } = await import('../../src/composables/useCollections.js')
assert.deepEqual(collections[0].items.map(i => [i.wazaId, i.status]), [
  [skills.get('始祖莉莉丝').id, 'learned'], [skills.get('二羽蝶').id, 'learned'], ['w1i7vffb', 'proficient'],
])
assert.ok(!favoriteRedirects(WAZA, ['page-2']).has('page-2'))
storage['wota:wiki:v1'] = '{bad'
assert.ok(!favoriteRedirects(WAZA, [oldClip]).has(oldClip))
console.log('PASS offline Wiki, all 626 titles, 413 segment-only skills, 963 timestamps, legacy progress')
