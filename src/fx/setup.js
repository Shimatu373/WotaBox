import { inject, ref, watch } from 'vue'
import { useAudioPlayer } from '../composables/useAudioPlayer.js'
import { WAZA } from '../data/waza.js'
import { poolOf } from '../composables/useCollections.js'
import { startWotaShell } from './wb-shell/shell.js'
import { openDirector } from './wb-director/director.js'
import { caution, makeEditor, scanBuffer } from './wb-tempo/control.js'

export const fxKey = Symbol('WotaBox FX panels')
export function useFxPanels() {
  return inject(fxKey)
}

export function mountFx(panels) {
  const player = useAudioPlayer()
  const { metro } = panels
  startWotaShell({
    ...panels,
    watch,
    player,
    skills: WAZA,
    pool: poolOf,
    editor: makeEditor(metro.bpm, ref, watch),
    warning: caution,
    openStage(button) {
      player.pause()
      if (metro.running.value) metro.toggle()
      openDirector(button, { skills: WAZA, pool: poolOf, scan: scanBuffer })
    },
  }, panels)
}
