"""Chromium browser check. Python Playwright, no vendor calls or test tokens."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass

def main():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("--browser", help="Path to the Chromium executable")
    args.add_argument("--captures", type=Path, help="Save screenshots to this directory")
    options = args.parse_args()
    if options.captures:
        options.captures.mkdir(parents=True, exist_ok=True)
    root = Path(__file__).resolve().parents[1]
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(root)))
    Thread(target=server.serve_forever,daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}/"
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=options.browser,
                                       args=['--single-process','--no-zygote','--disable-gpu'])
            page = browser.new_page(has_touch=True, reduced_motion='reduce')
            faults = []
            def gate(route):
                if not route.request.url.startswith(url):
                    faults.append(route.request.url)
                    return route.abort()
                return route.continue_()
            page.route('**/*',gate)
            page.on('pageerror', lambda error: faults.append(str(error)))
            page.on('response', lambda response: faults.append(str(response.status)+' '+response.url)
                    if response.status>=400 else None)
            no_scroll = lambda: page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
            for width,height in ((360,800),(390,844),(430,932),(768,1024),(1024,844),(1440,900),(1920,1080)):
                page.set_viewport_size({'width':width,'height':height})
                page.goto(url+'landing.html')
                expect(page.locator('.example-inputs')).to_be_visible()
                assert no_scroll()
                if options.captures:
                    page.screenshot(path=options.captures/f'FollowThrough-landing-{width}.png',animations='disabled')
                example = page.locator('input[name=example]')
                example.first.focus()
                page.keyboard.press('ArrowRight')
                expect(page.locator('#spec-date')).to_have_text('Needs date')
                page.keyboard.press('ArrowRight')
                expect(page.locator('#spec-owner')).to_have_text('Needs owner')
                page.locator('.example-inputs label').first.tap()
                expect(page.locator('#spec-owner')).to_have_text('Arjun')
                assert not page.locator('.relationship').evaluate('e=>e.getAnimations({subtree:true}).length')
                page.get_by_role('link',name='Try the sample meeting').click()
                expect(page.locator('.action-row')).to_have_count(13)
                assert no_scroll()
                if width<=430:
                    assert page.locator('.nav-item:visible').count() == 4
                    assert page.locator('.nav-item:visible').evaluate_all(
                        'els=>els.every(e=>e.getBoundingClientRect().height>=44&&e.getBoundingClientRect().right<=innerWidth)')
                if options.captures:
                    page.screenshot(path=options.captures/f'FollowThrough-desk-{width}.png',animations='disabled')
                source = page.locator('.source-jump').first
                source.focus()
                page.keyboard.press('Enter')
                target = page.locator('.selected-source')
                expect(target).to_contain_text("I’ll ship it".replace('’',"'"))
                expect(target).to_be_focused()
                page.get_by_role('button',name='Back to action').click()
                expect(source).to_be_focused()
                if width in (390,1440):
                    row = page.locator('.action-row').first
                    row.get_by_role('button',name='Preview for Jira').click()
                    expect(row.get_by_role('button',name='Ready to sync: Jira')).to_be_visible()
                    if options.captures:
                        page.screenshot(path=options.captures/f'FollowThrough-preview-{width}.png',animations='disabled')
                    # Reset only the test context (not the app) for subsequent viewports.
                    page.evaluate('localStorage.clear()')
                    page.emulate_media(reduced_motion='no-preference')
                    page.goto(url+'landing.html')
                    expect(page.locator('.example-inputs')).to_be_visible()
                    generation = page.locator('.relationship').evaluate('''e=>{
                      const labels=document.querySelectorAll('.example-inputs label');
                      labels[1].click(); labels[0].click(); labels[2].click();
                      return {active:e.getAnimations({subtree:true}).length, state:e.dataset.kind};
                    }''')
                    assert generation['state']=='owner' and 1<=generation['active']<=2, generation
                    page.emulate_media(reduced_motion='reduce')
                    assert page.locator('.relationship').evaluate('e=>e.getAnimations({subtree:true}).length')==0
                assert not faults, faults
                print(f'{width}px: landing/workbench, keyboard, touch and no remote traffic passed.')
            page.goto(url+'index.html#/new')
            page.locator('#mtitle').fill('Caption review')
            page.locator('#mdate').fill('2026-11-20')
            page.locator('#mtranscript').fill("Ana 09:10: I'll write the launch notes by Friday.")
            page.locator('[data-action="extract"]').click()
            page.locator('[data-action="save-meeting"]').click()
            expect(page.locator('h1')).to_have_text('Caption review')
            expect(page.locator('.action-row')).to_have_count(1)
            page.locator('.source-jump').click()
            expect(page.locator('.selected-source')).to_contain_text('launch notes')
            assert not faults, faults
            print('New transcript, extraction, save, source focus: passed.')
            browser.close()
    finally:
        server.shutdown()
        server.server_close()

if __name__ == "__main__":
    main()
