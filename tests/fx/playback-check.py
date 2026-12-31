"""Exercise the production WebView UI with a simulated Capacitor playback source."""
import functools
import http.server
import os
from pathlib import Path
import sys
import threading
from playwright.sync_api import sync_playwright


class HTTP(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


# Generate 12 kHz PCM in the same 125 ms packets as the Android service.
BRIDGE = """
window.androidBridge = {}
const listeners = new Map()
let id = 0, pending
const source = window.source = {
  allowed: true, stops: 0, listeners,
  error(message) { pending.reject(Error(message)) },
  emit(count, bpm=120, meter=4, drop=false) {
    const run = pending
    const data = new Int16Array(1500)
    const send = packet => listeners.forEach(cb => cb({ session: run.session, ...packet }))
    send({})
    for (let block = 0; block < count; ++block) {
      for (let i=0; i<data.length; ++i) {
        const sample = run.index * data.length + i
        const beat = Math.floor(sample * bpm / 720000)
        const offset = sample - Math.round(beat * 720000 / bpm)
        run.seed = (Math.imul(run.seed, 1664525) + 1013904223) >>> 0
        data[i] = (run.seed/2147483648 - 1) * Math.exp(-offset / 60) * (beat%meter ? 15000 : 31000)
      }
      const pcm = btoa(String.fromCharCode(...new Uint8Array(data.buffer)))
      send({ pcm, index: run.index++ + (drop ? 1 : 0) })
    }
    if (run.index === 160) run.resolve({ packets: run.index })
  }
}
window.Capacitor = {
  PluginHeaders: [{name:'WotaPlayback', methods: [
    ...['listen','stop','support'].map(name=>({name, rtype:'promise'})),
    {name:'addListener', rtype:'callback'}, {name:'removeListener', rtype:'callback'}
  ]}],
  nativeCallback(plugin, method, data, cb) {
    if (method === 'addListener') { listeners.set(String(++id), cb); return String(id) }
    listeners.delete(data.callbackId)
  },
  async nativePromise(plugin, method, data) {
    if (method === 'support') return { available: source.allowed }
    if (method === 'stop') {
      if (data.session !== pending.session) throw Error('Wrong session')
      source.stops++
      if (data.analyze) pending.resolve({ packets: pending.index })
      else pending.reject(Error('cancelled'))
      return
    }
    if (method === 'listen') return await new Promise((resolve, reject) => {
      pending = {resolve, reject, session:data.session, seed:44, index:0}
    })
  }
}
"""

root = Path(sys.argv[1] if len(sys.argv) > 1 else 'dist')
assert (root / 'index.html').is_file()
handler = functools.partial(HTTP, directory=str(root))
with http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=['--disable-webgl'])
    page = browser.new_page(viewport={'width': 390, 'height': 844}, is_mobile=True,
                            has_touch=True, service_workers='block', reduced_motion='reduce')
    page.add_init_script(BRIDGE)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_default_timeout(9000)
    page.goto(f'http://127.0.0.1:{server.server_port}/')
    page.wait_for_selector('#wb-opening', state='detached')
    page.locator('.wb-home [data-go=bpm]').first.click()
    device = page.get_by_role('button', name='手机内音', exact=True)
    device.click()
    card = page.locator('.device-audio')
    begin = card.locator('.listen')
    number = page.locator('[data-wb=bpm] .bpm-row .num')
    emit = page.evaluate

    def shot(name):
        if os.getenv('SHOT_DIR'):
            page.wait_for_timeout(240)
            page.screenshot(path=str(Path(os.getenv('SHOT_DIR')) / (name + '.png')))

    def inactive():
        page.wait_for_function('source.listeners.size === 0')
        assert errors == [], errors

    shot('idle')
    begin.click()
    emit("source.error('已取消系统共享授权')")
    card.get_by_role('alert').wait_for()
    inactive()
    begin.click()
    emit('source.emit(40)')
    assert card.locator('.analyze').is_disabled()
    shot('active')
    emit('source.emit(32)')
    card.locator('.analyze').click()
    number.wait_for()
    assert number.inner_text() == '120.00', number.inner_text()
    inactive()
    shot('early')
    begin.click()
    emit('source.emit(160, 135.5)')
    number.wait_for()
    assert abs(float(number.inner_text()) - 135.5) <= .05, number.inner_text()
    inactive()
    shot('device')
    page.locator('[data-wb=bpm] .primary').click()
    assert page.locator('.wb-value').input_value().startswith('135.5')
    page.locator('.wb-tabs [data-go=bpm]').click()
    begin.click()
    emit('source.emit(160, 120, 3)')
    page.locator('#wb-meter-popup button').click()
    assert page.locator('.wb-meter-risk').is_visible()
    inactive()
    print('PASS consent rejection, early analysis, decimal tempo transfer, triple meter')
    begin.click()
    emit('source.emit(1,120,4,true)')
    card.get_by_role('alert').wait_for()
    assert '传输中断' in card.inner_text()
    inactive()
    begin.click()
    emit('source.emit(10)')
    card.locator('.cancel').click()
    inactive()
    begin.click()
    emit('source.emit(12)')
    page.get_by_role('button', name='手动测试', exact=True).click()
    inactive()
    device.click()
    begin.click()
    emit('source.emit(32)')
    page.locator('[data-nav=home]').click()
    inactive()
    assert emit('source.stops') == 5
    print('PASS missing packets, cancellation, mode and route changes, listener cleanup')
    browser.close()
    server.shutdown()
