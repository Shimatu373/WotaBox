import assert from 'node:assert/strict'
import { computed, ref, watch } from 'vue'
import { boundTempo, makeEditor, makeTap, scanBuffer } from '../../src/fx/wb-tempo/control.js'
import { estimate } from '../../src/fx/wb-tempo/rhythm.js'

const tempo = ref(120)
const editor = makeEditor(tempo, ref, watch)
function enter(value) {
  const event = { target: { value } }
  editor.input(event)
  editor.finish(event)
  return tempo.value
}
assert.equal(enter('１３５，５７３８'), 135.573)
assert.equal(enter('401'), 135.573)
assert.equal(enter(''), 135.573)
editor.add(0.001)
assert.equal(tempo.value, 135.574)
editor.slide({ target: { value: '170' } })
assert.equal(tempo.value, 170.574)
assert.equal(boundTempo(0), 30)
assert.equal(boundTempo(401), 400)
assert.equal(boundTempo(NaN), 120)

const taps = makeTap(ref, computed)
for (let i = 0; i < 16; ++i) {
  if (i !== 9) taps.tap(i * 60000 / 135.57) // Deliberately skip one beat.
}
assert.equal(taps.bpm.value, 135.57)
assert.equal(taps.tap(15 * 60000 / 135.57 + 45), false)
taps.tap(12000)
assert.equal(taps.canUse.value, false)
assert.equal(taps.tapCount.value, 1)
console.log('PASS decimal editing, tap precision, missed beats and tap reset')

// Repeatable noise bursts with a known accent pattern. No song fixtures required.
const rate = 12000
function clicks(bpm, accent) {
  const pcm = new Float32Array(32 * rate)
  let seed = 44
  for (let beat = 0; ; ++beat) {
    const start = Math.round((0.2 + beat * 60 / bpm) * rate)
    if (start + 600 >= pcm.length) break
    const strength = accent(beat) ? 0.95 : 0.43
    for (let i = 0; i < 600; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      pcm[start + i] = (seed / 2147483648 - 1) * Math.exp(-i / 60) * strength
    }
  }
  return pcm
}

const regular = clicks(135.5, beat => beat % 4 === 0)
const inverted = regular.map(v => -v)
const stereo = await scanBuffer({
  sampleRate: rate,
  duration: regular.length / rate,
  length: regular.length,
  numberOfChannels: 2,
  getChannelData: ch => ch === 0 ? regular : inverted,
}, undefined, true, true)
assert.ok(Math.abs(stereo.bpm - 135.5) <= 0.05)
assert.equal(stereo.meter.unusual, false)

const triple = estimate(clicks(120, b => b % 3 === 0), rate)
assert.equal(triple.bpm, 120)
assert.ok(triple.meter.unusual && triple.meter.ratio > 0.9)

// First 30 of 64 beats in groups of three, then groups of four.
const mixed = estimate(clicks(120, b => b < 30 ? b % 3 === 0 : (b - 30) % 4 === 0), rate)
assert.equal(mixed.bpm, 120)
assert.ok(mixed.meter.unusual && Math.abs(mixed.meter.ratio - 30 / 64) < 0.06)
assert.throws(() => estimate(new Float32Array(rate * 4), rate), /太短/)
assert.throws(() => estimate(new Float32Array(rate * 10), rate), /没有稳定的拍点/)
console.log('PASS inverted stereo, fractional tempo, triple and mixed meter, short and silent audio')
