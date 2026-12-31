"""Decode synthetic WebM clips in Chromium. Simulate Android and never contact third parties."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import threading
from playwright.sync_api import sync_playwright, expect


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


mock = """
window.androidBridge={}
window.calls=[]
window.Capacitor={
  convertFileSrc:path => path,
  PluginHeaders:[{name:'WotaVideo',methods:[
    ...['resolve','pick','cancel','release'].map(name=>({name,rtype:'promise'})),
    {name:'addListener',rtype:'callback'},{name:'removeListener',rtype:'callback'}
  ]}],
  nativeCallback(plugin,method,data,callback){
    if(method==='addListener') window.progress=callback
    return '1'
  },
  async nativePromise(plugin,method,data) {
    calls.push({method,...data})
    if(method==='pick' && window.cancelPick) throw Object.assign(Error('已取消'),{code:'CANCELLED'})
    if(method==='resolve' || method==='pick'){
      if(data.url?.includes('BV2abcdefghJ') && !data.episode) {
        const labels=['ロザリオ 基础动作','サンダースネイク','谐谑のリリス · 原速演示','アマテラス',
          '烈火','雷切','谐谑のリリス · 慢速拆解','极光','十字打','里打','组合练习','收尾动作']
        return {catalog:{title:'ヲタ芸基础教学与分解动作',kind:'parts',selected:2,items:labels.map((title,i)=>({
          title,number:i+1,duration:133+i*7,url:'https://www.bilibili.com/video/BV2abcdefghJ?p='+(i+1),cid:String(800+i)
        }))}}
      }
      if(data.episode && data.cid==='803')return {path:'/audio.mp4',type:'video/mp4'}
      if(data.episode && data.cid==='804')return new Promise(resolve=>window.finish=()=>resolve({path:'/two.webm',type:'video/webm'}))

      const second = method==='pick'
      const path=second?'/two.webm':'/one.webm'
      const result={path,name:second?'分解教学.webm':'示范视频.webm',type:'video/webm'}
      if(data.url?.includes('fake-mp4') || (second && window.badPick))result.path='/audio.mp4'
      if(data.url?.includes('broken'))result.path='/broken.webm'
      if(data.url?.includes('slow')){
        window.progress({id:data.id,bytes:1024,total:2048})
        return new Promise(resolve=>window.finish=()=>resolve(result))
      }
      return result
    }
  }
}
"""


def exercise(browser, origin, folder, android):
    page = browser.new_page(viewport={'width':360,'height':800}, is_mobile=True, has_touch=True,
                            service_workers='block', reduced_motion='reduce')
    page.set_default_timeout(6000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    if android:
        page.add_init_script(mock)

    def serve(route):
        url = route.request.url
        if url.startswith((origin+'one.webm',origin+'two.webm','https://media.example.org/')):
            content = (folder/('two.webm' if 'two.webm' in url else 'one.webm')).read_bytes()
            byte_range = route.request.headers.get('range')
            if byte_range:
                start = int(byte_range.split('=')[1].split('-')[0])
                headers = {'Content-Range':f'bytes {start}-{len(content)-1}/{len(content)}','Accept-Ranges':'bytes'}
                route.fulfill(status=206,headers=headers,body=content[start:],content_type='video/webm')
            else:
                route.fulfill(body=content,content_type='video/webm')
        elif url == origin+'audio.mp4':
            route.fulfill(body=(folder/'audio.mp4').read_bytes(),content_type='video/mp4')
        elif url == origin+'broken.webm':
            route.fulfill(body=b'no video',content_type='video/webm')
        elif url.startswith((origin,'data:','blob:')):
            route.continue_()
        else:
            errors.append('unexpected request '+url)
            route.abort()

    page.route('**/*',serve)
    page.goto(origin)
    page.wait_for_selector('#wb-opening',state='detached',timeout=12000)
    page.locator('[data-nav=practice]').first.click()
    page.locator('.wb-tabs [data-go=video]').click()
    panel=page.locator('[data-wb=video]')
    a,b=[panel.locator('.slot').nth(i) for i in range(2)]

    def shot(name):
        if os.getenv('SHOT_DIR'):
            page.screenshot(path=str(Path(os.environ['SHOT_DIR'])/(name+'.png')))

    def open_form(slot, text):
        if not slot.locator('.link-form').count():
            slot.locator('.link-switch').click()
        slot.locator('.link-text').fill(text)

    def wait_video(index, time):
        page.wait_for_function("""([index,time])=>{
          const v=document.querySelectorAll('[data-wb=video] video')[index]
          return v.readyState>=2 && v.videoWidth>0 && Math.abs(v.currentTime-time)<0.015
        }""",arg=[index,time])

    try:
        if not android:
            open_form(b,'https://media.example.org/one.webm?t=1')
            expect(b.locator('.link-send,.link-return,.link-status a')).to_have_count(0)
            b.locator('.link-main').click()
            expect(b.locator('.fname')).to_have_text('media.example.org')
            wait_video(1,1)
            panel.locator('[title=前进一帧]').click()
            wait_video(1,1+1/30)
            a.locator('input[type=file]').set_input_files(folder/'two.webm')
            expect(a.locator('.fname')).to_have_text('two.webm')
            wait_video(0,0)
            assert not errors,errors
            print('PASS web direct URL, B-only stepping, local input')
            return
        open_form(a,'【动作】https://www.bilibili.com/video/BV1abcdefghJ?t=1 复制')
        expect(a.locator('.link-status a,.link-send')).to_have_count(0)
        expect(a.locator('.link-return')).to_be_visible()
        shot('links-input')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        a.locator('.link-main').click()
        expect(a.locator('.fname')).to_have_text('示范视频.webm')
        wait_video(0,1)
        assert page.evaluate("calls.some(c=>c.method==='release' && c.id.startsWith('A-'))")
        assert page.evaluate("calls.find(c=>c.method==='resolve').url")=='https://www.bilibili.com/video/BV1abcdefghJ?t=1'
        old=a.locator('video').get_attribute('src')
        for invalid in ('audio.mp4','audio.webm','page.mp4','image.mp4','cut.mp4','empty.mp4'):
            a.locator('input[type=file]').set_input_files(folder/invalid)
            expect(a.locator('.video-notice.rejected')).to_be_visible()
            assert a.locator('video').get_attribute('src')==old
            wait_video(0,1)
        print('PASS reject disguised M4A, audio WebM, HTML, image, truncated and zero-length videos')
        for link in ['https://127.0.0.1/test','https://media.example.org/broken','https://media.example.org/fake-mp4']:
            open_form(a,link)
            a.locator('.link-main').click()
            expect(a.locator('.link-error')).to_be_visible()
            assert a.locator('video').get_attribute('src')==old
            wait_video(0,1)
        open_form(a,'https://media.example.org/slow')
        a.locator('.link-main').click()
        expect(a.locator('progress')).to_have_attribute('value','0.5')
        a.locator('.link-close').click()
        page.evaluate('finish()')
        assert page.evaluate("calls.some(c=>c.method==='cancel')")
        assert a.locator('video').get_attribute('src')==old
        for link, platform in [('https://v.douyin.com/abc/','抖音'), ('https://xhslink.com/a/abc','小红书'),
                               ('https://youtu.be/example?t=2','YouTube')]:
            open_form(b,'教学 '+link+' 复制文字')
            expect(b.locator('.link-platform')).to_have_text(platform)
            expect(b.locator('.link-main')).to_have_text('解析导入')
            b.locator('.link-main').click()
            expect(b.locator('.link-form')).to_have_count(0)
            wait_video(1,2 if 'youtu' in link else 0)
            assert page.evaluate("calls.filter(c=>c.method==='resolve').at(-1).url")==link
            assert not page.evaluate("calls.some(c=>c.method==='send')")
        print('PASS direct platform routing')
        before=b.locator('video').get_attribute('src')
        count=page.evaluate("calls.filter(c=>c.method==='resolve').length")
        open_form(b,'')
        page.evaluate("window.dispatchEvent(new Event('focus'))")
        expect(b.locator('.link-main')).to_be_disabled()
        expect(b.locator('.link-return')).to_be_enabled()
        expect(b.locator('.link-send,.link-status a')).to_have_count(0)
        expect(b.locator('.link-buttons button')).to_have_count(2)
        assert not page.evaluate("calls.some(c=>['support','send'].includes(c.method))")
        assert b.locator('.link-return').evaluate('el=>el.scrollWidth<=el.clientWidth')
        shot('links-independent')
        page.evaluate("window.cancelPick=true")
        b.locator('.link-return').click()
        expect(b.locator('.link-error')).to_have_count(0)
        assert b.locator('video').get_attribute('src')==before
        wait_video(1,2)
        page.evaluate("window.cancelPick=false")
        page.evaluate('window.badPick=true')
        b.locator('.link-return').click()
        expect(b.locator('.link-error')).to_contain_text('视频')
        assert b.locator('video').get_attribute('src')==before
        page.evaluate('window.badPick=false')
        b.locator('.link-return').click()
        expect(b.locator('.fname')).to_have_text('分解教学.webm')
        wait_video(1,0)
        open_form(b,'教学 https://youtu.be/example?t=2 复制文字')
        b.locator('.link-return').click()
        expect(b.locator('.link-form')).to_have_count(0)
        wait_video(1,2)
        assert page.evaluate("calls.filter(c=>c.method==='resolve').length")==count
        assert page.evaluate("calls.filter(c=>c.method==='pick').length") == 4
        assert page.evaluate("calls.every(c=>c.method!=='pick'||!('url' in c))")
        print('PASS standalone downloads, no URL or external app required, cancel, invalid file and optional timestamp')
        wait_video(0,1)
        panel.locator('[title=前进一帧]').click()
        wait_video(0,1+1/30)
        wait_video(1,2+1/30)
        b.locator('[title=左右镜像]').click()
        assert 'scaleX(-1)' in b.locator('video').get_attribute('style')
        panel.locator('.transport .primary').click()
        page.wait_for_function("Array.from(document.querySelectorAll('[data-wb=video] video')).every(v=>!v.paused && v.currentTime>1.1)")
        page.locator('.wb-tabs [data-go=bpm]').click()
        page.wait_for_function("Array.from(document.querySelectorAll('[data-wb=video] video')).every(v=>v.paused)")
        page.locator('.wb-tabs [data-go=video]').click()
        open_form(a,'https://media.example.org/slow')
        a.locator('.link-main').click()
        expect(a.locator('progress')).to_have_attribute('value','0.5')
        page.locator('[data-nav=library]').first.click()
        page.wait_for_function("calls.filter(c=>c.method==='cancel').length===2")
        page.evaluate('finish()')
        assert a.locator('video').get_attribute('src')==old
        assert not errors,errors
        print('PASS simulated Android import, errors, cancel, picker, offsets, frame sync, mirror and navigation')
        page.locator('[data-nav=practice]').first.click()
        page.locator('.wb-tabs [data-go=video]').click()
        open_form(a,'分集教学 https://www.bilibili.com/video/BV2abcdefghJ?p=3&t=1.5')
        count=page.evaluate("calls.filter(c=>c.method==='resolve').length")
        a.locator('.link-main').click()
        sheet=page.locator('.catalog-sheet')
        expect(sheet).to_be_visible()
        expect(sheet.locator('.episode')).to_have_count(12)
        expect(sheet.locator('.episode.focused b')).to_have_text('P03')
        assert page.evaluate("calls.filter(c=>c.method==='resolve').length")==count+1
        assert a.locator('video').get_attribute('src')==old
        shot('catalog')
        def assign(index,slot):
            return sheet.locator(f'[data-index="{index-1}"] [data-slot="{slot}"]')
        assign(3,'A').click()
        expect(assign(3,'A')).to_have_attribute('aria-pressed','true')
        wait_video(0,1.5)
        sheet.locator('.query input').fill('リリス')
        expect(sheet.locator('.episode')).to_have_count(2)
        assign(7,'B').click()
        expect(assign(7,'B')).to_have_attribute('aria-pressed','true')
        wait_video(1,0)
        shot('catalog-search')
        sheet.locator('.jump input').fill('50')
        sheet.locator('.jump button').click()
        expect(sheet.locator('.notices')).to_contain_text('没有这一集')
        sheet.locator('.jump input').fill('12')
        sheet.locator('.jump button').click()
        expect(sheet.locator('.episode.focused b')).to_have_text('P12')
        expect(assign(12,'B')).to_be_in_viewport()
        page.set_viewport_size({'width':800,'height':360})
        sheet.locator('.jump input').fill('3')
        sheet.locator('.jump button').click()
        expect(assign(3,'A')).to_have_attribute('aria-pressed','true')
        assert sheet.evaluate('e=>e.scrollWidth<=e.clientWidth')
        shot('catalog-wide')
        last=a.locator('video').get_attribute('src')
        assign(4,'A').click()
        expect(sheet.locator('.notices')).to_contain_text('视频')
        assert a.locator('video').get_attribute('src')==last
        wait_video(0,1.5)
        # Recover an unavailable episode without replacing the other slot or losing the catalog.
        recover=sheet.locator('.pick-result[data-slot="A"]')
        expect(recover).to_be_visible()
        assert sheet.evaluate('e=>e.scrollWidth<=e.clientWidth')
        shot('episode-recovery')
        page.evaluate('window.cancelPick=true')
        recover.click()
        expect(recover).to_be_visible()
        expect(assign(3,'A')).to_have_attribute('aria-pressed','true')
        page.evaluate('window.cancelPick=false;window.badPick=true')
        recover.click()
        expect(recover).to_be_visible()
        assert a.locator('video').get_attribute('src')==last
        wait_video(0,1.5)
        page.evaluate('window.badPick=false')
        recover.click()
        expect(assign(4,'A')).to_have_attribute('aria-pressed','true')
        expect(assign(7,'B')).to_have_attribute('aria-pressed','true')
        expect(recover).to_have_count(0)
        wait_video(0,0)
        assign(3,'A').click()
        expect(assign(3,'A')).to_have_attribute('aria-pressed','true')
        wait_video(0,1.5)
        last=a.locator('video').get_attribute('src')
        print('PASS manual episode recovery, cancel, invalid file, slot retention and source alignment')
        assign(5,'A').click()
        sheet.locator('.status[data-slot="A"] button').click()
        page.evaluate('finish()')
        assert a.locator('video').get_attribute('src')==last
        sheet.locator('.done').click()
        expect(sheet).to_have_count(0)
        page.set_viewport_size({'width':360,'height':800})
        expect(a.locator('.ep-list')).to_contain_text('P03')
        expect(b.locator('.ep-list')).to_contain_text('P07')
        a.locator('.ep-prev').click()
        expect(a.locator('.ep-list')).to_contain_text('P02')
        wait_video(0,0)
        a.locator('.ep-next').click()
        expect(a.locator('.ep-list')).to_contain_text('P03')
        wait_video(0,1.5)
        expect(b.locator('.ep-list')).to_contain_text('P07')
        count=page.evaluate("calls.filter(c=>c.method==='resolve').length")
        b.locator('.ep-list').click()
        expect(sheet.locator('.episode.focused b')).to_have_text('P07')
        sheet.locator('.done').click()
        panel.locator('.recent-books button').first.click()
        expect(sheet).to_be_visible()
        assert page.evaluate("calls.filter(c=>c.method==='resolve').length")==count
        expect(assign(3,'A')).to_have_attribute('aria-pressed','true')
        expect(assign(7,'B')).to_have_attribute('aria-pressed','true')
        sheet.locator('.done').click()
        a.locator('input[type=file]').set_input_files(folder/'two.webm')
        expect(a.locator('.ep-list')).to_have_count(0)
        expect(b.locator('.ep-list')).to_contain_text('P07')
        assert not errors,errors
        print('PASS catalog deferred import, A/B assignments, search, jump, rotation, rollback, cancel, previous/next, history and local replacement')

    except Exception:
        print('Errors',errors, page.evaluate('window.calls'))
        print(panel.inner_text()[:380])
        shot('links-failure')
        raise
    finally:
        page.close()


root=Path(sys.argv[1] if len(sys.argv)>1 else 'dist')
with tempfile.TemporaryDirectory() as work, ThreadingHTTPServer(('127.0.0.1',0),
        partial(Handler,directory=str(root))) as server, sync_playwright() as pw:
    folder=Path(work)
    for name,color in [('one','orange'),('two','blue')]:
        subprocess.run(['ffmpeg','-v','error','-f','lavfi','-i','color=c='+color+':size=320x180:rate=30',
                        '-t','4','-an','-c:v','libvpx','-threads','2','-deadline','realtime',str(folder/(name+'.webm'))],check=True)
    for kind,codec in [('mp4','aac'),('webm','libopus')]:
        subprocess.run(['ffmpeg','-v','error','-f','lavfi','-i','anullsrc=r=48000:cl=mono','-t','1','-vn',
                        '-c:a',codec,str(folder/('audio.'+kind))],check=True)
    (folder/'page.mp4').write_bytes(b'<!doctype html><title>unavailable</title>')
    (folder/'image.mp4').write_bytes(bytes.fromhex('89504e470d0a1a0a')+bytes(108))
    (folder/'empty.mp4').write_bytes(b'')
    (folder/'cut.mp4').write_bytes((folder/'audio.mp4').read_bytes()[:15])
    threading.Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--disable-webgl'])
    for android in (True,False):
        exercise(browser, f'http://127.0.0.1:{server.server_port}/',folder,android)
    browser.close()
    server.shutdown()
