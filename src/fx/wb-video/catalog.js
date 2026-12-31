import { readLink } from './links.js'

export const episodeNumber = row => 'P' + String(row.number).padStart(2,'0')
export function clock(seconds) {
  if (!(seconds>0)) return ''
  return [Math.floor(seconds/3600)||null,Math.floor(seconds/60)%60,seconds%60]
    .filter(v=>v!=null).map(v=>String(v).padStart(2,'0')).join(':')
}

function coverUrl(value,origin) {
  if (!value) return ''
  try {
    const {url,host}=readLink(value)
    // Keep thumbnails on the source site or its image CDN. No account data or remote HTML.
    if (!(host===origin || /(^|\.)(hdslb\.com|biliimg\.com|bilibili\.com|ytimg\.com|cdninstagram\.com|twimg\.com)$/.test(host))) return ''
    if (/\.(mp4|webm|mov|m3u8|mpd|m4v)($|[?#])/i.test(url)) return ''
    return url
  } catch { return '' }
}

export function asCatalog(data,link) {
  if (!Array.isArray(data?.items)) throw Error('无法读取目录')
  let selected=-1
  const rows=[]
  for (const [i,row] of data.items.slice(0,500).entries()) {
    if (!row?.url || !Number.isInteger(row.number) || row.number<1) continue
    let dest
    try { dest=readLink(row.url) } catch { continue }
    if (/\.(jpg|jpeg|webp|png|gif|avif|mp3|wav|m4a|flac|pdf|zip)($|[?#])/i.test(dest.url)) continue
    if (i===data.selected) selected=rows.length
    rows.push({
      index:rows.length,number:row.number,title:String(row.title||'第 '+row.number+' 集'),
      duration:Math.max(0,Math.floor(row.duration||0)),url:dest.url,cid:row.cid||'',
      cover:coverUrl(row.cover,link.host)
    })
  }
  if (!rows.length) throw Error('这个合集没有可导入的视频')
  return {
    source:link.url,title:data.title||'视频合集',kind:data.kind,platform:link.platform||link.host,
    rows,selected,start:link.start,partial:!!data.partial || data.items.length>500
  }
}
