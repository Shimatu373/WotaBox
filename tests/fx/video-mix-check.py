"""Generate two independent test signals. Exercise the real video elements and inspect the mixed PCM."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import os,sys,threading,subprocess,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright,expect

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass

probe = """
window.testMix={sources:0,output:null,changes:[],seeks:[0,0]}
const original = AudioNode.prototype.connect
AudioNode.prototype.connect=function(node,...args){
  if (node===this.context.destination && this instanceof GainNode && !testMix.output) {
    const analyser=this.context.createAnalyser()
    analyser.fftSize=2048
    analyser.smoothingTimeConstant=0
    original.call(this,analyser)
    testMix.output=analyser
  }
  return original.call(this,node,...args)
}
const create=AudioContext.prototype.createMediaElementSource
AudioContext.prototype.createMediaElementSource=function(el){
  const node=create.call(this,el)
  if (el.closest('[data-wb=video]')) testMix.sources++
  return node
}
window.levels=()=>{
  const analyser=testMix.output
  if(!analyser)return []
  const data=new Float32Array(analyser.frequencyBinCount)
  analyser.getFloatFrequencyData(data)
  return [375,1125].map(hz=>{
    const i=Math.round(hz*analyser.fftSize/analyser.context.sampleRate)
    return Math.max(...data.slice(i-2,i+3))
  })
}
window.installClockProbe=()=>{
  const time=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'currentTime')
  const videos=[...document.querySelectorAll('[data-wb=video] video')]
  videos.forEach((v,i)=>{
    Object.defineProperty(v,'currentTime',{
      configurable:true,
      get(){return time.get.call(this)-(i===1?(testMix.lag||0):0)},
      set(t){
        testMix.seeks[i]++
        // Hold the readout in the lag test as if the decoder has not completed its last seek.
        if(!testMix.lag) time.set.call(this,t)
      }
    })
    v.addEventListener('ratechange',()=>testMix.changes.push([i,v.playbackRate]))
  })
}
"""

with tempfile.TemporaryDirectory() as work, ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=sys.argv[1])) as server, sync_playwright() as pw:
    for color,hz in [('orange',375),('blue',1125)]:
        subprocess.run(['ffmpeg','-v','error','-f','lavfi','-i','color=c='+color+':size=320x180:rate=30',
           '-f','lavfi','-i',f'sine=frequency={hz}:sample_rate=48000','-t','15','-c:a','libopus','-c:v','libvpx',
           '-threads','2','-deadline','realtime',str(Path(work)/(color+'.webm'))],check=True)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--disable-webgl','--autoplay-policy=no-user-gesture-required'])
    page=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,service_workers='block')
    page.add_init_script(probe)
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    origin=f'http://127.0.0.1:{server.server_port}/'
    page.route('**/*',lambda route:route.continue_() if route.request.url.startswith((origin,'blob:','data:')) else route.abort())
    page.goto(origin)
    page.wait_for_selector('#wb-opening',state='detached',timeout=20000)
    page.locator('[data-nav=practice]').first.click()
    page.locator('.wb-tabs [data-go=video]').click()
    panel=page.locator('[data-wb=video]')
    videos=panel.locator('video')
    play=panel.locator('.transport .primary')
    def put(i,color):
        panel.locator('input[type=file]').nth(i).set_input_files(Path(work)/(color+'.webm'))
        expect(panel.locator('.fname').nth(i)).to_have_text(color+'.webm')
    put(0,'orange')
    put(1,'blue')
    page.evaluate('installClockProbe()')
    play.click()
    page.wait_for_function("Array.from(document.querySelectorAll('[data-wb=video] video')).every(v=>!v.paused && v.currentTime>.45)")
    page.evaluate('testMix.seeks=[0,0];testMix.lag=0.14')
    stats=page.evaluate("""async()=>{
      const readings=[]
      for(let i=0;i<18;i++){
        await new Promise(resolve=>setTimeout(resolve,48))
        readings.push(levels())
      }
      testMix.lag=0
      return {seeks:testMix.seeks,changes:testMix.changes,sources:testMix.sources,readings}
    }""")
    print('140 ms delayed clock, seeks',stats['seeks'],'rate writes',stats['changes'][:5],'audio sources',stats['sources'])
    if '--baseline' not in sys.argv:
        assert stats['sources']==2 and stats['seeks']==[0,0],stats
        assert any(s==1 and speed>1 for s,speed in stats['changes']),stats
        db=stats['readings']
        audible=[row for row in db if len(row)==2 and all(isinstance(v,(float,int)) and v>-44 for v in row)]
        assert len(audible)>=16,db
        print('both test frequencies audible',len(audible),'/',len(db),'samples',audible[0])
        page.wait_for_timeout(750)
        assert videos.evaluate_all('els=>els.every(v=>v.playbackRate===1&&!v.paused)')
        play.click()
        for _ in range(3):
            play.click()
            page.wait_for_timeout(100)
            play.click()
        assert page.evaluate('testMix.sources')==2
        panel.locator('.trim button').first.click()
        panel.locator('.trim-row input').nth(1).evaluate("e=>{e.value=6;e.dispatchEvent(new Event('input',{bubbles:true}))}")
        panel.locator('.rate select').select_option('0.75')
        before=videos.evaluate_all('els=>els[1].currentTime-els[0].currentTime')
        play.click()
        page.wait_for_timeout(720)
        after=videos.evaluate_all('els=>els[1].currentTime-els[0].currentTime')
        assert abs(before-after)<.12,(before,after)
        play.click()
        put(1,'orange')
        play.click()
        page.wait_for_timeout(530)
        assert page.evaluate('testMix.sources')==2
        page.locator('.wb-tabs [data-go=bpm]').click()
        assert videos.evaluate_all('els=>els.every(v=>v.paused)')
        page.wait_for_timeout(180)
        assert page.evaluate('levels().every(x=>x<-65)')
        # Re-enter, swap a source, and interrupt FPS probing with a real play gesture.
        page.locator('.wb-tabs [data-go=video]').click()
        put(1,'blue')
        panel.locator('.rate select').select_option('1')
        panel.locator('.timeline input').first.evaluate("e=>{e.value=0;e.dispatchEvent(new Event('input',{bubbles:true}))}")
        panel.locator('.slot-meta .mini').first.click()
        play.click()
        page.wait_for_timeout(1200)
        assert videos.evaluate_all('els=>els.every(v=>!v.paused)')
        series=page.evaluate('''async()=>{
          const samples=[]
          testMix.seeks=[0,0]
          for(let i=0;i<80;i++){
            await new Promise(resolve=>setTimeout(resolve,100))
            samples.push(levels())
          }
          return {samples,seeks:testMix.seeks}
        }''')
        assert series['seeks']==[0,0],series
        good=[pair for pair in series['samples'] if all(isinstance(v,(float,int)) and v>-44 for v in pair)]
        assert len(good)>=79,series
        print('8 s simultaneous audio',len(good),'/ 80, level ranges in dB',
              [(round(min(track),2),round(max(track),2)) for track in zip(*good)],'seeks',series['seeks'])
        play.click()
        assert not errors,errors
        print('PASS stable mix, repeat play, changed rate, custom offset, replacement and silence on leave')
    browser.close();server.shutdown()
