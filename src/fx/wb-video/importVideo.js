import { Capacitor, registerPlugin } from '@capacitor/core'
import { onMounted, onBeforeUnmount, reactive, ref, shallowReactive, shallowRef } from 'vue'
import { inspectVideo, probe } from './validate.js'
import { asCatalog, episodeNumber } from './catalog.js'
import { readLink } from './links.js'

const native = Capacitor.getPlatform()==='android' && Capacitor.isPluginAvailable('WotaVideo')
  ? registerPlugin('WotaVideo') : null
let serial = Date.now()
const blank = () => ({text:'',open:false,busy:false,progress:null,message:'',error:'',sent:false,start:0})
const aborted = () => new DOMException('已取消','AbortError')
export const discard = url => { if (url?.startsWith('blob:')) URL.revokeObjectURL(url) }

export function useVideoImport(replace) {
  const states = reactive({A:blank(),B:blank()})
  const installed = ref(null)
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
  const support = () => native?.support().then(r=>{installed.value=r.installed}).catch(()=>{})
  onMounted(async () => {
    if (!native) return
    support()
    window.addEventListener('focus',support)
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
    if (s.open) support()
  }

  function edit(slot) {
    failed[slot]=null
    Object.assign(states[slot],{sent:false,error:'',message:'',start:0})
  }

  function platformLabel(slot) {
    if (!native) return ''
    try { return readLink(states[slot].text).platform } catch { return '' }
  }

  async function send(slot) {
    const s=states[slot]
    if (!native || s.busy) return
    s.error=''
    try {
      const link=readLink(s.text)
      const original=s.text
      await native.send({url:link.url})
      if (disposed || original!==s.text || !s.open) return
      s.start=link.start
      s.sent=true
      s.message='下载完成后，选取刚保存的视频导入 '+slot+' 栏'
    } catch (e) {
      if(e.code==='MISSING') installed.value=false
      s.error=e.message
    }
  }

  async function load(slot,mode='link',file=null) {
    const s=states[slot]
    cancel(slot)
    const episode=mode==='episode'?file:null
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
    Object.assign(s,{busy:true,error:'',progress:null,message:mode==='pick'?'选择下载结果…':'正在解析…'})
    const timer=job.usesNative && mode!=='pick' ? setTimeout(()=>{
      if (running.get(slot)!==job) return
      cancel(slot)
      failed[slot]=episode
      s.error='导入超时，请重试或用下载器选择较低画质'
    }, 300000) : null
    let candidate='',name='',start=0,source=null
    try {
      if (mode==='local') {
        name=file.name
        source=file
      } else {
        const link=mode==='pick' ? null : readLink(s.text)
        if (native && link?.platform) s.message='正在解析 '+link.platform+'…'
        start=link?.start || (mode==='pick' ? s.start : 0)
        if (episode && episode.index===episode.book.selected) start=episode.book.start || start
        if (native) {
          const result = mode==='pick' ? await native.pick({id}) : await native.resolve({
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
      if (!signal.aborted && running.get(slot)===job && e.code!=='CANCELLED') {
        failed[slot]=episode
        if (mode!=='local') s.open=true
        s.error=e.message || '导入未完成，请重试'
      }
    } finally {
      clearTimeout(timer)
      discard(candidate)
      if (job.usesNative) native.release({id}).catch(()=>{})
      if (running.get(slot)===job) {
        running.delete(slot)
        pending[slot]=null
        Object.assign(s,{busy:false,progress:null,message:s.sent?'下载完成后选取视频导入 '+slot+' 栏':''})
      }
    }
  }

  function stopAll(){closeCatalog();cancel('A');cancel('B')}
  onBeforeUnmount(()=>{
    disposed=true
    stopAll()
    subscription?.remove()
    window.removeEventListener('focus',support)
  })
  return {states,installed,android:!!native,toggle,edit,load,send,platformLabel,stopAll,
    recent,sheet,current,pending,failed,browse,choose,switchBy,closeCatalog,cancel}
}
