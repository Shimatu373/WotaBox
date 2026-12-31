"""FX 16 interaction smoke test. Use Python Playwright, Chromium and the dist/ directory after npm run build."""
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
from pathlib import Path
import functools,threading,os,sys,time,http.server
class HTTP(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
if len(sys.argv)!=2: raise SystemExit("python ui-check.py <dist or standalone HTML>")
root=sys.argv[1]
if not Path(root).exists(): raise FileNotFoundError(root)
temp=TemporaryDirectory()
click_track=Path(temp.name)/"test.wav"
import array, wave, random,math
r=random.Random(44)
with wave.open(str(click_track),'wb') as w:
 w.setnchannels(1)
 w.setsampwidth(2)
 w.setframerate(24000)
 for i in range(52):
  b=array.array('h',(int((29000 if not i%4 else 16000)*math.exp(-j/120)*r.uniform(-1,1)) for j in range(1200)))
  w.writeframes(b.tobytes()+bytes(21600))

server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(HTTP,directory=root))
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:%s/'%server.server_port
with sync_playwright() as pt:
    br=pt.chromium.launch(executable_path=os.environ.get('CHROMIUM'),headless=True,args=['--autoplay-policy=no-user-gesture-required','--disable-dev-shm-usage','--disable-webgl'])
    page=br.new_page(viewport={'width':390,'height':844},device_scale_factor=1,has_touch=True,is_mobile=True,locale='zh-CN',service_workers='block')
    errors=[]
    page.on('pageerror',lambda e: (errors.append(str(e)),print('ERR',str(e),str(e.stack)[:205])))
    page.on('console',lambda m:print(m.type,m.text[:165]) if m.type in ('error',) else None)
    page.on('requestfailed',lambda r:print('FAILED',r.url[:100]))
    page.set_default_timeout(4300)
    page.goto(Path(root).resolve().as_uri() if root.endswith(".html") else url,wait_until='domcontentloaded')
    page.wait_for_selector('#wb-opening',state='detached',timeout=8800)
    loc=page.locator
    page.evaluate("document.fonts.ready")
    def click(s):
        loc(s).first.click()
        page.wait_for_timeout(100)
    def nav(a):click('[data-nav="'+a+'"]')
    def tab(a):click('.wb-tabs [data-go="'+a+'"]')
    def view(w,h):
        page.set_viewport_size({'width':w,'height':h})
        page.wait_for_timeout(220)
    page.set_default_timeout(6200)
    def enter(selector,n):
        loc(selector).fill(str(n));loc(selector).press("Enter");page.wait_for_timeout(120)
    def state(s):
        return loc(s).first.is_visible()
    print(root,'loaded')
    assert loc('#wb-meter i').count()==32
    # Capture actual Web Audio scheduling and the active motion tracks.
    page.evaluate('''() => {
      window.wbHits=[];
      const proto=AudioBufferSourceNode.prototype, start=proto.start;
      proto.start=function(t,...args){
        if(this.buffer&&this.buffer.duration<.15){
          const x=this.buffer.getChannelData(0);
          window.wbHits.push([t,this.buffer.duration,Math.max(...x.map(Math.abs))]);
        }
        return start.call(this,t,...args)
      };
    }''')
    page.emulate_media(reduced_motion="no-preference")
    motion=page.evaluate('''async () => {
      const q=s=>document.querySelector(s),frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
      const nav=k=>q('[data-nav="'+k+'"]').click(),tab=k=>q('.wb-tabs [data-go="'+k+'"]').click();
      nav("practice");await frame();
      const pane=q('.wb-admit').getAnimations().length,icon=q('[data-nav=practice] svg').getAnimations().length;
      tab("bpm");tab("player");tab("video");tab("metronome");
      const quick=q('.wb-admit').dataset.wb;
      nav('home');await frame();return [pane,icon,quick]
    }''')
    assert all(motion[:2]) and motion[-1]=='metronome',motion
    page.wait_for_timeout(330)
    enter('#wb-number','400')
    click('.wb-go')
    page.wait_for_function('window.wbHits.length>=7')
    click('.wb-go')
    hits=page.evaluate('window.wbHits')
    assert all(0<d<.15 and .65<peak<.96 for t,d,peak in hits),hits
    assert all(abs(((b[0]-a[0])/.15)-round((b[0]-a[0])/.15))<1e-6 for a,b in zip(hits,hits[1:])),hits
    assert len(set(round(x[2],2) for x in hits))>=3,hits
    page.wait_for_timeout(280)
    assert page.evaluate('window.wbHits.length')==len(hits)
    nav('practice')
    knob=loc('.wb-level input')
    assert knob.input_value()=='90'
    knob.fill('62')
    assert loc('.wb-level output').text_content()=='62%'
    page.emulate_media(reduced_motion='reduce')
    assert page.evaluate('''() => {
        document.querySelector('[data-nav=home]').click();
        return document.querySelector('.wb-home').getAnimations().length===0
    }''')
    page.emulate_media(reduced_motion='no-preference')
    print('PASS 400 BPM, drum levels, volume, rapid switching, icons and reduced motion')
    enter('#wb-number','135.573')
    assert loc('.wb-value').input_value()=='135.573'
    click('.wb-go');assert loc('.wb-go').get_attribute('data-on')=='true'
    nav('library');assert state('#wb-pulse-stop')
    click('#wb-pulse-stop');assert not state('#wb-pulse-stop')
    nav('practice');enter('.wb-value','224.893')
    nav('home')
    assert loc('#wb-number').input_value()=='224.893'
    assert state('#wb-risk')
    enter('#wb-number','135.5');assert not state('#wb-risk')
    print('shared transport decimal caution passed')
    click('.wb-sub button');click('[data-up="1"]');click('[data-do=save]')
    assert loc('.wb-favs button').first.get_attribute('data-go')=='waza'
    click('.wb-lookup button');loc('.wb-query').fill('苍月剑');click('[data-skill]')
    assert loc('[data-wb=waza] .item.open').count()
    tab('favorites');tab('pool');assert state('[data-wb=favorites]')
    nav('more');click('[data-do=lights]');assert page.evaluate('document.body.classList.contains("wb-still")')
    tab('backup');assert state('[data-wb=backup]')
    print('shortcuts catalog settings backup passed')
    assert loc('[data-wb="choreo"],[data-go="choreo"]').count()==0
    nav('arrange')
    assert state('#wbd')
    click('#wbd .add');click('#wbd .events');assert state('#wbd .action-btn');assert state('#wbd .step-btn')
    page.keyboard.press('Escape');click('#wbd .close');page.wait_for_timeout(300)
    assert page.evaluate("JSON.parse(localStorage.getItem('wb.director.draft.v1')).actors.length===1")
    nav('practice');tab('video');assert state('[data-wb=video]');tab('player')
    loc('[data-wb=player] input[type=file]').first.set_input_files(click_track)
    click('[data-wb=player] .play')
    nav('home')
    assert state('.wb-now') and loc('.wb-now [data-do=music]').get_attribute('aria-label')=='暂停音乐'
    page.wait_for_timeout(1150);assert loc('.wb-foot').bounding_box()['y']>loc('.wb-favs').bounding_box()['y']+loc('.wb-favs').bounding_box()['height']
    print('music',loc('.wb-now').text_content())
    click('.wb-now [data-do=music]');assert loc('.wb-now [data-do=music]').get_attribute('aria-label')=='播放音乐'
    click('.wb-now [data-go=player]');assert state('[data-wb=player] .play')
    tab('bpm')
    loc('[data-wb=bpm] input[type=file]').first.set_input_files(click_track)
    loc('[data-wb=bpm] .bpm-row .num').first.wait_for(timeout=35000)
    x=loc('[data-wb=bpm] .bpm-row .num').first.text_content()
    print('BPM',x)
    assert x=='120.00'
    click('[data-wb=bpm] .primary');page.wait_for_timeout(300)
    assert state('.wb-value') and page.evaluate('window.scrollY===0')
    assert float(loc('.wb-value').first.input_value())==float(x)
    nav('home')
    assert float(loc('#wb-number').input_value())==float(x)
    print('BPM synchronization passed')
    nav('practice');tab('video');page.go_back();page.wait_for_timeout(300);assert state('.wb-go')
    page.reload(wait_until='domcontentloaded')
    page.wait_for_selector('#wb-opening',state='detached',timeout=8800)
    assert loc('.wb-favs button').first.get_attribute('data-go')=='waza'
    assert page.evaluate('document.body.classList.contains("wb-still")')
    assert loc('.wb-level input').input_value()=='62'
    assert not errors,errors
    print('OK')
    br.close()
server.shutdown()
temp.cleanup()
