import { Capacitor, registerPlugin } from '@capacitor/core'
import { onMounted, onBeforeUnmount, reactive, shallowReactive, shallowRef } from 'vue'
import { inspectVideo, probe } from './validate.js'
import { asCatalog, episodeNumber } from './catalog.js'
import { readLink } from './links.js'

const native = Capacitor.getPlatform()==='android' && Capacitor.isPluginAvailable('WotaVideo')
  ? registerPlugin('WotaVideo') : null
let serial = Date.now()
const blank = () => ({text:'',open:false,busy:false,progress:null,message:'',error:''})
const aborted = () => new DOMException('已取消','AbortError')
export const discard = url => { if (url?.startsWith('blob:')) URL.revokeObjectURL(url) }

export function useVideoImport(replace) {
  const states = reactive({A:blank(),B:blank()})
  // Session-only: never persist private share URLs, titles, thumbnails or media.
  const recent=shallowRef([])
  const sheet=shallowRef(null)
  const current=shallowReactive({A:null,B:null})
  const pending=shallowReactive({A:null,B:null})
  const failed=shallowReactive({A:null,B:null})
  const running = new Map()

  function browse(book,index=book.selected) {
    recent.value=[book,...recent.value.filter(c=>c.source!==book.source)].slice(0,4)
    sheet.value={book,index}
  }
  function choose(slot,book,index) {
    if (states[slot].busy || !book.rows[index]) return
    return load(slot,'episode',{book,index,row:book.rows[index]})
  }
  function closeCatalog() { sheet.value=null }
  function switchBy(slot,delta) {
    const active=current[slot]
    if (active) return choose(slot,active.book,active.index+delta)
  }

  let subscription, disposed = false
  onMounted(async () => {
    if (!native) return
    try {
      subscription = await native.addListener('progress',e=>{
        const slot = e.id?.[0]
        if (running.get(slot)?.id!==e.id || !states[slot]) return
        const s=states[slot]
        s.progress = e.total>0 ? Math.min(1,e.bytes/e.total) : null
        s.message = '正在导入 ' + (e.bytes/1048576).toFixed(1) + ' MB' +
          (s.progress==null ? '' : '　' + Math.floor(s.progress*100)+'%')
      })
      if (disposed) subscription.remove()
    } catch { /* Older bridges can still return a finished transfer. */ }
  })

  function cancel(slot) {
    const job=running.get(slot)
    if (!job) return
    running.delete(slot)
    pending[slot]=null
    job.controller.abort()
    if (native && job.usesNative) native.cancel({id:job.id}).catch(()=>{})
    Object.assign(states[slot],{busy:false,progress:null,message:'',error:''})
  }

  function toggle(slot) {
    const s=states[slot]
    if (s.open) cancel(slot)
    s.open=!s.open
    s.error=''
  }

  function edit(slot) {
    failed[slot]=null
    Object.assign(states[slot],{error:'',message:''})
  }

  function platformLabel(slot) {
    if (!native) return ''
    try { return readLink(states[slot].text).platform } catch { return '' }
  }

  // The Android picker works with an empty link. Only bind a file to a
  // catalog row when the user explicitly asks to recover that episode.
  function pickResult(slot, episode=null) {
    if (!native || states[slot].busy) return
    return load(slot,'pick',episode)
  }

  async function load(slot,mode='link',file=null) {
    const s=states[slot]
    cancel(slot)
    const picking=mode==='pick'
    const episode=mode==='episode' || picking ? file : null
    const previousError=s.error
    failed[slot]=null
    pending[slot]=episode
    if (episode) {
      s.text=episode.row.url
      s.open=false
      edit(slot)
    }
    const id=slot+'-'+(++serial)
    const controller=new AbortController()
    const signal=controller.signal
    const job={id,controller,usesNative:!!native && mode!=='local'}
    running.set(slot,job)
    if (mode==='local') s.open=false
    Object.assign(s,{busy:true,error:'',progress:null,message:picking?'选择下载结果…':'正在解析…'})
    const timer=job.usesNative && !picking ? setTimeout(()=>{
      if (running.get(slot)!==job) return
      cancel(slot)
      failed[slot]=episode
      s.error='导入超时，请重试或选取已下载的视频'
    }, 300000) : null
    let candidate='',name='',start=0,source=null
    try {
      if (mode==='local') {
        name=file.name
        source=file
      } else {
        const link=picking ? null : readLink(s.text)
        if (native && link?.platform) s.message='正在解析 '+link.platform+'…'
        start=link?.start || 0
        if (picking && s.text.trim()) {
          // A pasted timestamp is optional. No URL is sent to the picker.
          try { start=readLink(s.text).start } catch { /* a local file needs no URL */ }
        }
        if (episode && episode.index===episode.book.selected) start=episode.book.start || start
        if (native) {
          const result = picking ? await native.pick({id}) : await native.resolve({
            id,url:link.url,episode:!!episode,cid:episode?.row.cid||''
          })
          if (signal.aborted) throw aborted()
          if (result.catalog) {
            const book=asCatalog(result.catalog,link)
            s.open=false
            browse(book)
            return
          }
          name=episode ? episodeNumber(episode.row)+'  '+episode.row.title : result.name
          s.message='正在读取视频…'
          // A local blob provides seekable playback without base64 or network range requests.
          const local=Capacitor.convertFileSrc(result.path)
          const res=await fetch(local,{signal,cache:'no-store'})
          if (!res.ok) throw Error('临时视频读取失败，请重新导入')
          const blob=await res.blob()
          if (result.bytes && blob.size!==result.bytes) throw Error('视频未完整读取，请重试')
          source=blob.slice(0,blob.size,result.type)
        } else {
          candidate=link.url
          name=link.host
        }
      }
      if (signal.aborted) throw aborted()
      s.message='检查视频轨道和画面…'
      if (source) {
        await inspectVideo(source,signal)
        if (signal.aborted) throw aborted()
        candidate=URL.createObjectURL(source)
      }
      const duration=await probe(candidate,signal)
      if (signal.aborted) throw aborted()
      replace(slot,{name,url:candidate,duration,start:start<duration ? start : 0})
      candidate=''
      current[slot]=episode
      Object.assign(s,blank())
    } catch (e) {
      if (!signal.aborted && running.get(slot)===job) {
        failed[slot]=episode
        if (mode!=='local' && !episode) s.open=true
        s.error=e.code==='CANCELLED' ? previousError : e.message || '导入未完成，请重试'
      }
    } finally {
      clearTimeout(timer)
      discard(candidate)
      if (job.usesNative) native.release({id}).catch(()=>{})
      if (running.get(slot)===job) {
        running.delete(slot)
        pending[slot]=null
        Object.assign(s,{busy:false,progress:null,message:''})
      }
    }
  }

  function stopAll(){closeCatalog();cancel('A');cancel('B')}
  onBeforeUnmount(()=>{
    disposed=true
    stopAll()
    subscription?.remove()
  })
  return {states,android:!!native,toggle,edit,load,pickResult,platformLabel,stopAll,
    recent,sheet,current,pending,failed,browse,choose,switchBy,closeCatalog,cancel}
}
