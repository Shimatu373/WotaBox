<script setup>
/**
 * 视频对比器。A、B 各自保留本地文件或解析完成的视频。
 *
 * 时间轴怎么设计的：
 *   - 每个视频有**自己的位置**（pos.A / pos.B），互不干扰
 *   - 顶部那条「联动时间轴」拖动时，两边**同时平移相同的量**，对齐关系不变
 *   - 要错开两个视频（两段录影起点不同），打开「分别微调」，各拖各的滑条
 *   - 分别微调的滑条平时收起，播放时自动隐藏（那时用不上）
 */
import { computed, onMounted, onBeforeUnmount, ref } from 'vue'
import { discard, useVideoImport } from '../fx/wb-video/importVideo.js'
import VideoCatalogSheet from './VideoCatalogSheet.vue'
import { createFollower, createVideoMixer } from '../fx/wb-video/playback.js'
import { episodeNumber } from '../fx/wb-video/catalog.js'
import CollapsibleCard from './CollapsibleCard.vue'

/** 常见帧率，探测失败时可以手动选 */
const FPS_PRESETS = [24, 25, 30, 50, 60, 120]

const A = ref(makeSlot('A'))
const B = ref(makeSlot('B'))

const rate = ref(1)
const playing = ref(false)
const showTrim = ref(false) // 「分别微调」是否展开
const measuring = ref(false)
/** 两个视频各自的位置（秒） */
const pos = ref({ A: 0, B: 0 })

function makeSlot(label) {
  return {
    label,
    name: '',
    url: '',
    fps: 30,
    fpsDetected: false,
    mirrorX: false,
    mirrorY: false,
    duration: 0,
  }
}

/** 两个 <video> 的 DOM 引用（普通对象即可，不需要响应式） */
const elStore = { A: null, B: null }
const mixer = createVideoMixer()
let clock, measurement, follow
let offset = 0
let generation = 0
/** 帧时间采样（用于自动探测帧率） */
const samples = { A: [], B: [] }

const primary = computed(() => A.value.url ? 'A' : 'B')
const stage = ref(null)
const {states: imports, installed, android, toggle, edit, load, send, platformLabel, stopAll,
  recent,sheet,current,pending,failed,browse,choose,switchBy,closeCatalog,cancel} = useVideoImport(replaceVideo)
const dur = computed(() => Math.max(A.value.duration || 0, B.value.duration || 0))
const bothLoaded = computed(() => Boolean(A.value.url && B.value.url))
/** B 比 A 晚多少（秒）。正数＝B 落后 A */
const diffSeconds = computed(() => pos.value.B - pos.value.A)
const diffFrames = computed(() => Math.round(diffSeconds.value * (A.value.fps || 30)))

const summary = computed(() => {
  const n = [A.value, B.value].filter((s) => s.url).length
  return n ? `${n} 个视频  ${rate.value}×` : '还没有载入视频'
})

/** 秒 → mm:ss.ff（ff 是帧号，方便对照动作） */
function fmt(t, fps) {
  if (!Number.isFinite(t) || t < 0) t = 0
  const m = Math.floor(t / 60)
  const s = Math.floor(t % 60)
  const f = Math.floor((t % 1) * (fps || 30))
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(f).padStart(2, '0')}`
}

function elOf(slot) {
  return elStore[slot] || null
}

function slotRef(slot) {
  return slot === 'A' ? A : B
}

/** 常见的 29.97 / 59.94 归到 30 / 60，避免帧步进出现 0.0333 这种怪数 */
function snapFps(raw) {
  if (!Number.isFinite(raw) || raw <= 1 || raw > 240) return null
  const near = FPS_PRESETS.find((p) => Math.abs(p - raw) < 1.2)
  return near || Math.round(raw)
}

/** 用 requestVideoFrameCallback 采样帧间隔，估算真实帧率 */
function startFpsProbe(slot) {
  const el = elOf(slot)
  if (!el || typeof el.requestVideoFrameCallback !== 'function') return
  const obj = slotRef(slot)

  const token = generation
  const source = obj.value.url
  const tick = (_, meta) => {
    if (token !== generation || !el.isConnected || obj.value.url !== source) return
    const arr = samples[slot]
    const prev = arr[arr.length - 1]
    if (prev !== undefined) {
      const d = meta.mediaTime - prev
      if (d > 0.0005 && d < 0.2) {
        arr.push(meta.mediaTime)
        if (arr.length > 24) arr.shift()
        const gaps = []
        for (let i = 1; i < arr.length; i++) gaps.push(arr[i] - arr[i - 1])
        gaps.sort((x, y) => x - y)
        const median = gaps[Math.floor(gaps.length / 2)]
        const fps = snapFps(median ? 1 / median : null)
        if (fps) {
          obj.value.fps = fps
          obj.value.fpsDetected = true
        }
      } else {
        samples[slot] = [meta.mediaTime]
      }
    } else {
      samples[slot] = [meta.mediaTime]
    }
    if (arr.length < 20 && !el.paused) el.requestVideoFrameCallback(tick)
  }
  el.requestVideoFrameCallback(tick)
}

function pickFile(slot, e) {
  const file = e.target.files?.[0]
  e.target.value = ''
  if (file) load(slot, 'local', file)
}

function replaceVideo(slot, {name, url, duration, start}) {
  pause()
  const obj = slotRef(slot)
  const previous = obj.value.url
  samples[slot] = []
  obj.value = { ...makeSlot(slot), name, url, duration }
  pos.value = { ...pos.value, [slot]: start }
  discard(previous)
}

function showCatalog(book,index) {
  pause()
  browse(book,index)
}

function showLink(slot) {
  toggle(slot)
  if (imports[slot].open) {
    pause()
    requestAnimationFrame(() => document.getElementById('video-link-'+slot)?.focus())
  }
}

function leave() {
  pause()
  stopAll()
}

function onVideoError(slot) {
  if (!slotRef(slot).value.url) return
  pause()
  const state = imports[slot]
  state.open = true
  state.error = '播放中断，请重新导入或换用本地 MP4 视频'
}

function onLoaded(slot) {
  const el = elOf(slot)
  if (!el || !slotRef(slot).value.url) return
  slotRef(slot).value.duration = el.duration || 0
  el.playbackRate = rate.value
  if (pos.value[slot]) seek(slot, pos.value[slot], { force: true })
}

/** 单独定位某一个视频 */
function seek(slot, t, { force = false } = {}) {
  const el = elOf(slot)
  const d = slotRef(slot).value.duration || Infinity
  const clamped = Math.max(0, Math.min(t, d))
  pos.value = { ...pos.value, [slot]: clamped }
  if (el && (force || Math.abs(el.currentTime - clamped) > 0.004)) el.currentTime = clamped
}

/** 两边同时平移 delta 秒（联动轴拖动 / 逐帧都走这里，对齐关系保持不变） */
function seekBoth(delta, { force = false } = {}) {
  for (const slot of ['A', 'B']) {
    if (slotRef(slot).value.url && elOf(slot)) seek(slot, pos.value[slot] + delta, { force })
  }
}

/* ---------------- 播放与同步 ---------------- */

function readPositions() {
  pos.value = {
    A: A.value.url ? elStore.A.currentTime : 0,
    B: B.value.url ? elStore.B.currentTime : 0,
  }
}

function tickSync() {
  if (!playing.value) return
  if (bothLoaded.value) follow(elStore.A, elStore.B, performance.now())
  readPositions()
}

function play() {
  if (measuring.value) pause()
  const slots = ['A', 'B'].filter(slot => slotRef(slot).value.url && elOf(slot))
  if (!slots.length || playing.value) return
  const token = ++generation
  mixer.prepare(slots.map(elOf))
  offset = pos.value.B - pos.value.A
  follow = createFollower(offset, rate.value)
  playing.value = true
  showTrim.value = false
  for (const slot of slots) {
    const el = elOf(slot)
    el.preservesPitch = true
    el.playbackRate = rate.value
    el.play().catch(() => {
      if (generation === token) onVideoError(slot)
    })
    if (!slotRef(slot).value.fpsDetected) startFpsProbe(slot)
  }
  // The decoder paints the video frames. Only update the time displays here.
  clock = setInterval(tickSync, 40)
}

function pause() {
  ++generation
  clearInterval(clock)
  clearTimeout(measurement)
  if (playing.value) readPositions()
  playing.value = false
  for (const el of Object.values(elStore)) {
    if (!el) continue
    el.pause()
    if (el.playbackRate !== rate.value) el.playbackRate = rate.value
  }
  if (measuring.value) {
    measuring.value = false
    for (const slot of ['A', 'B']) {
      if (slotRef(slot).value.url) seek(slot, pos.value[slot], { force: true })
    }
  }
}

function togglePlay() {
  if (playing.value) pause()
  else play()
}

/** 逐帧：先暂停，再两边各走 1/fps */
function step(frames) {
  pause()
  seekBoth(frames / (slotRef(primary.value).value.fps || 30), { force: true })
}

function setRate(v) {
  rate.value = v
  if (playing.value) follow = createFollower(offset, v)
  if (elStore.A) elStore.A.playbackRate = v
  if (elStore.B) elStore.B.playbackRate = v
}

/* ---------------- 时间轴 ---------------- */

/** 联动轴（以 A 的位置为准，拖动时两边同量平移） */
function onLinkedTime(e) {
  pause()
  const target = Number(e.target.value)
  seekBoth(target - pos.value[primary.value], { force: true })
}

/** 单视频滑条 */
function onTrimTime(slot, e) {
  pause()
  seek(slot, Number(e.target.value), { force: true })
}

function resetAlign() {
  pause()
  seek('B', pos.value.A, { force: true })
}

function setFps(slot, value) {
  const obj = slotRef(slot)
  obj.value.fps = Number(value) || 30
  obj.value.fpsDetected = false
}

/** 自动测量帧率：短暂播一下取帧间隔中位数，测完两个视频都停回原位 */
function measureFps(slot) {
  const el = elOf(slot)
  if (!el || !el.currentSrc) return
  if (typeof el.requestVideoFrameCallback !== 'function') return
  pause()
  const token = generation
  measuring.value = true
  samples[slot] = []
  mixer.prepare([el])
  startFpsProbe(slot)
  el.play().then(() => {
    if (generation === token) measurement = setTimeout(pause, 900)
  }).catch(() => {
    if (generation === token) pause()
  })
}

function bindVideo(slot, el) {
  if (elStore[slot] === el) return
  elStore[slot] = el
  mixer.retain(Object.values(elStore))
}

function toggleMirror(slot, axis) {
  const obj = slotRef(slot)
  const key = axis === 'x' ? 'mirrorX' : 'mirrorY'
  obj.value[key] = !obj.value[key]
}

onMounted(() => {
  stage.value.closest('[data-wb="video"]').addEventListener('wb-leave-video', leave)
  window.addEventListener('pagehide',leave)
})
onBeforeUnmount(() => {
  stage.value?.closest('[data-wb="video"]')?.removeEventListener('wb-leave-video',leave)
  window.removeEventListener('pagehide',leave)
  leave()
  mixer.dispose()
  discard(A.value.url)
  discard(B.value.url)
})
</script>

<template>
  <CollapsibleCard id="video" title="视频对比器" :summary="summary" :default-open="false">
    <div v-if="recent.length" class="recent-books">
      <span>最近合集</span>
      <button v-for="book in recent" :key="book.source" type="button" @click="showCatalog(book)">
        {{ book.title }}
      </button>
    </div>
    <VideoCatalogSheet v-if="sheet" :key="sheet.book.source" :book="sheet.book" :focus-index="sheet.index"
      :current="current" :pending="pending" :failed="failed" :states="imports"
      @choose="choose" @close="closeCatalog" @cancel="cancel" />
    <div class="stage" ref="stage">
      <section v-for="slot in ['A', 'B']" :key="slot" class="slot">
        <div class="slot-head">
          <span class="badge">{{ slot }}</span>
          <span class="fname">{{ (slot === 'A' ? A : B).name || '待导入' }}</span>
        </div>

        <div class="video-box">
          <video
            :key="slot + (slot === 'A' ? A : B).url.startsWith('https:')"
            :ref="(el) => bindVideo(slot, el)"
            :src="(slot === 'A' ? A : B).url || undefined"
            playsinline
            preload="metadata"
            :style="{
              transform: `scaleX(${(slot === 'A' ? A : B).mirrorX ? -1 : 1}) scaleY(${(slot === 'A' ? A : B).mirrorY ? -1 : 1})`,
            }"
            @loadedmetadata="onLoaded(slot)"
            @error="onVideoError(slot)"
            @ended="pause"
          />
          <p v-if="!(slot === 'A' ? A : B).url" class="placeholder">选择本地视频或粘贴链接</p>
        </div>

        <div class="ep-nav" v-if="current[slot]">
          <button type="button" class="ep-prev" :disabled="imports[slot].busy || !current[slot].index"
            @click="switchBy(slot,-1)">‹ 上一集</button>
          <button type="button" class="ep-list" @click="showCatalog(current[slot].book,current[slot].index)">
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <path d="M2 5h2m2 0h12M2 10h2m2 0h12M2 15h2m2 0h12"/>
            </svg>{{ episodeNumber(current[slot].row) }} 选集
          </button>
          <button type="button" class="ep-next"
            :disabled="imports[slot].busy || current[slot].index+1>=current[slot].book.rows.length"
            @click="switchBy(slot,1)">下一集 ›</button>
        </div>
        <div class="slot-actions">
          <label class="pick">
            本地
            <input type="file" accept="video/*" @change="pickFile(slot, $event)" />
          </label>
          <button class="link-switch" type="button" :aria-expanded="imports[slot].open"
            :aria-controls="'import-'+slot" @click="showLink(slot)">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
              <path d="M10 14l4-4M7 12l-2 2a4 4 0 0 0 5.7 5.7l3-3M17 12l2-2a4 4 0 0 0-5.7-5.7l-3 3"/>
            </svg>链接
          </button>
          <button
            class="mini"
            type="button"
            :class="{ on: (slot === 'A' ? A : B).mirrorX }"
            title="左右镜像"
            @click="toggleMirror(slot, 'x')"
          >
            ↔ 镜像
          </button>
          <button
            class="mini"
            type="button"
            :class="{ on: (slot === 'A' ? A : B).mirrorY }"
            title="上下翻转"
            @click="toggleMirror(slot, 'y')"
          >
            ↕ 翻转
          </button>
        </div>

        <p v-if="pending[slot] && !imports[slot].open" class="video-notice ep-loading" role="status">
          <span>{{ episodeNumber(pending[slot].row) }}　{{ imports[slot].message }}</span>
          <button type="button" @click="cancel(slot)">取消</button>
        </p>
        <p v-else-if="!imports[slot].open && (imports[slot].error || imports[slot].busy)"
          class="video-notice" :class="{rejected:imports[slot].error}" role="status">
          {{ imports[slot].error || imports[slot].message }}
        </p>
        <form v-if="imports[slot].open" :id="'import-'+slot" class="link-form"
          @submit.prevent="!imports[slot].busy && load(slot)">
          <div class="link-head">
            <label :for="'video-link-'+slot">导入 {{ slot }} 栏<span v-if="platformLabel(slot)" class="link-platform">{{ platformLabel(slot) }}</span></label>
            <button type="button" class="link-close" @click="toggle(slot)">{{ imports[slot].busy ? '取消导入' : '收起' }}</button>
          </div>
          <input :id="'video-link-'+slot" class="link-text" type="text" inputmode="url"
            enterkeyhint="go" v-model="imports[slot].text" :disabled="imports[slot].busy"
            :placeholder="android ? '粘贴视频、合集链接或 BV 号' : '粘贴 HTTPS 视频直链'"
            @input="edit(slot)" @keydown.esc="toggle(slot)" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="8192">
          <div v-if="!imports[slot].busy" class="link-buttons">
            <button type="submit" class="link-main" :disabled="!imports[slot].text.trim()">解析导入</button>
            <button v-if="android" type="button" class="link-send"
              :disabled="!imports[slot].text.trim()" @click="send(slot)">下载器解析 ↗</button>
          </div>
          <progress v-else-if="imports[slot].progress!=null" :value="imports[slot].progress" max="1"/>
          <progress v-else />
          <div class="link-status" aria-live="polite">
            <p v-if="imports[slot].error" class="link-error">{{ imports[slot].error }}</p>
            <p v-if="imports[slot].message">{{ imports[slot].message }}</p>
            <p v-else-if="!imports[slot].error && !imports[slot].busy">
              {{ android ? '支持公开视频和合集，读取目录后可分别选入 A、B 栏。' : '网页端支持浏览器可播放的直链，平台分享链接请用安卓版。' }}
            </p>
            <button v-if="android && imports[slot].sent && !imports[slot].busy" type="button"
              class="link-return" @click="load(slot,'pick')">选取下载结果</button>
            <a v-if="android && installed === false" href="https://github.com/MoyerZhang-Claude/link-downloader/releases/latest"
              target="_blank" rel="noopener noreferrer">安装「链接解析下载器」↗</a>
          </div>
        </form>
        <div class="slot-meta">
          <span class="t">{{ fmt(pos[slot], (slot === 'A' ? A : B).fps) }}</span>
          <span class="fps"
            >{{ (slot === 'A' ? A : B).fps }}fps{{ (slot === 'A' ? A : B).fpsDetected ? '' : '?' }}</span
          >
          <select class="fps-pick" @change="setFps(slot, $event.target.value)">
            <option value="">改帧率</option>
            <option v-for="f in FPS_PRESETS" :key="f" :value="f">{{ f }}</option>
          </select>
          <button class="mini" type="button" @click="measureFps(slot)">
            {{ measuring ? '测量中…' : '测帧率' }}
          </button>
        </div>
      </section>
    </div>

    <div class="transport">
      <button class="btn" type="button" title="后退一帧" @click="step(-1)">◀ 帧</button>
      <button class="btn primary" type="button" @click="togglePlay">
        {{ playing ? '⏸ 暂停' : '▶ 同步播放' }}
      </button>
      <button class="btn" type="button" title="前进一帧" @click="step(1)">帧 ▶</button>

      <label class="rate">
        速度
        <select :value="rate" @change="setRate(Number($event.target.value))">
          <option v-for="r in [0.1, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2]" :key="r" :value="r">{{ r }}×</option>
        </select>
      </label>
    </div>

    <!-- 联动时间轴：拖动时两段同量平移，对齐关系不变 -->
    <div class="timeline">
      <div class="tl-label">
        <span>联动时间轴</span>
        <span class="tl-hint">拖动时两段同量平移；要错开用下面的「分别微调」</span>
      </div>
      <input
        type="range"
        :min="0"
        :max="dur || 1"
        :step="1 / ((primary === 'A' ? A : B).fps || 30)"
        :value="pos[primary]"
        @input="onLinkedTime"
      />
      <div class="time-row">
        <span class="t">{{ fmt(pos[primary], (primary === 'A' ? A : B).fps) }}</span>
        <span class="total">/ {{ fmt(dur, (primary === 'A' ? A : B).fps) }}</span>
        <span v-if="bothLoaded" class="diff" :class="{ warn: Math.abs(diffFrames) > 0 }">
          B 比 A {{ diffSeconds >= 0 ? '慢' : '快' }} {{ Math.abs(diffFrames) }} 帧
        </span>
        <span class="sync-tag">{{ playing ? '同步播放中' : '已暂停' }}</span>
      </div>
    </div>

    <!-- 分别微调：默认收起，播放时自动隐藏 -->
    <div class="trim">
      <button class="btn ghost" type="button" @click="showTrim = !showTrim">
        {{ showTrim ? '收起分别微调' : '分别微调（各自的时间轴）' }}
      </button>
      <button v-if="showTrim && bothLoaded" class="btn ghost" type="button" @click="resetAlign">
        B 对齐到 A
      </button>
    </div>

    <div v-if="showTrim && !playing" class="trim-body">
      <div v-for="slot in ['A', 'B']" :key="slot" class="trim-row">
        <span class="trim-name">{{ slot }}</span>
        <input
          type="range"
          :min="0"
          :max="(slot === 'A' ? A : B).duration || 1"
          :step="1 / ((slot === 'A' ? A : B).fps || 30)"
          :value="pos[slot]"
          @input="onTrimTime(slot, $event)"
        />
        <span class="trim-time">{{ fmt(pos[slot], (slot === 'A' ? A : B).fps) }}</span>
      </div>
      <p class="trim-hint">
        两条滑条互不影响 —— 把两段录影的同一个动作对齐后，回到上面的联动轴播放，就始终是同一时刻。
      </p>
    </div>

  </CollapsibleCard>
</template>

<style scoped>
.recent-books,.ep-nav,.ep-loading{display:flex;align-items:center;gap:7px}
.recent-books{margin:0 0 12px;overflow-x:auto;scrollbar-width:none;white-space:nowrap;color:#a6afbf;font-size:13px}
.recent-books button,.ep-nav button,.ep-loading button{border:0;border-radius:10px;background:#16181e;color:#e3e7ed;font-size:13px;min-height:36px;padding:0 10px}
.recent-books button{flex:0 0 auto;overflow:hidden;text-overflow:ellipsis;max-width:65%;border:1px solid #282d35}
.ep-nav{margin-top:7px}
.ep-nav button{flex:1;padding:0 2px;white-space:nowrap}
.ep-nav button:disabled{opacity:.36}
.ep-nav .ep-list{flex:1.45;display:flex;align-items:center;justify-content:center;gap:5px;color:var(--slotcolor)}
.ep-list svg{width:17px}
.ep-loading{justify-content:space-between}
.ep-loading button{flex-shrink:0}

.stage {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-bottom: 12px;
}

@media (max-width: 560px) {
  .stage {
    grid-template-columns: 1fr;
  }
}

.slot {
  min-width: 0;
}

.slot-head {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 6px;
}

.badge {
  font-size: 10px;
  font-weight: 700;
  color: #cfe3ff;
  background: #16233c;
  border-radius: 4px;
  padding: 1px 6px;
  flex: none;
}

.fname {
  font-size: 11px;
  color: #7f9ac0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.video-box {
  position: relative;
  background: #05090f;
  border: 1px solid var(--line);
  border-radius: 10px;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}

.video-box video {
  width: 100%;
  height: 100%;
  object-fit: contain;
  background: #000;
  transition: transform 160ms ease;
}

.placeholder {
  position: absolute;
  margin: 0;
  font-size: 11px;
  color: #4d5a70;
  text-align: center;
  padding: 0 12px;
}

.slot-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 6px;
}

.pick {
  position: relative;
  overflow: hidden;
  display: inline-flex;
  align-items: center;
  font-size: 11px;
  color: #cfe3ff;
  background: #16233c;
  border: 1px solid var(--line);
  border-radius: 999px;
  padding: 5px 12px;
  cursor: pointer;
}

.pick input {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
}

.mini {
  font-size: 11px;
  color: #7f9ac0;
  background: #0f1729;
  border: 1px solid var(--line);
  border-radius: 999px;
  padding: 5px 10px;
  cursor: pointer;
  font-family: inherit;
}

.mini.on {
  border-color: #2f6fd0;
  color: #cfe3ff;
  background: #16233c;
}

.slot-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 6px;
  font-size: 10px;
  color: #5f728c;
  flex-wrap: wrap;
}

.slot-meta .t {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  color: #cfe3ff;
  font-size: 11px;
}

.fps-pick,
.rate select {
  font-size: 11px;
  color: #cfe3ff;
  background: #0f1729;
  border: 1px solid var(--line);
  border-radius: 6px;
  padding: 2px 4px;
  font-family: inherit;
}

.transport {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}

.btn {
  font-size: 12px;
  color: #cfe3ff;
  background: #0f1729;
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 8px 12px;
  cursor: pointer;
  font-family: inherit;
}

.btn.primary {
  background: #2f6fd0;
  border-color: #2f6fd0;
  color: #fff;
  font-weight: 600;
  min-width: 110px;
}

.btn.ghost {
  padding: 6px 10px;
  font-size: 11px;
  color: #7f9ac0;
}

.rate {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: #7f9ac0;
}

.timeline {
  margin-bottom: 10px;
}

.tl-label {
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-size: 10px;
  color: #7f9ac0;
  margin-bottom: 2px;
}

.tl-hint {
  color: #4d5a70;
}

.timeline input[type='range'] {
  width: 100%;
  accent-color: #2f6fd0;
}

.time-row {
  display: flex;
  align-items: baseline;
  gap: 6px;
  font-size: 11px;
  color: #7f9ac0;
  flex-wrap: wrap;
}

.t {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  color: #cfe3ff;
}

.total {
  color: #5f728c;
}

.diff {
  font-size: 10px;
  color: #5f728c;
}

.diff.warn {
  color: #e6c07a;
}

.sync-tag {
  margin-left: auto;
  font-size: 10px;
  color: #5f728c;
}

.trim {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 8px;
}

.trim-body {
  background: #0f1729;
  border-radius: 10px;
  padding: 10px;
  margin-bottom: 10px;
}

.trim-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}

.trim-name {
  font-size: 11px;
  font-weight: 700;
  color: #cfe3ff;
  width: 14px;
  flex: none;
}

.trim-row input[type='range'] {
  flex: 1;
  min-width: 0;
  accent-color: #2f6fd0;
}

.trim-time {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  color: #9db6d6;
  flex: none;
}

.trim-hint {
  margin: 4px 0 0;
  font-size: 10px;
  line-height: 1.6;
  color: #5f728c;
}

.hint {
  margin: 0;
  font-size: 11px;
  line-height: 1.7;
  color: #5f728c;
}
</style>
