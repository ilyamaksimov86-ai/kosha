"""Optional browser regression: KOSHA_TEST_CHROMIUM=/path/to/chromium python tests/media.browser.py
Uses fresh, synthetic state and locally served offline assets only.
"""
import functools
import http.server
import os
from pathlib import Path
import threading
from playwright.sync_api import sync_playwright, expect

class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

base = Path(__file__).resolve().parents[1]
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=base))
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{server.server_port}/'
try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('KOSHA_TEST_CHROMIUM'))
        ctx = browser.new_context()
        page = ctx.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        # Keep native media playback, exposing only references in this fresh page.
        page.add_init_script("""window.Audio = class extends Audio {
            constructor(url){super(url);window.testTrack=this;}
        };""")
        page.goto(url)
        page.evaluate("""async () => {
          const m = await import('./js/data.js'), data=m.createInitialData();
          data.profile.onboardingDone=true;
          localStorage.setItem(m.DATA_STORAGE_KEY, JSON.stringify(data));
          await navigator.serviceWorker.ready;
        }""")
        page.wait_for_function('navigator.serviceWorker.controller !== null')
        ctx.set_offline(True)
        page.reload()
        page.locator('[data-nav="practices"]').click()
        play = page.locator('[data-practice-play]')
        for ident in ['fear', 'thoughts', 'close-ones', 'lonely', 'sleep', 'morning']:
            page.locator(f'[data-practice-id="{ident}"]').click()
            expect(play).to_have_text('Слушать')
            page.wait_for_function('window.testTrack?.readyState >= 2')
            assert page.evaluate('window.testTrack.paused')
            page.locator('[data-practice-list]').click()
        page.locator('[data-practice-id="fear"]').click()
        expect(play).to_have_text('Слушать')

        # A rejected media request must return the listener to a retryable state.
        page.evaluate("() => { testTrack.play=async()=>{throw new DOMException('blocked','NotAllowedError')}; }")
        play.click()
        expect(page.locator('[data-practice-status]')).to_contain_text('Не удалось')
        page.evaluate('delete testTrack.play')
        page.locator('[data-practice-rain]').click()
        play.click()
        page.wait_for_function('testTrack.currentTime > 0')
        play.click()
        expect(play).to_have_text('Продолжить')
        assert page.evaluate('testTrack.paused')
        play.click()
        page.wait_for_function('!testTrack.paused')
        page.locator('[data-practice-stop]').click()
        expect(play).to_have_text('Слушать')
        assert page.evaluate('testTrack.paused && testTrack.currentTime === 0')

        play.click()
        page.wait_for_function('testTrack.currentTime > 0')
        page.evaluate("""Object.defineProperty(document,'hidden',{configurable:true,value:true});
            document.dispatchEvent(new Event('visibilitychange'));delete document.hidden""")
        expect(play).to_have_text('Продолжить')
        assert page.evaluate('testTrack.paused')

        play.click()
        page.wait_for_function('!testTrack.paused')
        page.wait_for_function('testTrack.currentTime > 0 && !testTrack.paused')
        # Native media queues the pause event even if the next Play already won.
        page.evaluate('''() => { const b=document.querySelector('[data-practice-play]'); b.click(); b.click(); }''')
        page.wait_for_function("!testTrack.paused && testTrack.currentTime > 0.3")
        expect(play).to_have_text('Пауза')
        # Exercise shortcut, not the normal Back/Home path.
        page.locator('[data-quick]').click()
        expect(page.locator('#app')).to_have_attribute('data-route','wave')
        assert page.evaluate("testTrack.paused && !testTrack.hasAttribute('src')"), 'voice survived practice exit'
        page.locator('[data-nav="home"]').first.click()
        page.locator('[data-nav="practices"]').click()
        expect(page.locator('[data-practice-id="fear"]')).to_be_visible()
        page.locator('[data-nav="home"]').first.click()

        # Night timer duration, in-session sound switch, expiration and explicit exit.
        page.locator('[data-nav="night"]').first.click()
        page.locator('[data-sound="rain"]').click()
        page.locator('[data-length="10"]').click()
        page.clock.install()
        page.locator('[data-night-toggle]').click()
        expect(page.locator('#countdown')).to_have_text('10:00')
        page.clock.fast_forward(2000)
        expect(page.locator('#countdown')).to_have_text('9:58')
        page.locator('[data-sound="sea"]').click()
        expect(page.locator('[data-sound="sea"]')).to_have_attribute('aria-pressed','true')
        page.clock.fast_forward(600000)
        expect(page.locator('[data-night-toggle]')).to_contain_text('Включить')
        page.locator('[data-night-toggle]').click()
        page.locator('[data-nav="home"]').first.click()
        page.locator('[data-nav="night"]').first.click()
        expect(page.locator('[data-night-toggle]')).to_contain_text('Включить')
        assert not errors, errors
        print('PASS: offline shell + six native recordings, playback controls, denial, hide, exercise exit, night timer')
        browser.close()
finally:
    server.shutdown()
    server.server_close()
