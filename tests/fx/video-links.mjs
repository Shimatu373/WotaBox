import assert from 'node:assert/strict'
import { inspectVideo } from '../../src/fx/wb-video/validate.js'
import { readLink } from '../../src/fx/wb-video/links.js'

assert.deepEqual(readLink('【示范】（https://b23.tv/Abc?t=1m5s）复制链接'), {
  host:'b23.tv', url:'https://b23.tv/Abc?t=1m5s', start:65, platform:'B 站'
})
assert.equal(readLink('BV1abcdefghJ').url,'https://www.bilibili.com/video/BV1abcdefghJ')
assert.equal(readLink('http://www.bilibili.com/video/BV1abcdefghJ?p=3&t=8.5').start,8.5)
assert.equal(readLink('b23.tv/test').url,'https://b23.tv/test')
assert.equal(readLink('复制 https://media.example.org/1.mp4#t=15。 https://example.org/2.mp4').start,15)
assert.equal(readLink('https://www.youtube.com/watch?v=uid&t=60').platform,'YouTube')
assert.equal(readLink('https://v.douyin.com/abc/').platform,'抖音')
assert.equal(readLink('https://notyoutube.com/f.mp4').platform,'')
assert.equal(readLink('https://video.example.org/a.mp4?t=-5').start,0)
for (const bad of ['','not a link','javascript:alert(1)','file:///tmp/file.mp4','http://example.org',
  'https://u:secret@example.com','https://127.0.0.1/v','https://0x7f000001/','https://10.5.6.1/',
  'https://[::1]/','https://localhost/','https://foo.local/','https://100.64.1.1/',
  'https://example.com:444/','https://example.com/'+'a'.repeat(8192)]) {
  assert.throws(()=>readLink(bad))
}
console.log('PASS video link extraction, time offsets and invalid inputs')
for(const [host,platform] of Object.entries({
  'v.kuaishou.com':'快手','www.xiaohongshu.com':'小红书','xhslink.com':'小红书','m.weibo.cn':'微博',
  't.co':'X','x.com':'X','instagram.com':'Instagram','www.tiktok.com':'TikTok','fb.watch':'Facebook','vimeo.com':'Vimeo'
})) {
  assert.equal(readLink(host+'/post').platform,platform)
  assert.equal(readLink('复制 http://'+host+'/post').url,'https://'+host+'/post')
}
const box=(tag,...chunks)=>{
  const size=8+chunks.reduce((n,chunk)=>n+chunk.size,0)
  return new Blob([new Uint8Array([0,0,size>>8,size&255]),tag,...chunks])
}
const track=type=>box('trak',box('mdia',box('hdlr',new Blob([new Uint8Array(8),type]))))
const movie=(...types)=>new Blob([box('ftyp'),box('mdat',new Blob(['vide'])),box('moov',...types.map(track))])
await inspectVideo(movie('soun','vide'))
await assert.rejects(inspectVideo(movie('soun')))
await assert.rejects(inspectVideo(movie('pict')))
await assert.rejects(inspectVideo(movie('vide').slice(0,18)))
await assert.rejects(inspectVideo(new Blob(['ID3 art vide'])))
console.log('PASS platform names, timed video track checks and malformed size checks')

import { asCatalog, episodeNumber, clock } from '../../src/fx/wb-video/catalog.js'
const link=readLink('https://www.bilibili.com/video/BV1abcdefghJ?p=3&t=75')
const catalog=asCatalog({selected:2,items:[
  {number:1,url:'https://example.org/a.jpg'},
  {number:2,url:'https://example.org/2.mp4',cover:'https://127.0.0.1/test.jpg'},
  {number:3,url:'https://example.org/3.mp4',cover:'https://i0.hdslb.com/x.jpg'},
  {number:4,url:'file:///bogus.mp4'}
]},link)
assert.equal(catalog.rows.length,2)
assert.equal(catalog.start,75)
assert.equal(catalog.selected,1)
assert.equal(episodeNumber(catalog.rows[1]),'P03')
assert.equal(catalog.rows[0].cover,'')
assert.equal(catalog.rows[1].cover,'https://i0.hdslb.com/x.jpg')
assert.equal(clock(3670),'01:01:10')
assert.equal(clock(120),'02:00')
assert.throws(()=>asCatalog({items:[{number:1,url:'https://example.org/audio.mp3'}]},link))
console.log('PASS collection selection after filtering, play offsets, cover hosts and clock')
