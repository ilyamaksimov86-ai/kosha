"""Optional offline integration test. Requires Python Playwright and Chromium.
KOSHA_TEST_CHROMIUM=/path/to/chromium python tests/privacy.browser.py
Nothing is read from an existing profile or sent to an external origin.
"""
import os,threading,http.server,socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright
os.chdir(Path(__file__).resolve().parents[1])
server=socketserver.TCPServer(('127.0.0.1',0),http.server.SimpleHTTPRequestHandler)
threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('KOSHA_TEST_CHROMIUM'),args=['--no-sandbox'])
 context=b.new_context(service_workers='block');page=context.new_page(); url=f'http://127.0.0.1:{server.server_address[1]}/'
 page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
 page.goto(url);page.evaluate("""async()=>{const m=await import('./js/data.js'),d=m.createInitialData();d.profile.onboardingDone=true;d.fears=[{id:'old',text:'EXAMPLE_PRIVATE',status:'no',probability:44,checkedAt:4}];localStorage.setItem(m.DATA_STORAGE_KEY,JSON.stringify(d))}""")
 page.reload();page.wait_for_selector('[data-start-fear]')
 assert 'EXAMPLE_PRIVATE' not in page.locator('#app').inner_html(),'private worry rendered on home'
 # Going to settings to enable autosave must not lose a thought that's only in this tab.
 page.locator('[data-start-fear]').click();page.locator('[data-fear-goto="2"]').click()
 page.locator('#fear-text-input').fill('EXAMPLE_TAB_ONLY')
 assert page.locator('[data-forget-draft]').is_visible(), 'delete action missing while typing'
 assert 'EXAMPLE_TAB_ONLY' not in page.evaluate('JSON.stringify(localStorage)')
 page.locator('[data-fear-goto="1"]').click();page.locator('[data-nav=home]').first.click()
 page.locator('[data-nav=settings]').first.click();page.locator('[data-privacy]').click()
 page.locator('[name=pass]').fill('example passphrase 123');page.locator('[name=again]').fill('example passphrase 123');page.get_by_role('button',name='Зашифровать на устройстве').click()
 page.get_by_role('heading',name='Дневник закрыт').wait_for();assert page.evaluate("localStorage.getItem('kosha_data_v1')") is None
 page.locator('[name=pass]').fill('wrong');page.get_by_role('button',name='Открыть',exact=True).click();page.get_by_text('Проверь пароль.',exact=False).wait_for()
 def unlock():
  page.locator('[name=pass]').fill('example passphrase 123');page.get_by_role('button',name='Открыть',exact=True).click();page.locator('[data-start-fear]').wait_for()
 unlock();page.locator('[data-start-fear]').click();page.locator('[data-fear-goto="2"]').click()
 assert page.locator('#fear-text-input').input_value()=='EXAMPLE_TAB_ONLY', 'conversion lost the unsaved thought'
 page.once('dialog',lambda d:d.accept());page.locator('[data-forget-draft]').click()
 page.locator('[data-fear-goto="2"]').click();assert page.locator('#fear-text-input').input_value()==''
 page.locator('#fear-text-input').fill('EXAMPLE_DRAFT');page.get_by_text('Черновик сохранён на устройстве',exact=True).wait_for()
 assert 'EXAMPLE_' not in page.evaluate('JSON.stringify(localStorage)')
 page.reload();unlock();page.locator('[data-start-fear]').click();assert page.locator('#fear-text-input').input_value()=='EXAMPLE_DRAFT'
 page.locator('[data-fear-goto="3"]').click();page.locator('[data-fear-save]').click();page.get_by_role('heading',name='Мысль записана.').wait_for()
 page.reload();unlock();page.locator('[data-start-fear]').click();page.locator('[data-fear-goto="2"]').click();assert page.locator('#fear-text-input').input_value()==''
 # A browser background/foreground transition must conceal rather than discard a partly edited form.
 page.locator('#fear-text-input').fill('EXAMPLE_MORE')
 page.get_by_text('Черновик сохранён на устройстве',exact=True).wait_for()
 page.evaluate("Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});document.dispatchEvent(new Event('visibilitychange'))")
 page.get_by_role('heading',name='Дневник закрыт').wait_for(timeout=2000)
 assert not page.locator('#fear-text-input').is_visible()
 assert page.locator('#app').evaluate('(app)=>app.inert')
 page.keyboard.press('Escape');page.get_by_role('heading',name='Дневник закрыт').wait_for()
 page.keyboard.press('Tab')
 assert page.locator('dialog[open]').evaluate('(d)=>d.contains(document.activeElement)')
 page.locator('summary').filter(has_text='помощь без входа').click()
 page.evaluate("delete document.visibilityState;document.dispatchEvent(new Event('visibilitychange'))")
 page.locator('[name=pass]').fill('example passphrase 123');page.get_by_role('button',name='Открыть',exact=True).click()
 page.get_by_role('heading',name='Дневник закрыт').wait_for(state='hidden')
 assert not page.locator('#app').evaluate('(app)=>app.inert')
 assert page.locator('#fear-text-input').input_value()=='EXAMPLE_MORE'
 # A second tab cannot accidentally start editing an already-open protected diary.
 other=context.new_page();other.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
 other.goto(url);other.locator('[name=pass]').fill('example passphrase 123');other.get_by_role('button',name='Открыть',exact=True).click()
 other.get_by_text('Закрой другие вкладки',exact=False).wait_for();assert not other.locator('[data-start-fear]').count()
 other.close()
 print('PASS: initial draft migration, explicit deletion, protected writer contention, modal focus, private home, conversion, wrong/right password, protected draft restore and cleanup');b.close()
server.shutdown()
