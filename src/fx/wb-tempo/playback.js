import { Capacitor, registerPlugin } from '@capacitor/core'
import { onMounted, onBeforeUnmount, reactive } from 'vue'
import { scanBuffer } from './control.js'

const RATE = 12000
const BLOCK = RATE / 8
const MAX_SECONDS = 20
const MIN_SECONDS = 8

// Fixed-size packets let us reject dropped data instead of reporting a false tempo.
function append(pcm, offset, packet) {
  const bytes = atob(packet.pcm)
  if (packet.index !== offset / BLOCK || bytes.length !== BLOCK * 2 || offset + BLOCK > pcm.length) {
    throw Error('内音传输中断，请重新测试')
  }
  let peak = 0
  for (let i = 0; i < BLOCK; i++) {
    const sample = bytes.charCodeAt(2 * i) | (bytes.charCodeAt(2 * i + 1) << 8)
    const value = (sample << 16 >> 16) / 32768
    pcm[offset + i] = value
    peak = Math.max(peak, Math.abs(value))
  }
  return peak
}

export function usePlaybackTest() {
  const input = reactive({
    available: false, state: 'idle', message: '', seconds: 0, levels: [],
    limit: MAX_SECONDS, minimum: MIN_SECONDS, result: null, selected: null,
  })
  let native, current, generation = 0
  onMounted(async () => {
    if (Capacitor.getPlatform() !== 'android' || !Capacitor.isPluginAvailable('WotaPlayback')) return
    native = registerPlugin('WotaPlayback')
    try {
      input.available = (await native.support()).available
    } catch { /* Older shells retain the file and tap modes. */ }
    window.addEventListener('pagehide', cancel)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('pagehide', cancel)
    cancel()
  })

  function stop(run, analyze) {
    return native.stop({ session: run.session, analyze }).catch(() => {})
  }

  function cancel() {
    if (!current) return
    const run = current
    current = null
    input.state = 'idle'
    input.message = ''
    input.seconds = 0
    input.levels = []
    if (run.listening) void stop(run, false)
  }

  function finish() {
    if (current && input.state === 'listening' && input.seconds >= MIN_SECONDS) {
      input.state = 'analyzing'
      void stop(current, true)
    }
  }

  async function start() {
    if (!input.available || current) return
    const run = { session: String(++generation), listening: false }
    current = run
    Object.assign(input, {
      state: 'authorizing', seconds: 0, levels: [], message: '', result: null, selected: null,
    })
    let listener, count = 0, transferError
    const pcm = new Float32Array(RATE * MAX_SECONDS)
    try {
      listener = await native.addListener('audioBlock', packet => {
        if (current !== run || packet.session !== run.session || transferError) return
        if (!packet.pcm) {
          input.state = 'waiting'
          return
        }
        try {
          const peak = append(pcm, count, packet)
          count += BLOCK
          input.seconds = count / RATE
          input.levels = [...input.levels.slice(-39), Math.sqrt(peak)]
          input.state = 'listening'
        } catch (e) {
          transferError = e
          void stop(run, false)
        }
      })
      if (current !== run) return
      run.listening = true
      const { packets } = await native.listen({ session: run.session })
      run.listening = false
      if (current !== run) return
      if (transferError || packets * BLOCK !== count || count < MIN_SECONDS * RATE) {
        throw Error('采样不完整，请重新测试')
      }
      input.state = 'analyzing'
      const result = await scanBuffer({
        sampleRate: RATE, length: count, duration: count / RATE,
        numberOfChannels: 1, getChannelData: () => pcm.subarray(0, count),
      }, undefined, false, true)
      if (current !== run) return
      input.result = result
      input.selected = result.bpm
      input.state = 'done'
    } catch (e) {
      if (current !== run) return
      input.message = transferError?.message || e?.message || '无法测试内音，请重试'
      input.state = 'error'
    } finally {
      pcm.fill(0)
      if (current === run) current = null
      await listener?.remove().catch(() => {})
    }
  }

  return { input, start, cancel, finish }
}
