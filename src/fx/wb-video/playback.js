import { getAudioContext } from '../../composables/sharedAudio.js'

// A MediaElementAudioSourceNode belongs to the element for its entire life,
// including when its src is replaced. Never close the metronome's context.
export function createVideoMixer(context = getAudioContext) {
  const sources = new Map()
  let bus
  function retain(elements) {
    for (const [el, source] of sources) {
      if (!elements.includes(el)) {
        source.disconnect()
        sources.delete(el)
      }
    }
  }

  function prepare(elements) {
    const level = 1 / elements.length
    for (const el of elements) {
      // Cross-origin web streams without CORS are silent in a Web Audio graph.
      // Android imports and local files use verified, same-origin blobs.
      if (el.src.startsWith('blob:') && !sources.has(el)) {
        try {
          if (!bus) {
            const ctx = context()
            bus = ctx.createGain()
            bus.connect(ctx.destination)
          }
          const source = bus.context.createMediaElementSource(el)
          source.connect(bus)
          sources.set(el, source)
        } catch {
          // Older WebViews may only support native media element output.
        }
      }
      el.volume = sources.has(el) ? 1 : level
    }
    if (!bus) return
    bus.gain.value = level
    if (bus.context.state !== 'running') bus.context.resume().catch(() => {})
  }

  return {
    prepare, retain,
    dispose() {
      retain([])
      bus?.disconnect()
      bus = null
    },
  }
}

// A is the reference. Only B follows, retaining the manually chosen start offset.
// Require successive readings with the same sign to ignore timestamp jitter.
export function createFollower(offset, rate) {
  let lastCheck = -Infinity
  let lastSeek = -Infinity
  let direction = 0
  let started = 0
  let hardSince = null
  let correcting = false

  return (a, b, now) => {
    if (now - lastCheck < 110) return
    lastCheck = now
    function adjust(multiplier) {
      const target = rate * multiplier
      if (Math.abs(b.playbackRate - target) > 0.0001) b.playbackRate = target
      correcting = multiplier !== 1
    }
    const ready = !a.paused && !b.paused && !a.seeking && !b.seeking &&
      a.readyState >= 3 && b.readyState >= 3
    const target = a.currentTime + offset
    const error = target - b.currentTime
    const distance = Math.abs(error)
    if (!ready || target < 0 || target >= b.duration || distance < (correcting ? 0.018 : 0.05)) {
      direction = 0
      hardSince = null
      adjust(1)
      return
    }
    if (Math.sign(error) !== direction) {
      direction = Math.sign(error)
      started = now
      hardSince = null
      adjust(1)
    }
    if (distance > 0.3) hardSince ??= now
    else hardSince = null
    if (hardSince !== null && now - hardSince >= 350 && now - lastSeek >= 2000) {
      adjust(1)
      b.currentTime = target
      lastSeek = now
      hardSince = null
      direction = 0
    } else if (now - started >= 110) {
      adjust(1 + 0.025 * direction)
    }
  }
}
