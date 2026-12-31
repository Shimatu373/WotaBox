<script setup>
import { computed } from 'vue'

const props = defineProps({ input: { type: Object, required: true } })
defineEmits(['start', 'finish', 'cancel'])

const active = computed(() => ['authorizing', 'waiting', 'listening', 'analyzing'].includes(props.input.state))
const title = computed(() => ({
  idle: '听取后台音乐',
  authorizing: '等待系统授权',
  waiting: '等待音乐播放',
  listening: '正在听取手机内音',
  analyzing: '正在分析节拍',
  done: '内音测试完成',
  error: '未能完成测试',
}[props.input.state]))

// Show a speaker glyph at rest. During capture, only measured peaks drive the bars.
const bars = computed(() => {
  const { levels } = props.input
  return [...Array(40 - levels.length).fill(0), ...levels]
})
</script>

<template>
  <section class="device-audio" :class="{ compact: input.state === 'done' }">
    <div class="capture-title">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
           stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14" />
      </svg>
      <strong role="status">{{ title }}</strong>
      <span v-if="active || input.state === 'done'">{{ input.seconds.toFixed(1) }} s</span>
      <span v-else>{{ input.limit }} s</span>
    </div>

    <template v-if="active">
      <div class="levels" aria-hidden="true">
        <i v-for="(level, i) of bars" :key="i" :style="{ height: (4 + level * 96) + '%' }" />
      </div>
      <progress :value="input.seconds" :max="input.limit" aria-label="采样进度" />
      <p v-if="input.state === 'authorizing'">按系统提示允许录音和共享。只读取内音，不录屏。</p>
      <p v-else-if="input.state === 'waiting'">请确认其他应用正在播放音乐。</p>
      <p v-else-if="input.state === 'listening'">
        {{ input.seconds < input.minimum ? '听满 ' + input.minimum + ' 秒可提前分析' : '继续听取可获得更长的节奏样本' }}
      </p>
      <div class="capture-actions" v-if="input.state !== 'analyzing'">
        <button type="button" class="cancel" @click="$emit('cancel')">取消</button>
        <button type="button" class="analyze" :disabled="input.seconds < input.minimum"
                @click="$emit('finish')">立即分析</button>
      </div>
    </template>
    <template v-else>
      <p v-if="input.message" role="alert">{{ input.message }}</p>
      <p v-else-if="input.state === 'idle'">先在其他应用播放音乐，再点击下方按钮。<br>只听取内音，不录屏、不使用麦克风。</p>
      <button type="button" class="listen" @click="$emit('start')">
        <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor"
             stroke-linecap="round" stroke-width="2.3" aria-hidden="true">
          <path d="M3 10v4m4.5-8v12M12 3v18m4.5-13v8M21 10v4"/>
        </svg>
        {{ input.state === 'idle' ? '开始听取' : '重新听取' }}
      </button>
    </template>
  </section>
</template>

<style scoped>
.device-audio {
  background: linear-gradient(125deg,#15181f 0%,#10141a 55%,#0d1d2b 100%);
  border: 1px solid #25313d;
  border-radius: 17px;
  padding: 18px 16px 16px;
  color: #f1f5ff;
}
.capture-title, .capture-actions, .listen { display: flex; align-items: center; gap: 9px }
.capture-title strong { font-size: 16px; font-weight: 500 }
.capture-title svg, .capture-title span { color: #60cfff }
.capture-title span { margin-left: auto; font-size: 15px; font-variant-numeric: tabular-nums }
.device-audio p { margin: 12px 0 15px; font-size: 13px; color: #b6c2d0; line-height: 1.65 }
.device-audio p[role=alert] { color: #ffc499 }
.device-audio button {
  min-height: 44px;
  border: none;
  border-radius: 11px 11px 11px 4px !important;
  background: #ff962f;
  color: #160e09;
  font: inherit;
  font-size: 15px;
}
.listen { justify-content: center; width: 100% }
.capture-actions .analyze { flex: 2 }
.capture-actions .cancel { flex: 1; background: #262e39; color: #d3dae4 }
.compact { padding: 12px 14px; display: flex; gap: 12px; align-items: center; flex-wrap: wrap }
.compact .capture-title { flex: 1; white-space: nowrap; gap: 6px }
.compact .capture-title strong, .compact .capture-title span { font-size: 13px }
.compact .listen { width: auto; padding: 0 12px; min-height: 38px; font-size: 13px; background: #14324a; color: #8fd7fc }
.compact .listen svg { display: none }
.levels { display: flex; align-items: center; height: 58px; gap: 3px; margin: 12px 0 }
.levels i { flex: 1; border-radius: 4px; background: #43bfff; transition: height .12s ease-out }
.levels i:nth-child(-n+20) { background: #ff972f }
progress { display: block; width: 100%; height: 5px; border: 0; border-radius: 4px; overflow: hidden }
progress::-webkit-progress-bar { background: #293040 }
progress::-webkit-progress-value { background: linear-gradient(90deg, #008fdf, #68dfff) }
@media (prefers-reduced-motion: reduce) { .levels i { transition: none } }
</style>
