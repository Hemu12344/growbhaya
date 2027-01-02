"""Run only against a local production build. Never contact a real account."""
import os, shutil, time
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright,expect
base='http://127.0.0.1:4316'
def route(r):
    req=r.request
    if not req.url.startswith(base+'/'): return r.abort()
    if urlparse(req.url).path=='/api/site': return r.fulfill(json={'content':{'pages':{}}})
    if '/api/' in req.url:return r.abort()
    return r.continue_()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'))
    for width in [320,390,768,1360]:
        page=browser.new_page(viewport={'width':width,'height':920},reduced_motion='reduce')
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.route('**/*',route)
        for n in range(25):
            try:
                page.goto(base+'/?lang=hinglish')
                break
            except Exception:
                if n==24: raise
                time.sleep(.5)
        def fit():
            page.evaluate("document.fonts.ready")
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(page.url,width)
        cards=page.locator('.v2-grid>a')
        expect(cards).to_have_count(3)
        for language in ['hi','en','hinglish']:
            page.locator('.v2-entry select').select_option(language)
            fit()
        if os.getenv('SCREEN_DIR'): page.screenshot(path=os.environ['SCREEN_DIR']+'/home'+str(width)+'.png',full_page=True)
        for i,(path,values) in enumerate([('local-business',['Kalaa','Jaipur','Art','Prints']),('business-growth',['kalaa.in','Jaipur','More enquiries']),('agencies',['Kalaa','Manager','4','Reports'])]):
            cards.nth(i).click()
            page.wait_for_url('**/'+path+'?lang=hinglish')
            panel=page.locator('.v2-form')
            if not i:
                expect(panel.locator('fieldset button')).to_have_count(2)
                expect(panel.locator('input,img,[aria-pressed=true]')).to_have_count(0)
                panel.locator('fieldset button').last.click()
                assert panel.locator('input').evaluate_all("fields=>fields.length===4&&fields.every(f=>!f.value&&!f.placeholder)")
            else:expect(panel.locator('fieldset')).to_have_count(0)
            for j,value in enumerate(values):panel.locator('input').nth(j).fill(value)
            panel.locator('.v2-go').click()
            expect(panel.locator('dd').first).to_contain_text(values[0])
            if not i:
                panel.locator('dd button').nth(2).click()
                expect(panel.locator('input').nth(2)).to_be_focused()
                expect(panel.locator('input').first).to_have_value(values[0])
                panel.locator('.v2-go').click()
            assert values[0] not in page.url
            fit()
            if os.getenv('SCREEN_DIR') and width==390:page.screenshot(path=os.environ['SCREEN_DIR']+'/'+path+'.png',full_page=True)
            panel.locator('.v2-go').click()
            page.wait_for_url('**/login?mode=register&start='+['local','web','team'][i]+'&lang=hinglish')
            page.goto(base)
        assert not errors,errors
        print('PASS first click, review and signup route',width)
        page.close()
    browser.close()
