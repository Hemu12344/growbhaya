"""Public registration with synthetic email. Run through server/scripts/guided-registration.mjs."""
import re
from pathlib import Path
from urllib.parse import urlparse
import os, shutil, sys
from playwright.sync_api import sync_playwright, expect

base = sys.argv[1]
assert urlparse(base).hostname == '127.0.0.1'
shots = os.getenv('ENTRY_SHOTS')
errors, registrations, approvals = [], [], []

def local(route):
    req = route.request
    if not req.url.startswith(base+'/') or '/api/auth/mobile/' in req.url:
        errors.append(urlparse(req.url).path)
        return route.abort()
    if req.url.endswith('/api/auth/register'):
        registrations.append(req.post_data_json)
    if req.url.endswith('/api/experience/simple/confirm'):
        approvals.append(req.post_data_json)
    route.continue_()

def snap(page, name):
    page.evaluate("document.fonts.ready")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),name
    if shots:
        page.screenshot(path=str(Path(shots)/(name+'.png')),animations="disabled",full_page=not name.startswith("counter") and name not in ("shop","store-owner","store-share","store-ready"))

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium') or shutil.which('google-chrome'))
    def new_page(language,width=390):
        p=browser.new_page(viewport={"width":width,"height":890},reduced_motion="reduce",service_workers="block")
        p.route('**/*',local)
        p.on('pageerror',lambda e: errors.append(str(e)[:100]))
        p.goto(base+'/login?mode=register&lang='+language)
        expect(p.locator('.gb-language-start button')).to_have_count(3)
        p.locator('[data-language='+language+']').click()
        expect(p.locator('.gb-path')).to_have_count(3)
        expect(p.locator('input')).to_have_count(0)
        return p
    def details(p,intent):
        if intent=='local':
            expect(p.locator('.gb-sms-state')).to_be_visible()
            expect(p.locator('input')).to_have_count(0)
            p.locator('.gb-code-option').click()
        p.locator('input[name=name]').fill('Example Owner')
        p.locator('form .ga-submit').click()
        p.locator('input[name=email]').fill(intent+'@example.invalid')
        p.locator('form .ga-submit').click()
    def register(p,intent,language):
        details(p,intent)
        expect(p.locator('input[name=password]')).to_have_value('')
        p.locator('input[name=password]').fill('Synthetic-only-2026')
        with p.expect_response('**/api/account/verify') as sent:
            p.locator('form .ga-submit').click()
        assert sent.value.ok
        assert registrations[-1]['signup']=={'intent':intent,'language':language}
        assert 'मीरा' not in str(registrations[-1])
        expect(p.locator('.gb-otp-demo')).to_have_attribute('data-story',intent)
        expect(p.locator('.gb-otp-demo')).to_have_attribute('data-motion','false')
        snap(p,'verify-'+intent)
        with p.expect_response('**/api/account/otp') as verified:
            p.locator('.verify-code').fill(p.request.get(base+'/fixture/email').json()['code'])
        assert verified.value.ok
        expect(p.locator('.gs-shell')).to_be_visible(timeout=15000)
    p=new_page('hi',320)
    snap(p,'welcome')
    p.locator('.gb-path').first.click()
    expect(p.locator('.gs-chat textarea')).to_be_visible()
    p.evaluate("""void (window.SpeechRecognition=class {
        start(){window.recognitionLanguage=this.lang;this.onresult({results:[[{transcript:'मीरा कैफ़े'}]]});this.onend()}
        stop(){} abort(){}
    })""")
    p.once('dialog',lambda d:d.dismiss())
    p.locator('.gs-reply button').click()
    expect(p.locator('textarea')).to_have_value('')
    p.once('dialog',lambda d:d.accept())
    p.locator('.gs-reply button').click()
    assert p.evaluate('window.recognitionLanguage')=='hi-IN'
    expect(p.locator('.gs-chat>button').first).to_contain_text('मीरा कैफ़े')
    expect(p.locator('textarea')).to_have_value('')
    p.locator('textarea').fill('owner@example.invalid')
    p.locator('.gs-primary').click()
    expect(p.get_by_role('alert')).to_be_visible()
    p.locator('textarea').fill('आगरा')
    p.locator('.gs-primary').click()
    snap(p,'spoken')
    def say(words):
        p.evaluate('''value=>{window.SpeechRecognition=class {
            start(){this.onresult({results:[[{transcript:value}]]});this.onend()}
            stop(){} abort(){}
        }}''',words)
        p.once('dialog',lambda d:d.accept())
        p.locator('.gs-reply button').click()
    say('कॉफ़ी और चाय')
    say('चाय, लस्सी')
    expect(p.locator('.gs-items button')).to_have_count(3)
    p.locator('.gs-items button').last.click()
    p.locator('textarea').fill('समोसा')
    p.locator('.gs-item-actions button').click()
    expect(p.locator('.gs-items button')).to_have_count(3)
    snap(p,'many-items')
    p.locator('.gs-primary').click()
    expect(p.locator('.gb-shop-sample')).to_have_attribute('data-look','Editorial')
    expect(p.locator('.gb-products span')).to_have_text(['कॉफ़ी','चाय','समोसा'])
    expect(p.locator('.gb-looks button')).to_have_count(3)
    p.locator('.gb-looks button').nth(1).click()
    p.locator('.gb-wishes button').nth(1).click()
    p.locator('.gb-wishes button').nth(2).click()
    snap(p,'design-hi')
    p.get_by_role('button',name='Hinglish',exact=True).click()
    expect(p.locator('.gb-shop-sample')).to_have_attribute('data-look','Modern')
    expect(p.locator('.gb-wishes [aria-pressed=true]')).to_have_count(2)
    assert not registrations and not approvals
    assert 'मीरा' not in p.evaluate('JSON.stringify([localStorage,sessionStorage])')
    p.set_viewport_size({"width":1366,"height":960})
    snap(p,'design-hinglish')
    p.locator('.ga-submit').click()
    details(p,'local')
    p.locator('input[name=password]').fill('temporary')
    p.get_by_role('button',name='Preview par wapas jaayein').click()
    expect(p.locator('.gb-wishes [aria-pressed=true]')).to_have_count(2)
    p.locator('.ga-submit').click()
    expect(p.locator('input[name=password]')).to_have_count(0)
    p.set_viewport_size({"width":390,"height":920})
    register(p,'local','hinglish')
    p.reload()
    expect(p.locator('.gb-shop-sample')).to_contain_text('मीरा कैफ़े')
    expect(p.locator('.gb-wishes [aria-pressed=true]')).to_have_count(2)
    expect(p.locator('.gb-verify-hold')).to_contain_text('GST')
    assert not approvals
    snap(p,'review')
    p.get_by_role('button',name='Haan, save karein').click()
    p.wait_for_url('**/dashboard?business=*',timeout=15000)
    assert len(approvals)==1 and approvals[0]['approved'] is True
    assert 'मीरा' not in p.evaluate('JSON.stringify(sessionStorage)')
    website=p.get_by_role('link',name='Meri website taiyar karein')
    expect(website).to_be_visible(timeout=15000)
    expect(p.locator('.mc-home')).to_be_visible()
    expect(p.locator('.mc-store strong')).to_contain_text('3 / 5')
    expect(p.locator('.mc-share')).to_have_count(0)
    expect(p.locator('.mc-home a[href*="tool=orders"]')).to_have_count(0)
    snap(p,'shop')
    hub=p.url
    p.locator('a[href*="tool=market"]').first.click()
    expect(p.locator('.mk-ready>div')).to_have_count(3,timeout=15000)
    expect(p.locator('.mk input')).to_have_count(0)
    snap(p,'store-ready')
    p.locator('.mk-edit').click()
    expect(p.locator('.mk-inputs input')).to_have_count(6,timeout=15000)
    p.locator('.mk-inputs input').nth(1).fill('३५.५०')
    snap(p,'store-owner')
    p.locator('.mk-panel .mk-primary').click()
    expect(p.locator('.mk-cover h1')).to_have_text('मीरा कैफ़े')
    p.locator('.mk-panel .mk-primary').click()
    link=p.locator('.mk-link a[target="_blank"]')
    expect(link).to_be_visible()
    expect(p.locator('.mk-link img')).to_be_visible()
    url=link.get_attribute('href')
    snap(p,'store-share')
    buyer=browser.new_page(viewport={"width":360,"height":860},service_workers="block")
    buyer.route('**/*',local)
    buyer.on('pageerror',lambda e:errors.append(str(e)[:100]))
    buyer.goto(url)
    expect(buyer.locator('.mk-product')).to_have_count(3)
    expect(buyer.locator('.mk-cover')).to_have_attribute('data-kind','food')
    buyer.locator('.mk-product').first.locator('button').last.click()
    buyer.locator('.mk-product').first.locator('button').last.click()
    expect(buyer.locator('.mk-total b')).to_have_text('₹71')
    buyer.locator('select').select_option('hi')
    buyer.locator('[name=name]').fill('Example Buyer')
    buyer.locator('[name=mobile]').fill('९००००००००१')
    buyer.locator('[name=consent]').check()
    snap(buyer,'store-buyer')
    buyer.locator('.mk-primary').click()
    expect(buyer.locator('.mk-notice')).to_be_visible()
    buyer.set_viewport_size({'width':1280,'height':850})
    snap(buyer,'enquiry-sent')
    p.locator('.mk-preview button').click()
    expect(p.locator('.gs-full-site')).to_contain_text('₹35.50')
    expect(p.locator('.gs-templates button').nth(1)).to_have_attribute('aria-pressed','true',timeout=15000)
    expect(p.locator('.gs-designer input:visible,.gs-designer textarea:visible')).to_have_count(0)
    p.evaluate('''()=>{window.SpeechRecognition=class {
        start(){this.onresult({results:[[{transcript:'हरा रंग',confidence:0.95}]]});this.onend()}
        stop(){} abort(){}
    }}''')
    p.once('dialog',lambda d:d.accept())
    p.locator('.ds-mic').click()
    expect(p.locator('.ds-cover')).to_have_attribute('data-tone','Forest')
    p.locator('.ds-voice [aria-label="Wapas karein"]').click()
    expect(p.locator('.gs-templates button').nth(1)).to_have_attribute('aria-pressed','true')
    assert p.locator('.pb-item').first.bounding_box()['width']>280
    if shots:
        p.evaluate('window.scrollTo(0,0)')
        p.screenshot(path=str(Path(shots)/'voice-preview.png'),animations='disabled')
        p.locator('.ds-cover').screenshot(path=str(Path(shots)/'cover.png'))
    picture=p.locator('.ds-cover').screenshot()
    p.locator('.ds-photo input').set_input_files({'name':'shop.png','mimeType':'image/png','buffer':picture})
    expect(p.locator('.ds-visual img')).to_be_visible()
    p.locator('.ds-photo button').click()
    expect(p.locator('.ds-visual img')).to_have_count(0)
    p.once('dialog',lambda d:d.accept())
    p.locator('.gs-save').click()
    expect(p.locator('.gb-verify-hold')).to_contain_text('GST')
    snap(p,'builder')
    p.goto(hub)
    expect(p.locator('.mc-hero a')).to_have_attribute('href',re.compile('filter=New'))
    expect(p.locator('.mc-share a').first).to_have_attribute('href',re.compile('https://wa.me/'))
    expect(p.locator('.mc-store a[target=_blank]').last).to_have_attribute('href',url)
    for width in [320,390,1280]:
        p.set_viewport_size({'width':width,'height':970})
        snap(p,'counter'+str(width))
    p.set_viewport_size({'width':390,'height':890})
    p.locator('.mc-share a').last.click()
    expect(p.locator('.mk-link img')).to_be_visible()
    expect(p.locator('.mk-preview')).to_have_count(0)
    p.once('dialog',lambda d:d.accept())
    p.locator('.mk-link > button').click()
    expect(p.locator('.mk-link')).to_have_count(0)
    buyer.reload()
    expect(buyer.locator('.mk[role=status]')).to_contain_text('unavailable')
    buyer.close()
    print('PASS trial catalogue, prices, owner approval, QR, Hindi buyer, enquiry and hide')
    p.goto(hub)
    expect(p.locator('.mc-home')).to_be_visible()
    expect(p.locator('.mc-share')).to_have_count(0)
    p.locator('.gs-today').get_by_role('link',name='Meri website').click()
    expect(p.locator('.gs-full-site')).to_contain_text('₹35.50')
    print('PASS approved store to first private website, existing draft preserved after link retirement')
    checks=p.locator('.mk-panel').filter(has_text='Verification test')
    for i,expected in [(0,'UDYAM ✓ · AADHAAR ✓ · GST ○'),(1,'UDYAM ✓ · AADHAAR ✓ · GST ✓'),
                       (2,'UDYAM ○ · AADHAAR ○ · GST ○'),(3,'UDYAM ○ · AADHAAR ○ · GST ○')]:
        with p.expect_response('**/check-rehearsal') as response:
            checks.locator('button').nth(i).click()
        assert response.value.ok
        expect(checks.locator('[role=status]')).to_have_text(expected)
        if i==0 and shots: checks.screenshot(path=str(Path(shots)/'check-panel.png'))
    result=p.evaluate("""async()=>{
      const headers={Authorization:'Bearer '+localStorage.getItem('rankai_token'),'Content-Type':'application/json'}
      const url='/api/presence/manage/'+new URL(location.href).searchParams.get('business')
      const page=await (await fetch(url,{headers})).json()
      const body=JSON.stringify({action:'publish',revision:page.revision,profile:page.draft,ownerApproved:true})
      const res=await fetch(url,{method:'PUT',headers,body})
      const entry=await fetch('/api/experience/entry/confirm',{method:'POST',headers,body:'{}'})
      const access=await fetch('/api/experience',{method:'PATCH',headers,body:'{"mode":"advanced"}'})
      return [res.status,(await res.json()).code,page.verificationPending,entry.status,access.status]
    }""")
    assert result==[409,'MANAGED_VERIFICATION_REQUIRED',['udyam','aadhaar','gst'],404,403],result
    p.close()
    print('PASS guest voice, no contact data, three designs, account-scoped review, private save, server enforcement')
    for intent,index,language,heading in [('web',1,'hi','आपकी वेबसाइट कौन सी है?'),('team',2,'en','Start with one business')]:
        p=new_page(language)
        p.locator('.gb-path').nth(index).click()
        register(p,intent,language)
        expect(p.locator('.gs-content h1')).to_have_text(heading)
        snap(p,intent)
        p.close()
    print('PASS professional registration, Hindi URL and English first client')
    assert not errors, errors
    browser.close()
