<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { clock, episodeNumber } from '../fx/wb-video/catalog.js'

const props=defineProps({
  book:{type:Object,required:true}, focusIndex:Number, current:Object, pending:Object, failed:Object, states:Object
})
const emit=defineEmits(['choose','pick-result','close','cancel'])
const dialog=ref(null)
const scroller=ref(null)
const search=ref('')
const jump=ref('')
const jumpError=ref('')
const focused=ref(props.focusIndex)
const closing=ref(false)
const filtered=computed(()=>{
  const q=search.value.trim().normalize('NFKC').toLowerCase()
  if (!q) return props.book.rows
  if (/^p?\d+$/.test(q)) return props.book.rows.filter(row=>row.number===Number(q.replace(/^p/,'')))
  return props.book.rows.filter(row=>row.title.normalize('NFKC').toLowerCase().includes(q))
})
const errors=computed(()=>['A','B'].filter(slot=>props.failed[slot]?.book===props.book && props.states[slot].error))
function isRow(map,slot,row) {
  const match=map[slot]
  return match?.book.source===props.book.source && match.row.url===row.url && match.row.number===row.number
}
function pick(slot,row) {
  if (props.states[slot].busy) return
  focused.value=row.index
  emit('choose',slot,props.book,row.index)
}
function center() {
  const row=scroller.value?.querySelector('[data-index="'+focused.value+'"]')
  if (row) row.scrollIntoView({block:'center',behavior:'instant'})
}
async function locate() {
  const index=props.book.rows.findIndex(row=>row.number===Number(jump.value))
  if (index<0) { jumpError.value='当前目录没有这一集'; return }
  search.value=''
  jumpError.value=''
  focused.value=index
  document.activeElement?.blur()
  await nextTick()
  center()
}
let timer
function dismiss() {
  if (closing.value) return
  closing.value=true
  timer=setTimeout(()=>emit('close'),matchMedia('(prefers-reduced-motion: reduce)').matches?0:145)
}
function backdrop(event) {
  if (event.target!==dialog.value) return
  const r=dialog.value.getBoundingClientRect()
  if (event.clientY<r.top || event.clientX<r.left || event.clientX>r.right) dismiss()
}
onMounted(()=>{
  document.documentElement.classList.add('wb-catalog-open')
  dialog.value.showModal()
  nextTick(center)
})
onBeforeUnmount(()=>{
  clearTimeout(timer)
  dialog.value?.close()
  document.documentElement.classList.remove('wb-catalog-open')
})
</script>

<template>
  <Teleport to="body">
    <dialog class="catalog-sheet" ref="dialog" :class="{closing}" aria-labelledby="catalog-heading"
      @click="backdrop" @cancel.prevent="dismiss">
      <header>
        <div class="identity">
          <div class="summary">
            <svg viewBox="0 0 24 20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path d="M5 2h14M3 6h18M1 10h11m-11 5h11"/><path d="M16 9l7 5-7 5z" fill="#ffab51" stroke="none"/>
            </svg>
            {{ book.platform }} <span>{{ book.partial?'已获取':'共' }} {{ book.rows.length }} 集</span>
          </div>
          <h2 id="catalog-heading">{{ book.title }}</h2>
        </div>
        <button class="done" type="button" @click="dismiss">完成</button>
      </header>
      <div class="tools">
        <label class="query">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>
          </svg>
          <input type="search" v-model="search" placeholder="搜索分集名称" aria-label="搜索分集名称" @input="jumpError='';scroller.scrollTop=0">
        </label>
        <form class="jump" @submit.prevent="locate">
          <input v-model="jump" maxlength="6" type="text" inputmode="numeric" placeholder="集数" aria-label="分集序号" @input="jumpError=''">
          <button type="submit" :disabled="!jump">跳转</button>
        </form>
      </div>
      <div v-if="jumpError || errors.length || book.partial" class="notices" role="status">
        <p v-if="jumpError">{{ jumpError }}</p>
        <p v-for="slot in errors" :key="slot" class="episode-error">
          <span>{{ slot }} 栏 {{ episodeNumber(failed[slot].row) }}　{{ states[slot].error }}</span>
          <button type="button" class="pick-result" :data-slot="slot"
            :aria-label="'为'+slot+'栏'+episodeNumber(failed[slot].row)+'选取下载结果'"
            @click="emit('pick-result',slot,failed[slot])">选取下载结果</button>
        </p>
        <span v-if="book.partial">仅显示已读取的分集，可单独粘贴其他分集链接。</span>
      </div>
      <div ref="scroller" class="episode-list">
        <div v-for="row in filtered" :key="row.index" class="episode" :class="{focused:row.index===focused}" :data-index="row.index">
          <div class="thumb">
            <svg width="23" height="18" viewBox="0 0 24 18" fill="none" aria-hidden="true">
              <path d="M2 14 9 3h4L6 14z" fill="#dd9046"/><path d="M11 14 18 3h4l-7 11z" fill="#5fbdff"/>
            </svg>
            <img v-if="row.cover" :src="row.cover" alt="" referrerpolicy="no-referrer" loading="lazy" decoding="async" @error="$event.target.hidden=true">
          </div>
          <div class="episode-info">
            <div class="episode-meta"><b>{{ episodeNumber(row) }}</b><time v-if="row.duration">{{ clock(row.duration) }}</time></div>
            <div class="episode-name">{{ row.title }}</div>
          </div>
          <button type="button" v-for="slot in ['A','B']" :key="slot" class="assign" :data-slot="slot"
            :aria-label="'将'+episodeNumber(row)+'导入'+slot+'栏'" :aria-pressed="isRow(current,slot,row)"
            :disabled="states[slot].busy" @click="pick(slot,row)">
            <span v-if="isRow(pending,slot,row)" class="spinner"></span>
            <template v-else>{{ slot }}<span v-if="isRow(current,slot,row)" class="check">✓</span></template>
          </button>
        </div>
        <div class="empty" v-if="!filtered.length">没有匹配的分集<button type="button" @click="search=''">清空搜索</button></div>
      </div>
      <footer aria-live="polite">
        <div v-for="slot in ['A','B']" :key="slot" class="status" :data-slot="slot">
          <b>{{ slot }}</b>
          <span v-if="states[slot].busy">{{ states[slot].message }}</span>
          <span v-else-if="current[slot]">{{ episodeNumber(current[slot].row) }} {{ current[slot].row.title }}</span>
          <span v-else>选择分集</span>
          <button v-if="states[slot].busy" type="button" @click="emit('cancel',slot)">取消</button>
        </div>
      </footer>
    </dialog>
  </Teleport>
</template>

<style scoped>
:global(html.wb-catalog-open){overflow:hidden}
.catalog-sheet{box-sizing:border-box;position:fixed;inset:auto 0 0;margin:0 auto;width:min(100%,660px);max-width:100%;
  height:min(82dvh,790px);max-height:calc(100dvh - env(safe-area-inset-top) - 8px);padding:0;
  background:#0b0c10;border:1px solid #252932;border-bottom:0;border-radius:22px 22px 0 0;color:#f3f5fa;
  overscroll-behavior:contain;overflow:hidden;font-family:var(--wb-type,sans-serif);font-size:14px;color-scheme:dark;--inset:16px}
.catalog-sheet[open]{display:flex;flex-direction:column;animation:rise .26s cubic-bezier(.16,.88,.26,1)}
.catalog-sheet::backdrop{background:#000b;backdrop-filter:blur(4px)}
.catalog-sheet[open].closing{animation:drop .15s ease-in both}
@keyframes rise{from{transform:translateY(60%);opacity:0}}
@keyframes drop{to{transform:translateY(25%);opacity:0}}
.catalog-sheet button,.catalog-sheet input{font:inherit;color:inherit;background:none;min-width:0;margin:0;border:0}
.catalog-sheet button{cursor:pointer;touch-action:manipulation;transition:transform .17s ease-out,background .17s ease-out}
.catalog-sheet button:active{transform:scale(.91)}
.catalog-sheet input{outline:none;padding:0;box-shadow:none;width:100%;height:100%;font-size:15px}
.catalog-sheet header{display:flex;align-items:center;gap:14px;padding:20px var(--inset) 14px}
.identity{min-width:0;flex:1}
.summary{display:flex;align-items:center;gap:7px;color:#75ceff;font-size:13px}
.summary span{padding-left:6px;color:#a6aebf}
.summary svg{width:20px}
.catalog-sheet h2{color:#f5f6fb;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin:5px 0 0;font-size:20px;line-height:1.35}
.catalog-sheet .done{font-weight:700;font-size:14px;color:#121317;border-radius:12px 12px 12px 4px;padding:0 16px;height:40px;background:#f3f5fb}
.tools{display:flex;gap:9px;padding:0 var(--inset) 10px}
.query,.jump{display:flex;align-items:center;height:40px;box-sizing:border-box;background:#17191f;border-radius:12px;border:1px solid #252933;color:#e3e7ed}
.query{min-width:0;flex:1;padding:0 10px;gap:7px}
.query svg{color:#93a1b3;flex:none}
.jump{width:104px}
.jump input{text-align:center}
.query:focus-within,.jump:focus-within{border-color:#4bc5ff}
.jump button{flex:none;padding:0 10px;height:100%;color:#78cdff}
.jump button:disabled{opacity:.55}
.notices{padding:0 var(--inset) 6px;font-size:12px;color:#c1c6d3;overflow-y:auto;max-height:18%}
.notices p{margin:0;color:#ffa390}
.episode-error{display:flex;align-items:center;gap:8px;justify-content:space-between}
.episode-error .pick-result{flex:none;padding:0 9px;min-height:36px;border-radius:9px;color:#8ed6ff;background:#172534}
.episode-list{min-height:0;overflow-y:auto;flex:1;overscroll-behavior:contain;padding:0 8px 8px;scroll-padding:14px;scrollbar-width:thin}
.episode{display:flex;align-items:center;gap:8px;min-height:68px;box-sizing:border-box;padding:9px 8px;border-bottom:1px solid #202229}
.episode.focused{background:#1b222d;border-radius:12px;box-shadow:inset 3px 0 #f6f7fa;border-color:transparent}
.thumb{position:relative;display:grid;place-items:center;flex:none;width:clamp(62px,19vw,108px);aspect-ratio:1.62;
  background:linear-gradient(125deg,#33271f 0%,#1e2027 47%,#122938);border-radius:8px;overflow:hidden}
.thumb img{position:absolute;width:100%;height:100%;object-fit:cover}
.episode-info{flex:1;min-width:0}
.episode-meta{display:flex;align-items:center;gap:10px;font-size:12px;color:#9da8ba;letter-spacing:.025em}
.episode-meta b{color:#dbdfeb;font-weight:600}
.episode-name{font-size:14px;margin-top:3px;line-height:1.35;overflow:hidden;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
[data-slot=A]{--ink:#ffab52;--wash:#332518}
[data-slot=B]{--ink:#52c6ff;--wash:#0e2c40}
.catalog-sheet .assign{position:relative;flex:none;width:clamp(39px,11vw,49px);height:42px;border-radius:11px 11px 11px 4px;background:var(--wash);color:var(--ink);font-size:17px;font-weight:700}
.catalog-sheet .assign[aria-pressed=true]{background:var(--ink);color:#09101a}
.assign:disabled{opacity:.67}
.check{position:absolute;font-size:10px;right:4px;bottom:2px}
.spinner{display:inline-block;width:14px;height:14px;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;animation:turn .65s linear infinite}
@keyframes turn{to{transform:rotate(360deg)}}
.empty{display:grid;justify-items:center;gap:14px;padding:32px 0;color:#abb0bd}
.empty button,.status button{height:36px;color:#7ad1ff}
.catalog-sheet footer{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;background:#101217;border-top:1px solid #242933;padding:8px var(--inset) calc(8px + env(safe-area-inset-bottom))}
.status{display:flex;gap:7px;align-items:center;height:36px;min-width:0;font-size:13px;color:#c4cbd7}
.status b{color:var(--ink);font-size:17px}
.status span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.status button{flex:none;padding:0 4px}
@media(max-height:500px){
  .catalog-sheet{height:96dvh}
  .catalog-sheet header{padding:6px var(--inset)}
  .identity{display:flex;align-items:center;gap:12px}
  .summary{white-space:nowrap;flex-shrink:0}
  .catalog-sheet h2{margin:0;font-size:16px}
  .catalog-sheet .done,.jump,.query{height:35px}
  .tools{padding-bottom:5px}
  .episode{min-height:54px;padding:6px 8px}
  .thumb{width:78px}
  .episode-info{display:flex;align-items:center;gap:14px}
  .episode-meta{flex-shrink:0}
  .catalog-sheet footer{padding-top:2px;padding-bottom:calc(2px + env(safe-area-inset-bottom))}
}
@media(prefers-reduced-motion:reduce){.catalog-sheet[open],.catalog-sheet[open].closing,.spinner{animation:none}}
</style>
