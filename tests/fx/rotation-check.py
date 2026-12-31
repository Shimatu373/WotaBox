"""FX 16 rotation, draft and touch test. Use Python Playwright, Chromium and the dist/ directory after npm run build."""
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
from pathlib import Path
import functools,threading,os,sys,time,http.server
class HTTP(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
if len(sys.argv)!=2: raise SystemExit("python rotation-check.py <dist or standalone HTML>")
root=sys.argv[1]
if not Path(root).exists(): raise FileNotFoundError(root)
temp=TemporaryDirectory()
click_track=Path(temp.name)/"WOTABOX 录入音频 120 BPM 长标题1234567890.wav"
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
    def shot(name):
        if os.environ.get("SHOT_DIR"):
            page.wait_for_timeout(175)
            page.screenshot(path=str(Path(os.environ["SHOT_DIR"])/(name+'.png')))
    def saved():return page.evaluate("JSON.parse(localStorage.getItem('wb.director.draft.v1'))")
    def box(s):return loc('#wbd '+s).first.bounding_box()
    def center(s,x=.5,y=.5):
        b=box(s);return (b['x']+b['width']*x,b['y']+b['height']*y)
    def drag(start,stop,hold=False):
        page.mouse.move(*start);page.mouse.down()
        if hold:page.wait_for_timeout(340)
        page.mouse.move(*stop,steps=6)
        page.mouse.up();page.wait_for_timeout(125)
    def tap(s):loc('#wbd '+s).first.tap();page.wait_for_timeout(130)
    def geom(w,h):
        view(w,h)
        assert loc('#wbd.portrait').count()==int(h>=w)
        assert loc('#wbd').evaluate("e=>getComputedStyle(e).transform")=='none'
        assert box('.dock')['height']<=h*.5+.5,(w,h,box('.dock'))
        assert box('.stage-area')['height']>97
        assert box('.master')['y']+box('.master')['height']<=h+.5
        blocked=page.evaluate("""() => {
         const root=document.querySelector('#wbd'),errors=[];
         for(const el of root.querySelectorAll('.top button, .tools button, .event-info button, .top .song, .clock')){
           const b=el.getBoundingClientRect();
           if(!b.width||!b.height)continue;
           if(b.left<-.1||b.right>innerWidth+.1||b.bottom>innerHeight+.1||!el.contains(document.elementFromPoint(b.left+b.width*.5,b.top+b.height*.5)))errors.push([el.className,b.left,b.right]);
         }return errors;
        }""")
        assert not blocked,(w,h,blocked)
    nav('arrange')
    page.wait_for_selector('#wbd.portrait .first-actor', state='visible')
    assert loc('#wbd.portrait').count()==1
    tap('.first-actor')
    assert not loc('#wbd .first-actor').is_visible()
    tap('.add')
    loc('#wbd input[type=file]').set_input_files(click_track)
    page.wait_for_selector('#wbd .wave-box:not(.empty)',timeout=30000)
    assert loc('#wbd .tempo').inner_text()=='120 BPM'
    tap('.events');tap('.action-btn');tap('.choice')
    assert len(saved()['actors'][1]['events'])==1
    tap('.finish');tap('.actor .names')
    tap('.events')
    drag(center('.step-btn'),center('.actor .lane',.28,.55),True)
    assert len(saved()['actors'][0]['events'])==1,saved()
    assert loc('#wbd .mark-end').is_visible()
    tap('.mark-end')
    drag(center('.people',.68,.51),center('.people',.22,.44))
    before=saved()
    to=before['actors'][0]['events'][0]['to']
    assert to['x']<.18 and abs(to['y']-.08/.45)<.012,to
    shot('step16')
    for w,h in [(844,390),(568,320),(320,568),(360,640),(720,360),(700,700),(1024,768),(768,1024),(393,873),(873,393),(390,844)]:
        geom(w,h)
        assert loc('#wbd .mark-end.on').is_visible()
        assert loc('#wbd .evt.step.editing').is_visible()
        assert abs(float(loc('#wbd .now').inner_text().split(':')[1])-before['position'])<.015
        a=box('.actor.selected');rows=box('.rows')
        assert a['y']>=rows['y']-1 and a['y']+a['height']<=rows['y']+rows['height']+1,(a,rows)
        assert saved()['actors']==before['actors']
        if w==568:shot('small16')
        if w==844:shot('wide16')
    print('PASS 11 viewport changes, active step, placement, full row, import, event drop and unobstructed buttons')
    tap('.finish')
    # Two real touch contacts on the waveform. The midpoint stays at the same music time.
    cdp=page.context.new_cdp_session(page)
    def touch(what,*xs):
        pts=[dict(id=i+1,x=p[0],y=p[1]) for i,p in enumerate(center('.wave-box',x) for x in xs)]
        cdp.send('Input.dispatchTouchEvent',dict(type='touch'+what,touchPoints=pts))
        page.wait_for_timeout(60)
    touch('Start',.34,.66);touch('Move',.17,.83);touch('End')
    z=loc('#wbd .scale').inner_text()
    assert float(z.rstrip('×'))>1.8,z
    p=loc('#wbd .now').inner_text()
    geom(844,390)
    assert loc('#wbd .scale').inner_text()==z
    assert loc('#wbd .now').inner_text()==p
    tap('.play');page.wait_for_timeout(310)
    def time():return float(loc('#wbd .now').inner_text().split(':')[1])
    t0=time()
    geom(390,844);page.wait_for_timeout(330)
    t1=time()
    assert 0.3<t1-t0<2.8 and loc('#wbd .play').get_attribute('aria-label')=='暂停',(t0,t1)
    assert loc('#wbd .scale').inner_text()==z
    shot('music16')
    geom(844,390);shot('music16wide')
    assert time()>t1
    tap('.play')
    assert saved()['actors']==before['actors']
    print('PASS pinch zoom anchored across rotation, playback advances without reset or lost edits')
    tap('.fit');geom(390,844)
    tap('.events');tap('.action-btn');tap('.create')
    loc('#wbd .action-name').fill('回转')
    for w,h in [(390,332),(390,844),(844,390),(320,568),(390,844)]:
        view(w,h)
        assert loc('#wbd .action-name').input_value()=='回转'
        b=box('.fly')
        assert b['x']>=0 and b['x']+b['width']<=w+1 and b['y']+b['height']<=h+1,b
        if w==390:assert loc('#wbd.portrait').is_visible()
    tap('.new-action .ok')
    assert loc('#wbd .choice').first.locator('b').inner_text()=='回转'
    page.keyboard.press('Escape')
    for _ in range(6):tap('.add')
    drag(center('.grab'),(190,122))
    assert abs(box('.dock')['height']-422)<1
    shot('drawer16')
    geom(844,390)
    assert abs(box('.dock')['height']-195)<1
    geom(390,844)
    drag(center('.grab'),(195,832))
    assert not loc('#wbd .rows').is_visible() and loc('#wbd .wave-box').is_visible()
    geom(844,390)
    assert not loc('#wbd .rows').is_visible()
    tap('.grab')
    tap('.close');page.wait_for_timeout(310)
    assert len(saved()['actors'])==8
    print('PASS soft keyboard resize, custom form, 8 tracks, full and collapsed drawers')
    assert not errors,errors
    br.close()
server.shutdown()
