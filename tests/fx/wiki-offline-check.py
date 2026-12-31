"""Check the real production UI on a narrow phone viewport, with no external requests."""
import functools
import http.server
import os
from pathlib import Path
import sys
import threading
from playwright.sync_api import sync_playwright


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


root = Path(sys.argv[1] if len(sys.argv)>1 else 'dist')
handler = functools.partial(Quiet, directory=str(root))
with http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=['--disable-webgl'])
    page = browser.new_page(viewport={'width':360,'height':800}, is_mobile=True, has_touch=True,
                            service_workers='block', reduced_motion='reduce')
    errors = []
    origin = f'http://127.0.0.1:{server.server_port}/'

    def local_only(route):
        if route.request.url.startswith((origin,'data:','blob:')):
            route.continue_()
        else:
            errors.append('unexpected request ' + route.request.url)
            route.abort()

    page.route('**/*', local_only)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_default_timeout(12000)
    page.goto(origin)
    loc = page.locator

    def click(selector):
        loc(selector).first.click()

    def ready():
        page.wait_for_selector('#wb-opening', state='detached')
        click('[data-nav=library]')
        page.wait_for_timeout(240)
        assert not loc('.sync-go,.sync-panel').count()
        assert not page.evaluate("localStorage.getItem('wota:wiki:v1')")

    def tab(name):
        click('.wb-tabs [data-go='+name+']')

    def check_item(name, time):
        search.fill(name)
        assert items.count()==1, (name, items.count())
        click('[data-wb=waza] .item .row')
        assert time in loc('.item.open .clip-source').first.inner_text()
        assert not loc('.item.open .source').count()

    def snap(name):
        if os.getenv('SHOT_DIR'):
            page.wait_for_timeout(280)
            page.screenshot(path=str(Path(os.getenv('SHOT_DIR'))/('wiki-'+name+'.png')))

    ready()
    search = loc('[data-wb=waza] .search')
    items = loc('[data-wb=waza] .item')
    def total(n):
        assert loc('[data-wb=waza] .result-bar > span').inner_text() == f'共 {n} 条'
        assert 0 < items.count() <= 96
    total(1048)
    page.evaluate('window.scrollTo(0,document.documentElement.scrollHeight)')
    last=loc('[data-wb=waza] [aria-posinset="1048"]')
    last.wait_for()
    last.locator('.row').click()
    assert last.locator('.content').count()==1
    last.locator('.row').click()
    page.evaluate('window.scrollTo(0,0)')
    last.wait_for(state='detached')
    total(1048)
    click('.clip-filter:has-text("含技连")')
    total(638)
    click('.clip-filter:has-text("仅分段")')
    total(413)
    search.fill('莉莉丝')
    assert items.count()==4
    snap('group')
    check_item('谐谑のリリス', '03:33')
    assert loc('.item.open .clip-source a[href*="t=213"]').count()==1
    search.fill('諧謔之莉莉絲')
    assert items.count()==1
    check_item('镜之莉莉丝', '03:43')
    check_item('始祖莉莉丝', '03:33')
    snap('detail')
    click('.item.open .coll-chip')
    tab('favorites')
    click('.items .badge')
    tab('pool')
    assert loc('.pool-item').count()==1
    page.reload()
    ready()
    tab('waza')
    search.fill('影夜')
    assert items.count()==52
    search.fill('二羽剑')
    click('[data-wb=waza] .item .row')
    assert '村雨' in loc('.item.open').inner_text()
    assert loc('.item.open a.source').count()==1
    search.fill('砻击剑')
    click('[data-wb=waza] .item .row')
    assert '相关技出处' in loc('.item.open a.source').inner_text()
    search.fill('蒼月剣舞')
    click('[data-wb=waza] .item .row')
    loc('.item.open .videos').first.wait_for()
    click('.wb-bar [data-do=search]')
    loc('.wb-query').fill('a')
    assert loc('[data-skill]').count()==60
    loc('.wb-results').evaluate('el=>el.scrollTop=el.scrollHeight')
    loc('[data-skill]').nth(60).wait_for(state='attached')
    loc('.wb-query').fill('谐谑のリリス')
    click('[data-skill]')
    assert '谐谑のリリス' in loc('.wb-admit .item.open').inner_text()
    tab('pool')
    assert loc('.pool-item').count()==1
    click('[data-nav=arrange]')
    click('#wbd .add')
    click('#wbd .events')
    click('#wbd .action-btn')
    assert '始祖莉莉丝' in loc('#wbd .shelf').inner_text()
    click('#wbd [data-tab=all]')
    assert loc('#wbd .shelf .choice').count()==60
    loc('#wbd .shelf').evaluate('el=>el.scrollTop=el.scrollHeight')
    loc('#wbd .choice[data-index="60"]').wait_for(state='attached')
    loc('#wbd .query').fill('影夜')
    assert loc('#wbd .shelf .choice').count()==52
    loc('#wbd .query').fill('諧謔之莉莉絲')
    assert '谐谑之莉莉丝' in loc('#wbd .shelf').inner_text()
    assert not errors, errors
    print('PASS no external requests, clips, chapter times, local metadata, favorites, restart, search and director')
    browser.close()
