"""Measure click through synchronous style/layout on the same Chromium build. No external traffic."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import os,sys,threading,statistics
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=sys.argv[1])) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--disable-webgl'])
    page=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,service_workers='block')
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    origin=f'http://127.0.0.1:{server.server_port}/'
    page.route('**/*',lambda route:route.continue_() if route.request.url.startswith((origin,'blob:','data:')) else route.abort())
    page.goto(origin)
    page.wait_for_selector('#wb-opening',state='detached',timeout=20000)
    page.evaluate('document.fonts.ready')
    print('elements',page.locator('*').count(),'skill rows',page.locator('[data-wb=waza] .item').count())
    sample=page.evaluate("""async n=>{
      const all={}
      const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
      for(let i=0;i<n;i++)for(const dest of ['practice','player','bpm','video','metronome','library','favorites','pool','waza','more','upcoming','options']){
        const btn=document.querySelector('[data-nav="'+dest+'"]')||document.querySelector('.wb-tabs [data-go="'+dest+'"]')
        if(!btn) throw Error(dest)
        await frame()
        const t=performance.now()
        btn.click()
        await Promise.resolve()
        const height=document.body.offsetHeight
        const elapsed=performance.now()-t
        if(!height)throw Error(dest)
        ;(all[dest]??=[]).push(elapsed)
        await frame()
      }
      return all
    }""",int(sys.argv[2]) if len(sys.argv)>2 else 4)
    for k,a in sample.items():
        print(k,'median %.1f ms'%statistics.median(a),[round(x,1) for x in a])
    full=sorted(x for times in sample.values() for x in times)
    print('n',len(full),'median %.1f p95 %.1f max %.1f ms'%(statistics.median(full),full[int(.95*len(full))],max(full)))
    assert not errors,errors
    browser.close();server.shutdown()
