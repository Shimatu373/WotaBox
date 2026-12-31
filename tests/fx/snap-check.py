"""Timeline gestures and haptic dispatch. Use Python Playwright, Chromium and the dist/ directory after npm run build."""
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
from pathlib import Path
import functools,threading,os,sys,time,http.server
class HTTP(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
if len(sys.argv)!=2: raise SystemExit("python snap-check.py <dist or standalone HTML>")
root=sys.argv[1]
if not Path(root).exists(): raise FileNotFoundError(root)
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
    page.add_init_script("""(() => {
      localStorage.setItem('wota:ui13:pins',JSON.stringify(['choreo','player','director']));
      localStorage.setItem('wota:ui13:recent',JSON.stringify(['choreo','director']));
    })()""")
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
    assert loc('.wb-favs [data-go="director"]').count()==1
    assert loc('.wb-favs button').count()==2
    view(910,455)
    page.evaluate("""() => {
      const row=(id,start,end,events)=>({id,start,end,events,x:.4,y:.56,enter:3,quit:5});
      const step={kind:'step',id:1,start:4,end:6,name:'步伐',to:{x:.5,y:.65}};
      const custom={kind:'custom',id:2,start:10,end:12,name:'进场',limit:4};
      const skill={kind:'skill',id:3,start:8,end:14,name:'技'};
      localStorage.setItem('wb.director.draft.v1',JSON.stringify({duration:30,tempo:120,tempoSource:'manual',
        actors:[row(1,0,28,[step,custom]),row(2,2,26,[skill])],seq:2,eid:3,active:1,position:0,ratio:1}));
      window.ticks=0;
      window.Capacitor={isNativePlatform:()=>true,nativePromise:async(p,m)=>{if(p==='WotaSnap'&&m==='tick')window.ticks++}}
    }""")
    assert loc('[data-wb="choreo"],[data-go="choreo"]').count()==0
    nav('arrange');page.wait_for_timeout(310)
    assert loc('#wbd .actor').count()==2
    lane='#wbd .ruler .lane'
    scale=loc(lane).bounding_box()['width']/30
    def saved():return page.evaluate("JSON.parse(localStorage.getItem('wb.director.draft.v1')).actors[0]")
    def begin(sel,hold=False):
        box=loc(sel).first.bounding_box()
        x,y=box['x']+box['width']/2,box['y']+box['height']/2
        page.mouse.move(x,y);page.mouse.down()
        if hold:page.wait_for_timeout(345)
        return x,y
    def end():
        page.mouse.up();page.wait_for_timeout(110)
        assert not loc('#wbd .snap-guide').is_visible()
    x,y=begin('#wbd .actor[data-id="1"] .enter')
    page.mouse.move(x+2*scale-6,y)
    assert loc('.snap-guide').is_visible()
    page.mouse.move(x+2*scale+11,y)
    assert loc('.snap-guide').is_visible()
    assert page.evaluate('window.ticks')==1
    end()
    assert saved()['start']==2,saved()
    x,y=begin('#wbd .actor[data-id="1"] .quit')
    page.mouse.move(x-2*scale+4,y)
    end()
    assert saved()['end']==26,saved()
    x,y=begin('#wbd [data-eid="1"]',True)
    page.mouse.move(x+2*scale-6,y)
    assert loc('.snap-guide').is_visible()
    end()
    clip=saved()['events'][0]
    assert [clip['start'],clip['end']]==[6,8],clip
    print('PASS performer entry, exit, whole step alignment, hysteresis, haptic dispatch')
    click('#wbd .plus');click('#wbd .plus')
    x,y=begin('#wbd [data-eid="1"]',True)
    page.mouse.move(x+17,y)
    assert not loc('.snap-guide').is_visible()
    end()
    c=saved()['events'][0];assert 0.13<c['start']-6<.19,c
    x,y=begin('#wbd [data-eid="1"] .edge.right')
    page.mouse.move(x-14,y)
    assert loc('.snap-guide').is_visible()
    end()
    assert saved()['events'][0]['end']==8,saved()
    click('#wbd .undo');assert saved()['events'][0]['end']>8
    click('#wbd .redo');assert saved()['events'][0]['end']==8
    print('PASS fine adjustment after zoom, trim, undo/redo')
    # Drop a new four-beat step on performer 1 beside the other lane's endpoint.
    loc('#wbd .scale').click()
    page.wait_for_timeout(215)
    click('#wbd .events')
    begin('#wbd .step-btn',True)
    laneBox=loc(lane).bounding_box()
    row=loc('#wbd .actor[data-id="1"]').bounding_box()
    page.mouse.move(laneBox['x']+14*scale-5,row['y']+row['height']*.64)
    assert loc('.snap-guide').is_visible()
    assert '14.00' in loc('.snap-guide').text_content()
    end()
    tail=saved()['events'][-1]
    assert tail['kind']=='step' and [tail['start'],tail['end']]==[14,16],tail
    # Scrub the ruler. Keep the ORIGINAL playhead as a mark during a drag.
    page.mouse.click(laneBox['x']+20*scale,laneBox['y']+laneBox['height']*.5)
    page.wait_for_timeout(120)
    at=page.evaluate("JSON.parse(localStorage.getItem('wb.director.draft.v1')).position")
    assert abs(at-20)<.05,at
    x,y=begin('#wbd .actor[data-id="1"] .quit')
    page.mouse.move(x+(at-26)*scale+5,y)
    assert loc('.snap-guide').is_visible()
    end()
    assert abs(saved()['end']-at)<1e-8
    print('PASS new drop and original cursor alignment')
    # Test the portrait transform and web fallback separately.
    page.evaluate("""() => {
      window.Capacitor=undefined;window.buzzes=[];
      Object.defineProperty(navigator,'vibrate',{value:t=>window.buzzes.push(t),configurable:true})
    }""")
    view(455,910)
    assert loc('#wbd.portrait').is_visible()
    x,y=begin('#wbd .actor[data-id="1"] .quit')
    scale=loc(lane).bounding_box()["width"]/30
    page.mouse.move(x+(26-at)*scale-4,y)
    assert loc('.snap-guide').is_visible()
    end()
    assert saved()['end']==26
    assert page.evaluate('window.buzzes')==[12]
    print('PASS upright portrait alignment and browser haptic request')
    click('#wbd .close');page.wait_for_timeout(300)
    assert not errors,errors
    br.close()
server.shutdown()
