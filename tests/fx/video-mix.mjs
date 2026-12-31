import assert from 'node:assert/strict'
import { createFollower, createVideoMixer } from '../../src/fx/wb-video/playback.js'

const media = (currentTime = 0) => ({
  currentTime, duration: 60, playbackRate: 1, readyState: 4, paused: false, seeking: false,
  volume: 1, src: 'blob:local',
})
const a = media(8), b = media(10)
const sync = createFollower(2, 1)
for (let t = 0; t < 600; t += 120) {
  b.currentTime = 10 + (t % 240 ? .06 : -.06)
  sync(a, b, t)
  assert.equal(b.playbackRate, 1, 'short jitter must not cause rate changes')
}
b.currentTime = 10.14
sync(a,b,600)
sync(a,b,720)
assert.equal(b.playbackRate, 0.975)
assert.equal(b.currentTime, 10.14)
b.currentTime = 10.01
sync(a,b,840)
assert.equal(b.playbackRate, 1)
b.currentTime = 9
b.readyState = 2
for (let t=960;t<3000;t+=120) sync(a,b,t)
assert.equal(b.currentTime,9)
assert.equal(b.playbackRate,1)
b.readyState = 4
a.seeking = true
for (let t=3000;t<4200;t+=120) sync(a,b,t)
assert.equal(b.currentTime,9)
a.seeking = false
for (let t=4200;t<=4560;t+=120) sync(a,b,t)
assert.equal(b.currentTime,10, 'one sustained large drift must be corrected to the chosen offset')
assert.equal(a.currentTime,8)
b.currentTime = 9
for (let t=4680;t<6500;t+=120) sync(a,b,t)
assert.equal(b.currentTime,9, 'seek cooldown')
b.seeking = true
sync(a,b,6600)
assert.equal(b.playbackRate,1)

let connected = 0, disconnected = 0, resumed = 0
const bus = {gain:{}, connect(){}, disconnect(){}}
const context = {
  state:'suspended', createGain:()=>bus,
  async resume(){ resumed++; this.state='running' },
  createMediaElementSource(){
    return {
      connect(out){assert.equal(out,bus);connected++},
      disconnect(){disconnected++},
    }
  },
}
bus.context=context
const mix=createVideoMixer(()=>context)
mix.prepare([a])
assert.equal(bus.gain.value,1)
mix.prepare([a,b])
b.src='blob:another'
mix.prepare([a,b])
assert.equal(bus.gain.value,.5)
assert.equal(connected,2)
assert.equal(resumed,1)
const stream={...media(),src:'https://example.test/clip.mp4'}
mix.retain([stream,b])
mix.prepare([stream,b])
assert.equal(connected,2)
assert.equal(disconnected,1)
assert.equal(stream.volume,.5)
assert.equal(b.volume,1)
mix.dispose()
assert.equal(disconnected,2)
console.log('PASS dual audio gains, node reuse, cross-origin fallback, jitter, buffer, drift and seek cooldown')
