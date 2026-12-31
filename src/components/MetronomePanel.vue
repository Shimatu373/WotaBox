<script setup>
import { useFxPanels } from '../fx/setup.js'
const panels = useFxPanels()
import { makeEditor, caution, speedNote } from '../fx/wb-tempo/control.js'
import { computed, ref, watch } from 'vue'
import CollapsibleCard from './CollapsibleCard.vue'
import { useMetronome } from '../composables/useMetronome.js'

const { bpm, countIn, isRunning, beatIndex, accentEnabled, toggle } = useMetronome({
  bpm: 120,
  countIn: 4,
})

panels.metro = {
  bpm, count: countIn, running: isRunning, beat: beatIndex, accent: accentEnabled, toggle,
}
const { draft, active, warning, focus, input, finish, key, slide, add: nudge } = makeEditor(bpm, ref, watch)

const countInOptions = [
  { value: 0, label: '关' },
  { value: 4, label: '4 拍' },
  { value: 8, label: '8 拍' },
]

function setCountIn(value) {
  countIn.value = value
}

// 预备拍阶段 beatIndex 为负数
const isCountingIn = computed(() => isRunning.value && beatIndex.value < 0)
const countInLeft = computed(() => (beatIndex.value < 0 ? -beatIndex.value : 0))

// 当前处于 32 拍循环里的第几拍；预备拍或未运行时为 -1（不高亮）
const groupPos = computed(() =>
  isRunning.value && beatIndex.value >= 0 ? beatIndex.value % 32 : -1
)

const cells = computed(() =>
  Array.from({ length: 32 }, (_, i) => ({
    i,
    groupStart: i === 0,
    barStart: i % 8 === 0,
    active: groupPos.value === i,
  }))
)

const statusText = computed(() => {
  if (!isRunning.value) return '准备就绪'
  if (beatIndex.value < 0) return '预备中'
  const bar = Math.floor((beatIndex.value % 32) / 8) + 1
  const pos = (beatIndex.value % 8) + 1
  return `第 ${bar} 个八拍  第 ${pos} 拍`
})

const risk = computed(() => !active.value && !warning.value && bpm.value > 200)
</script>

<template>
  <CollapsibleCard id="metronome" title="节拍器">
    <div class="readout">
      <button class="wb-fine" type="button" aria-label="减 0.1 BPM" @click="nudge(-0.1)">−0.1</button>
      <label class="wb-edit">
        <input class="bpm-value wb-value" :class="{ 'wb-hot': bpm > 200 }" type="text"
               inputmode="decimal" enterkeyhint="done" autocomplete="off" aria-label="节拍器 BPM"
               :value="draft" @focus="focus" @input="input" @blur="finish" @keydown="key" />
        <span class="wb-unit">BPM</span>
      </label>
      <button class="wb-fine" type="button" aria-label="加 0.1 BPM" @click="nudge(0.1)">+0.1</button>
    </div>
    <div class="bpm-control">
      <button class="step" type="button" aria-label="减速" @click="nudge(-5)">−5</button>
      <input :value="Math.floor(bpm)" class="slider" type="range" min="30" max="400" step="1"
             aria-label="调节速度" @input="slide" />
      <button class="step" type="button" aria-label="加速" @click="nudge(5)">+5</button>
    </div>
    <p class="bpm-note" :class="{ 'wb-invalid': warning, 'wb-risk': risk }" role="status">
      {{ warning || (active ? '输入 30 至 400，最多三位小数' : risk ? caution : speedNote(bpm)) }}
    </p>

    <div class="grid-wrap">
      <div class="grid" :class="{ dimmed: isCountingIn }">
        <div
          v-for="c in cells"
          :key="c.i"
          class="cell"
          :class="{
            'group-start': c.groupStart,
            'bar-start': c.barStart,
            active: c.active,
          }"
        >
          <span class="dot" />
        </div>
      </div>

      <Transition name="pop" mode="out-in">
        <div v-if="isCountingIn" :key="countInLeft" class="countin-num">{{ countInLeft }}</div>
      </Transition>
    </div>

    <div class="status">
      <span class="status-text" :class="{ counting: isCountingIn }">{{ statusText }}</span>
      <span class="legend">
        <i class="lg lg-group" />组头
        <i class="lg lg-bar" />八拍头
      </span>
    </div>

    <button class="primary" :class="{ stopping: isRunning }" type="button" @click="toggle">
      {{ isRunning ? '停止' : '开始' }}
    </button>

    <div class="options">
      <div class="row">
        <span class="row-label">预备拍</span>
        <div class="seg">
          <button
            v-for="opt in countInOptions"
            :key="opt.value"
            class="seg-btn"
            :class="{ on: countIn === opt.value }"
            type="button"
            @click="setCountIn(opt.value)"
          >
            {{ opt.label }}
          </button>
        </div>
      </div>

      <div class="row">
        <span class="row-label">八拍头重音</span>
        <label class="switch">
          <input v-model="accentEnabled" type="checkbox" />
          <span class="track"><span class="thumb" /></span>
        </label>
      </div>
    </div>

  </CollapsibleCard>
</template>

<style scoped>
.readout {
  display: flex;
  align-items: baseline;
  justify-content: center;
  gap: 6px;
  margin: 4px 0 10px;
}

.bpm-value {
  font-size: 54px;
  font-weight: 700;
  line-height: 1;
  letter-spacing: -1px;
  font-variant-numeric: tabular-nums;
  color: #ffffff;
}

.bpm-unit {
  font-size: 12px;
  color: var(--muted);
  letter-spacing: 1px;
}

.bpm-control {
  display: flex;
  align-items: center;
  gap: 10px;
}

.step {
  flex: none;
  width: 46px;
  height: 40px;
  border-radius: 10px;
  border: 1px solid var(--line);
  background: #17203a;
  color: #cfe3ff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: background 140ms ease;
}

.step:active {
  background: #22304d;
}

.slider {
  flex: 1;
  appearance: none;
  height: 6px;
  border-radius: 999px;
  background: linear-gradient(90deg, #2f6fd0, #4a8fe0);
  outline: none;
}

.slider::-webkit-slider-thumb {
  appearance: none;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #fff;
  border: 3px solid #2f6fd0;
  cursor: pointer;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.45);
}

.slider::-moz-range-thumb {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #fff;
  border: 3px solid #2f6fd0;
  cursor: pointer;
}

.bpm-note {
  margin: 8px 0 0;
  font-size: 12px;
  color: #7f9ac0;
  text-align: center;
}

.grid-wrap {
  position: relative;
  margin: 16px 0 12px;
}

.grid {
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  gap: 6px;
  transition: opacity 200ms ease;
}

.grid.dimmed {
  opacity: 0.35;
}

.cell {
  aspect-ratio: 1 / 1;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  background: #0f1729;
  transition: background 120ms ease;
}

.dot {
  display: block;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #2b3c58;
  transition: transform 110ms ease, background 110ms ease, box-shadow 110ms ease;
}

.bar-start .dot {
  width: 10px;
  height: 10px;
  background: #35629b;
}

.group-start .dot {
  width: 13px;
  height: 13px;
  background: #4a8fe0;
  box-shadow: 0 0 8px rgba(74, 143, 224, 0.6);
}

.cell.active {
  background: #16233c;
}

.cell.active .dot {
  background: #ffffff;
  transform: scale(1.6);
  box-shadow: 0 0 14px rgba(120, 200, 255, 0.95);
}

.countin-num {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 64px;
  font-weight: 700;
  color: rgba(160, 220, 255, 0.92);
  text-shadow: 0 0 26px rgba(80, 170, 255, 0.85);
  pointer-events: none;
  font-variant-numeric: tabular-nums;
}

.pop-enter-active,
.pop-leave-active {
  transition: opacity 110ms ease, transform 110ms ease;
}

.pop-enter-from {
  opacity: 0;
  transform: scale(0.72);
}

.pop-leave-to {
  opacity: 0;
  transform: scale(1.28);
}

.status {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
  font-size: 12px;
}

.status-text {
  color: #9db6d6;
  font-variant-numeric: tabular-nums;
  transition: color 160ms ease;
}

.status-text.counting {
  color: #7fd0ff;
}

.legend {
  display: flex;
  align-items: center;
  gap: 4px;
  color: #6b7f9c;
  font-size: 11px;
}

.lg {
  display: inline-block;
  border-radius: 50%;
  margin-left: 6px;
}

.lg-group {
  width: 9px;
  height: 9px;
  background: #4a8fe0;
}

.lg-bar {
  width: 7px;
  height: 7px;
  background: #35629b;
}

.primary {
  width: 100%;
  height: 52px;
  border: none;
  border-radius: 12px;
  font-size: 17px;
  font-weight: 600;
  letter-spacing: 4px;
  color: #fff;
  cursor: pointer;
  background: linear-gradient(180deg, #3d86e8, #2a63c2);
  box-shadow: 0 6px 18px rgba(47, 111, 208, 0.35);
  transition: transform 100ms ease, box-shadow 100ms ease;
}

.primary:active {
  transform: translateY(1px);
  box-shadow: 0 3px 10px rgba(47, 111, 208, 0.3);
}

.primary.stopping {
  background: linear-gradient(180deg, #d9534f, #b23a36);
  box-shadow: 0 6px 18px rgba(217, 83, 79, 0.3);
}

.options {
  margin-top: 16px;
  border-top: 1px solid var(--line);
  padding-top: 12px;
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 36px;
}

.row + .row {
  margin-top: 8px;
}

.row-label {
  font-size: 13px;
  color: var(--muted);
}

.seg {
  display: flex;
  gap: 4px;
  padding: 3px;
  border-radius: 10px;
  background: #0f1729;
  border: 1px solid var(--line);
}

.seg-btn {
  border: 0;
  background: transparent;
  color: #7f9ac0;
  font-size: 12px;
  padding: 6px 12px;
  border-radius: 7px;
  cursor: pointer;
  transition: background 140ms ease, color 140ms ease;
  font-family: inherit;
}

.seg-btn.on {
  background: #2f6fd0;
  color: #fff;
  font-weight: 600;
}

.switch {
  display: flex;
  align-items: center;
  cursor: pointer;
  user-select: none;
}

.switch input {
  position: absolute;
  opacity: 0;
  width: 0;
  height: 0;
}

.track {
  position: relative;
  flex: none;
  width: 38px;
  height: 22px;
  border-radius: 999px;
  background: #22304d;
  transition: background 160ms ease;
}

.thumb {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #7d90ab;
  transition: transform 160ms ease, background 160ms ease;
}

.switch input:checked + .track {
  background: #2f6fd0;
}

.switch input:checked + .track .thumb {
  transform: translateX(16px);
  background: #fff;
}

.hint {
  margin: 12px 0 0;
  font-size: 11px;
  line-height: 1.6;
  color: #5f728c;
}
</style>