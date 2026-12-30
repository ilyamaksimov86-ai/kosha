"""Synthetic mobile interaction check; no existing profiles or real diary.
KOSHA_TEST_CHROMIUM=/path/to/chromium python tests/interactions.browser.py
"""
import http.server
import os
import threading
from functools import partial
from pathlib import Path
from playwright.sync_api import sync_playwright

handler = partial(http.server.SimpleHTTPRequestHandler, directory=Path(__file__).resolve().parents[1])
server = http.server.ThreadingHTTPServer(('127.0.0.1',0),handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_address[1]}/'

try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('KOSHA_TEST_CHROMIUM'),args=['--no-sandbox'])
        context=browser.new_context(viewport={'width':320,'height':568},is_mobile=True,has_touch=True)
        page=context.new_page()
        errors=[]
        page.on('pageerror',lambda err:errors.append(str(err)))
        page.route('**/*',lambda route:route.continue_() if route.request.url.startswith(url) else route.abort())
        page.goto(url)
        page.locator('[data-onb-next]').click()
        page.get_by_role('heading',name='Мысль и факт').wait_for()
        page.get_by_role('button',name='Меня накрывает').click()
        page.locator('[data-wave-goto-after]').click()
        page.get_by_role('button',name='Закончить без записи').click()
        page.get_by_role('heading',name='Мысль и факт').wait_for()
        assert page.evaluate("!localStorage.getItem('kosha_data_v1')"), 'unscored exit created a record'
        page.locator('[data-onb-next]').click()
        page.get_by_role('heading',name='Познакомимся?').wait_for()
        page.get_by_role('button',name='Меня накрывает').click()
        page.get_by_role('button',name='Камень и заземление 5–4–3–2–1').click()
        assert page.get_by_role('group',name='Заземление 5–4–3–2–1').get_by_role('button').count()==5
        page.get_by_role('button',name='Выйти на главную').click()
        page.get_by_role('heading',name='Познакомимся?').wait_for()
        page.evaluate("""async()=>{
          const {createInitialData} = await import('./js/data.js');
          const {setPreference} = await import('./js/moments.js');
          const d=createInitialData();
          d.profile.onboardingDone=true;
          d.profile.userName='Ж'.repeat(40);
          setPreference(d,'largeText',true);
          localStorage.setItem('kosha_data_v1',JSON.stringify(d));
        }""")
        page.reload()
        page.locator('main.today [data-quick]').wait_for()
        assert page.evaluate("""() => {
          const urgent=document.querySelector('main.today [data-quick]').getBoundingClientRect();
          const nav=document.querySelector('.bottom-nav').getBoundingClientRect();
          return urgent.bottom<=nav.top && document.documentElement.scrollWidth<=innerWidth;
        }"""), 'urgent action moved below the first viewport'
        assert not errors,errors
        browser.close()
    print('PASS: direct support on every onboarding step, grounding, unscored exit, 320px large text')
finally:
    server.shutdown()
