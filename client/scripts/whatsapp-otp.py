"""Only synthetic, in-memory WhatsApp and inbox, on loopback."""
import os,sys,shutil,re
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
base=sys.argv[1]
assert re.fullmatch(r'http://127\.0\.0\.1:\d+',base)
shots=os.getenv('ENTRY_SHOTS')
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which('chromium') or shutil.which('google-chrome'))
    p=browser.new_page(viewport={'width':360,'height':870},reduced_motion='reduce')
    p.set_default_timeout(12500)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort())
    p.add_init_script("""window.OTPCredential=class {}
      Object.defineProperty(navigator,'credentials',{value:{get(){window.smsRequested=true}}})
      window.google={accounts:{id:{initialize(){},renderButton(el){
        const b=document.createElement('button');b.textContent='Google (test)';el.appendChild(b)
      }}}}""")
    def shot(name):
        for width in [320,390,1280]:
            p.set_viewport_size({'width':width,'height':920})
            p.evaluate("document.fonts.ready")
            assert p.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),(name,width)
            if shots:p.screenshot(path=str(Path(shots)/(name+str(width)+'.png')),full_page=True)
        p.set_viewport_size({'width':390,'height':920})
    def mobile(path):
        with p.expect_response('**/api/auth/'+path+'/send') as sent:
            p.locator('.gb-whatsapp').click()
        assert sent.value.ok and sent.value.request.post_data_json['delivery']=='whatsapp'
        code=p.locator('input[autocomplete=one-time-code]')
        expect(code).to_be_visible()
        assert not p.evaluate("Boolean(window.smsRequested)")
        if path=='mobile/first':shot('wa-code')
        value=p.request.get(base+'/fixture/wa').json()['code']
        with p.expect_response('**/api/auth/'+path+'/verify') as checked:
            code.fill(value[:3]+' '+value[3:])
        assert checked.value.ok
    p.goto(base+'/login?mode=register&lang=hi')
    p.locator('[data-language=hi]').click()
    p.locator('.gb-path').first.click()
    expect(p.locator('.ga-google button')).to_be_visible()
    expect(p.locator('.gb-channel-email')).to_be_visible()
    shot('wa-start')
    p.locator('input[type=tel]').fill('९०००००००४३')
    mobile('mobile/first')
    p.locator('.gb-code-option').click()
    with p.expect_response('**/api/account/verify') as sent:
        for name,value in [('name','Test shop'),('email','testwa@example.invalid'),('password','Only-Test-Example-2026')]:
            p.locator('input[name='+name+']').fill(value)
            p.locator('form .ga-submit').click()
    assert sent.value.ok
    p.locator('.verify-code').fill(p.request.get(base+'/fixture/email').json()['code'])
    expect(p.locator('.gs-shell')).to_be_visible()
    p.evaluate('localStorage.clear()')
    p.goto(base+'/login?start=local&lang=hinglish')
    expect(p.locator('.gb-whatsapp')).to_be_visible()
    expect(p.locator('.ga-google button')).to_be_visible()
    shot('wa-login')
    p.locator('.gb-channel-email').click()
    expect(p.locator('input[name=username]')).to_have_attribute('type','email')
    p.locator('.gb-channel-email').click()
    p.locator('input[name=username]').fill('+91 9000000043')
    mobile('login/code')
    p.wait_for_function("Boolean(localStorage.getItem('rankai_token'))")
    assert not errors,errors
    browser.close()
