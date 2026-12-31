// Some music files have MP4 headers, MP4 extensions and cover artwork.
// ISO BMFF declares the kind of each timed track in mdia/hdlr.
export const NO_VIDEO = '没有检测到可播放的视频画面，请选择视频文件'
const bytes = async (blob, off, count) => new Uint8Array(await blob.slice(off,off+count).arrayBuffer())
const ascii = (b, p, n) => String.fromCharCode(...b.subarray(p,p+n))
const u32 = (b, p) => new DataView(b.buffer,b.byteOffset,b.byteLength).getUint32(p)

export async function inspectVideo(blob, signal) {
  if (!blob?.size) throw Error(NO_VIDEO)
  const head = await bytes(blob,0,96)
  const start = ascii(head,0,head.length).trimStart()
  if (/^(?:ID3|OggS\x00.*OpusHead|fLaC|%PDF|GIF8|PK\x03\x04|\x89PNG|\xff\xd8\xff|<!doctype|<html|<svg|<\?xml|#EXTM3U)/i.test(start) ||
      (ascii(head,0,4)==='RIFF' && ['WAVE','WEBP'].includes(ascii(head,8,4)))) throw Error(NO_VIDEO)
  if (!['ftyp','moov','free','wide','mdat'].includes(ascii(head,4,4))) return

  // Jump over mdat by its declared size. Never buffer the whole video in JS.
  let budget=256
  async function findHandler(first,last,depth) {
    for (let at=first;at+8<=last;){
      if (signal?.aborted) throw new DOMException('已取消','AbortError')
      if (--budget<0) throw Error('视频文件结构异常')
      const h=await bytes(blob,at,16)
      const kind=ascii(h,4,4)
      let size=u32(h,0), offset=8
      if (size===1) {
        if (h.length<16) throw Error(NO_VIDEO)
        size=u32(h,8)*4294967296+u32(h,12)
        offset=16
      } else if (size===0) size=last-at
      if (!Number.isSafeInteger(size) || size<offset || size>last-at) throw Error('视频文件不完整或已损坏')
      const begin=at+offset
      if (depth===3 && kind==='hdlr' && size>=offset+12) {
        return ascii(await bytes(blob,begin+8,4),0,4)==='vide'
      }
      if (kind===['moov','trak','mdia'][depth] && await findHandler(begin,at+size,depth+1)) return true
      at+=size
    }
    return false
  }
  if (!await findHandler(0,blob.size,0)) throw Error(NO_VIDEO)
}

// Check the first decoded image and an interior seek before replacing either slot.
export function probe(url,signal) {
  if (signal.aborted) return Promise.reject(new DOMException('已取消','AbortError'))
  return new Promise((resolve,reject)=>{
    const video=document.createElement('video')
    const timer=setTimeout(()=>finish(Error('读取视频超时，请重试或选择本地视频')),25000)
    const stop=()=>finish(new DOMException('已取消','AbortError'))
    const ready=()=>video.readyState>=2 && video.videoWidth>0 && video.videoHeight>0 &&
      Number.isFinite(video.duration) && video.duration>0
    function finish(error) {
      clearTimeout(timer)
      signal.removeEventListener('abort',stop)
      const duration=video.duration
      video.onloadeddata=video.onerror=video.onseeked=null
      video.removeAttribute('src')
      video.load()
      if (error) reject(error)
      else resolve(duration)
    }
    video.muted=true
    video.playsInline=true
    video.preload='auto'
    video.onerror=()=>finish(Error('未检测到可解码的视频，请检查文件或换用 H.264 MP4'))
    video.onloadeddata=()=>{
      if (!ready()) return finish(Error(NO_VIDEO))
      const target=video.duration*0.45
      video.onseeked=()=>finish(ready() && Math.abs(video.currentTime-target)<0.2
        ? null : Error('视频无法定位，可能已损坏，请重新选取'))
      try {video.currentTime=target} catch {finish(Error('视频无法定位，请换用其他文件'))}
    }
    signal.addEventListener('abort',stop,{once:true})
    video.src=url
    video.load()
  })
}
