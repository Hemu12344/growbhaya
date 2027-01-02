"""Run only via server/scripts/dual-registration.mjs. All identity providers are fakes."""
import os, re, shutil, sys
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect

base = sys.argv[1]
assert urlparse(base).hostname == '127.0.0.1'
shots = os.getenv('ENTRY_SHOTS')
errors = []

def snap(p,name):
    p.evaluate("document.fonts.ready")
    assert p.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),name
    if shots:
        viewport=p.viewport_size
        if name.startswith('work-') or name in ('first-builder','first-saved','first-market','new-edit','store-review'):
            height=p.evaluate("document.documentElement.scrollHeight")
            p.set_viewport_size({**viewport,'height':max(viewport['height'],height)})
            p.evaluate("window.scrollTo({top:0,behavior:'instant'})")
        p.screenshot(path=str(Path(shots)/(name+'.png')),full_page=True,animations='disabled')
        if p.viewport_size!=viewport:
            p.set_viewport_size(viewport)

def try_photo(p,adjust=False):
    sample=Path(__file__).resolve().parents[1]/'public/growth/meadow.webp'
    p.locator('.cp-photo input[type=file]').set_input_files(sample)
    expect(p.locator('.cp-dialog')).to_be_visible()
    if adjust:
        p.locator('.cp-adjust input').press('ArrowRight')
        for _ in range(5):p.locator('.cp-area').press('ArrowRight')
        p.locator('.cp-area').press('ArrowDown')
        if shots:
            p.screenshot(path=str(Path(shots)/'first-crop.png'),animations='disabled')
    p.locator('.cp-apply').click()
    expect(p.locator('.cp-actions img')).to_be_visible()
    src=p.locator('.cp-actions img').get_attribute('src')
    assert src.startswith('data:image/jpeg;base64,') and len(src)<=215000
    return src

def local(route):
    if not route.request.url.startswith(base+'/'):
        errors.append(urlparse(route.request.url).hostname)
        return route.abort()
    route.continue_()

def mobile(p,kind,number,intent):
    tel=p.locator('input[type=tel]')
    expect(tel).to_be_visible()
    expect(p.locator('input[type=email]')).to_have_count(0)
    snap(p,intent+'-phone')
    tel.fill(number)
    with p.expect_response('**/auth/mobile/'+kind+'/send') as sent:
        p.locator('.gb-intake .ga-submit').click()
    assert sent.value.ok,sent.value.status
    expect(p.locator('.gb-otp-demo')).to_have_attribute('data-story',intent)
    snap(p,intent+'-sms')
    code=p.request.get(base+'/fixture/sms').json()['code']
    with p.expect_response('**/auth/mobile/'+kind+'/verify') as verified:
        if kind=='first':
            p.evaluate('(value)=>window.deliver(value)',code)
        else:
            p.locator('input[autocomplete=one-time-code]').fill(code)
    assert verified.value.ok,verified.value.status
    assert number not in p.url and number not in p.evaluate('JSON.stringify([sessionStorage,localStorage])')
    if kind=='first':
        proof=verified.value.json()['data']['proof']
        assert proof not in p.url and proof not in p.evaluate('JSON.stringify([sessionStorage,localStorage])')
        assert not p.evaluate("localStorage.getItem('rankai_token')")

v2='--v2' in sys.argv
store_ai='--store-design' in sys.argv
adaptive='--action-design' in sys.argv
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which('chromium') or shutil.which('google-chrome'))
    for idx,(intent,lang,width) in enumerate([('local','hi',360),('web','hinglish',390),('team','en',1280)]):
        if adaptive and intent!='local':
            continue
        if (store_ai or '--work' in sys.argv or '--trial-site' in sys.argv) and not idx:
            lang,width='en',390
        p=browser.new_page(viewport={'width':width,'height':860},service_workers='block',reduced_motion='reduce')
        p.set_default_timeout(15000)
        p.on('pageerror',lambda e:errors.append(str(e)[:80]))
        p.route('**/*',local)
        p.add_init_script("""window.OTPCredential=class {}
          Object.defineProperty(navigator,'credentials',{value:{
            get(){return new Promise(resolve=>{window.deliver=code=>resolve({code})})}
          }})
          window.google={accounts:{id:{
            initialize(options){this.options=options},
            renderButton(target){
              const btn=document.createElement('button')
              btn.textContent='Google (test)'
              btn.onclick=()=>this.options.callback({credential:this.options.nonce})
              target.appendChild(btn)
            }
          }}}""")
        if v2:
            p.goto(base+'/?lang='+lang)
            p.locator('.v2-grid>a').nth(idx).click()
            panel=p.locator('.v2-form')
            if not idx and '--work' in sys.argv:
                snap(p,'work-entry')
                panel.locator('.ls-operations').click()
            elif not idx:panel.locator('fieldset button').nth(0 if '--store' in sys.argv else 1).click()
            values=[['Kalaa','Jaipur','Artist','Prints'],['kalaa.in','Jaipur','Get enquiries'],['North','Owner','4','Report review']][idx]
            if store_ai and not idx:values=['Kalaa','Jaipur','Handmade ceramics','Clay mugs, Tea bowls, Vases']
            for j,value in enumerate(values):panel.locator('input').nth(j).fill(value)
            panel.locator('.v2-go').click()
            expect(panel.locator('dd').first).to_contain_text(values[0])
            panel.locator('.v2-go').click()
            if not idx:mobile(p,'first','9000000020',intent)
        else:
            with p.expect_response('**/api/site') as site:
                p.goto(base+'/login?mode=register&lang='+lang)
            assert site.value.json()['dualSignup']
            expect(p.locator('.gb-path')).to_have_count(0)
            expect(p.locator('.gb-language-start button')).to_have_count(3)
            snap(p,intent+'-language')
            p.locator('[data-language='+lang+']').click()
            expect(p.locator('.gb-path')).to_have_count(3)
            snap(p,intent+'-choice')
            if intent=='local':
                p.evaluate('''void (window.SpeechRecognition=class {
                  start(){this.onresult({results:[[{transcript:'मेरा थोक का व्यापार है'}]]});this.onend()}
                  stop(){} abort(){}
                })''')
                p.once('dialog',lambda d:d.accept())
                p.locator('.gb-speak').click()
            else:
                p.locator('.gb-path').nth(idx).click()
            if intent=='local':
                expect(p.locator('[data-prompt=work] textarea')).to_be_visible()
                expect(p.locator('form, input[type=tel]')).to_have_count(0)
                snap(p,'first-question')
                if p.locator('.fw-listen').count():
                    p.evaluate('''void (window.speechSynthesis.speak=utterance=>{window.readOut=utterance.text})''')
                    p.locator('.fw-listen').click()
                    assert p.evaluate('window.readOut')=='आप क्या काम करते हैं?'
                work='खेतों का ड्रोन सर्वे और मिट्टी की जाँच'
                p.evaluate("""text=>{window.SpeechRecognition=class {
                  start(){this.onresult({results:[[{transcript:text,confidence:.97}]]});this.onend()}
                  stop(){} abort(){}
                }}""",work)
                p.once('dialog',lambda d:d.accept())
                p.locator('.fw-speak').click()
                mobile(p,'first','९०००००००२०',intent)
                assert work not in p.evaluate('JSON.stringify([sessionStorage,localStorage,location.href])')
        expect(p.locator('.ga-google button').first).to_be_visible()
        snap(p,intent+'-account')
        if intent=='local':
            expect(p.locator('input[name=password],input[name=email]')).to_have_count(0)
            p.locator('.gb-code-option').click()
        with p.expect_response('**/api/account/verify') as sent:
            if intent=='web':
                p.get_by_text('Google (test)').click()
            else:
                for name,value in [('name','Example Owner'),('email',intent+'@example.invalid'),('password','Example-only-2026')]:
                    p.locator('input[name='+name+']').fill(value)
                    p.locator('form .ga-submit').click()
        assert sent.value.ok,sent.value.status
        expect(p.locator('.verify-code')).to_be_visible()
        expect(p.locator('.gs-shell')).to_have_count(0)
        snap(p,intent+'-email')
        with p.expect_response('**/api/account/otp') as checked:
            p.locator('.verify-code').fill(p.request.get(base+'/fixture/email').json()['code'])
        assert checked.value.ok,checked.value.status
        if intent!='local':
            expect(p.locator('.gs-shell')).to_have_count(0)
            mobile(p,'member','900000002'+str(idx),intent)
        expect(p.locator('.gs-shell')).to_be_visible()
        snap(p,intent+'-ready')
        if v2:
            if intent=='local':
                expect(p.locator('.gs-shell')).to_contain_text('Kalaa')
                expect(p.locator('.gb-wishes [aria-pressed=true],.gb-looks [aria-pressed=true]')).to_have_count(0)
                if store_ai:
                    from store_design import initial
                    initial(p,snap)
            else:
                expect(p.locator('.gs-shell')).to_contain_text(values[-1])
                p.locator('.gs-shell form button[type=button]').last.click()
                for index,value in enumerate(['Kalaa','Studio','Jaipur','India']):
                    p.locator('.gs-shell label input[maxlength]').nth(index).fill(value)
            with p.expect_response('**/experience/*/confirm') as created:
                p.locator('.gs-shell .gs-primary').last.click()
            assert created.value.status==201,(intent,created.value.status)
            p.wait_for_url('**/dashboard**')
            if idx:expect(p.locator('.gd-desk')).to_be_visible()
            else:expect(p.locator('body')).to_contain_text('Kalaa')
            expect(p.locator('.gb-trial-line time')).to_be_visible()
            if not idx and '--work' in sys.argv:
                from work_desk import check
                check(p,snap)
                assert not errors,errors
                p.close()
                continue
            if not idx:expect(p.locator('.gs-today h1')).to_have_text('Kalaa')
            p.wait_for_load_state('networkidle')
            if not idx:
                if store_ai:
                    from store_design import edit
                    edit(p,snap)
                    assert not errors,errors
                    p.close()
                    continue
                if '--store' in sys.argv:
                    expect(p.locator('.gs-next a')).to_have_attribute('href',re.compile('tool=market'))
                else:
                    expect(p.locator('.gs-next a')).to_have_attribute('href',re.compile('tool=editor'))
                    expect(p.locator('.gs-today')).not_to_contain_text('दुकान')
                    if '--trial-site' in sys.argv:
                        from website_start import trial
                        trial(p,snap)
            snap(p,'verified-store' if not idx and '--store' in sys.argv else 'verified-'+intent)
            print('PASS V2',intent,'verification, profile and dashboard',flush=True)
            p.close()
            continue
        if adaptive:
            from action_design import check_design
            check_design(p,snap)
            assert not errors,errors
            p.close()
            break
        if intent=='local':
            for phrase in ['दुकान या वेबसाइट','दुकान','वेबसाइट']:
                p.evaluate('''void(window.SpeechRecognition=class{
                    start(){this.onresult({results:[[{transcript:window.spokenPath,confidence:.97}]]});this.onend()}
                    stop(){} abort(){}
                })''')
                p.evaluate('text=>{window.spokenPath=text}',phrase)
                expect(p.locator('.lc-choice button')).to_have_count(2)
                p.once('dialog',lambda d:d.accept())
                p.locator('.lc-choice + .fw-speak').click()
                if phrase=='दुकान':
                    expect(p.locator('.lc-sample')).to_be_visible()
                    expect(p.locator('[data-prompt=name]')).to_be_visible()
                    p.reload()
                    expect(p.locator('.lc-sample')).to_be_visible()
                    snap(p,'shop-or-website')
                    p.locator('.fw-screen > .fw-link').first.click()
            choices=p.locator('.fw-layouts button')
            expect(choices).to_have_count(3)
            expect(p.locator('.fw-summary strong')).to_have_text(work)
            expect(choices.first.locator('.ds-cover')).to_have_attribute('data-design','Editorial')
            expect(p.locator('.fw-ai button')).to_be_visible()
            sent_photos=[]
            p.on('request',lambda req:sent_photos.append(req.method) if req.post_data_buffer and b'data:image/' in req.post_data_buffer else None)
            p.locator('.cp-photo input[type=file]').set_input_files({'name':'invalid.jpg','mimeType':'image/jpeg','buffer':b'bad'})
            expect(p.locator('.cp-photo [role=alert]')).to_be_visible()
            src=try_photo(p,True)
            expect(p.locator('.fw-layouts img')).to_have_count(3)
            p.once('dialog',lambda d:d.dismiss())
            p.locator('.fw-ai button').click()
            expect(choices.first.locator('.ds-cover')).to_have_attribute('data-design','Editorial')
            p.once('dialog',lambda d:d.accept())
            p.route('**/experience/simple/first-design',lambda route:route.fulfill(status=503,body='unavailable'),times=1)
            p.locator('.fw-ai button').click()
            expect(p.locator('.fw-start [role=alert]')).to_be_visible()
            expect(choices.first).to_be_enabled()
            p.once('dialog',lambda d:d.accept())
            with p.expect_response('**/experience/simple/first-design') as matched:
                p.locator('.fw-ai button').click()
            assert matched.value.ok,matched.value.status
            expect(choices.first.locator('.ds-cover')).to_have_attribute('data-design','Elegant')
            expect(p.locator('.fw-layouts img')).to_have_count(3)
            p.locator('.cp-remove').click()
            expect(choices.first.locator('.ds-art')).to_have_attribute('data-mark','landscape')
            assert try_photo(p)!=src
            p.locator('.cp-photo input[type=file]').set_input_files(Path(__file__).resolve().parents[1]/'public/growth/merchant.webp')
            expect(p.locator('.cp-dialog')).to_be_visible()
            p.keyboard.press('Escape')
            expect(p.locator('.cp-dialog')).to_have_count(0)
            expect(p.locator('.fw-layouts img')).to_have_count(3)
            snap(p,'first-layouts')
            p.set_viewport_size({'width':1280,'height':850})
            snap(p,'first-desktop')
            p.set_viewport_size({'width':320,'height':800})
            p.evaluate('new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))')
            snap(p,'first-small')
            selected=choices.nth(1).locator('.ds-cover').get_attribute('data-design')
            p.evaluate('''void(window.SpeechRecognition=class{
                start(){this.onresult({results:[[{transcript:'दूसरा डिज़ाइन',confidence:.97}]]});this.onend()}
                stop(){} abort(){}
            })''')
            p.once('dialog',lambda d:d.accept())
            p.locator('.fw-voice-choice button').click()
            p.wait_for_url('**/dashboard/presence?start=first')
            expect(p.locator('.fw-preview .ds-cover')).to_have_attribute('data-design',selected)
            expect(p.locator('.fw-preview .ds-visual img')).to_have_count(1)
            p.reload()
            expect(p.locator('.fw-preview .ds-visual img')).to_have_count(0)
            expect(p.locator('.fw-preview .ds-cover')).to_have_attribute('data-design',selected)
            for field,answer in [('name','धरती साथी'),('city','जयपुर')]:
                p.locator('[data-prompt='+field+'] textarea').fill(answer)
                p.locator('.fw-question .fw-main').click()
                expect(p.locator('.fw-preview')).to_contain_text(answer)
                snap(p,'first-'+field)
            p.locator('.fw-card .fw-link').click()
            expect(p.locator('[data-prompt=name] textarea')).to_have_value('धरती साथी')
            p.locator('.fw-question .fw-main').click()
            expect(p.locator('[data-prompt=city] textarea')).to_have_value('जयपुर')
            p.locator('.fw-question .fw-main').click()
            p.set_viewport_size({'width':1280,'height':850})
            cropped=try_photo(p,True)
            snap(p,'first-private')
            p.locator('.fw-preview .ds-cta button').click()
            p.locator('.fw-customer select').select_option(index=1)
            p.locator('.fw-customer .eq-questions button').last.click()
            expect(p.locator('.fw-customer .eq-inbox')).to_contain_text('खेतों का ड्रोन सर्वे')
            expect(p.locator('.fw-customer .eq-inbox')).to_contain_text('यह काम कब तक हो सकता है?')
            assert not sent_photos
            snap(p,'first-example')
            p.locator('.fw-preview .ds-cta button').click()
            p.set_viewport_size({'width':390,'height':850})
            with p.expect_response('**/experience/simple/confirm') as approved:
                p.locator('.fw-card .fw-main').click()
            assert approved.value.ok,approved.value.status
            expect(p.locator('.gs-designer')).to_be_visible()
            expect(p.locator('.gs-full-site .ds-cover')).to_have_attribute('data-design',selected)
            expect(p.locator('.gs-full-site')).to_contain_text(work)
            expect(p.locator('.gs-industry')).to_have_count(0)
            assert work not in p.evaluate('JSON.stringify(sessionStorage)')
            expect(p.locator('.gs-full-site .ds-visual img')).to_have_count(1)
            assert p.locator('.gs-full-site .ds-visual img').get_attribute('src')==cropped
            assert 'data:image/' not in p.evaluate('JSON.stringify([sessionStorage,localStorage,history.state])')
            p.once('dialog',lambda d:d.dismiss())
            p.locator('.gs-designer .gs-save').click()
            assert not sent_photos
            p.locator('.gs-full-site .pb-item').last.click()
            expect(p.locator('.eq-preview select')).to_have_value('मिट्टी की जाँच')
            p.locator('.eq-questions button').first.click()
            expect(p.locator('.eq-inbox')).to_contain_text('लगभग कितना खर्च आएगा?')
            expect(p.locator('.eq-preview')).to_contain_text('सिर्फ़ उदाहरण')
            assert not sent_photos
            snap(p,'first-builder')
            p.once('dialog',lambda d:d.accept())
            with p.expect_response(lambda r:'/api/presence/manage/' in r.url and r.request.method=='PUT') as saved:
                p.locator('.gs-designer .gs-save').click()
            assert saved.value.ok,saved.value.status
            draft=saved.value.json()
            assert not draft.get('live') and draft['draft']['studioDesign']==selected
            assert draft['draft']['studioMark']=='landscape'
            assert sent_photos==['PUT'] and draft['draft']['photos']==[{'src':cropped,'alt':'धरती साथी'}]
            print('PASS customer photo, local crop, AI privacy, reload, rejected save and approved private draft',flush=True)
            assert draft['draft']['catalogue']==['खेतों का ड्रोन सर्वे','मिट्टी की जाँच']
            expect(p.locator('.gs-add-button:not(.gs-open-market)')).to_be_visible()
            expect(p.locator('.gs-designer .ds-photo')).to_have_count(0)
            snap(p,'first-saved')
            def try_import(revision):
                return p.evaluate('''async (url)=> (await fetch(url, {headers: {Authorization: 'Bearer '+localStorage.getItem('rankai_token')}})).status''',
                                  saved.value.url+'/market?websiteRevision='+str(revision))
            assert try_import(0)==400
            assert try_import(draft['revision']+1)==409
            with p.expect_response(lambda r:'/market?websiteRevision=' in r.url) as market:
                p.locator('.gs-open-market').click()
            assert market.value.ok
            summary=market.value.json()
            assert summary['revision']==0 and not summary.get('visible') and not summary.get('slug')
            assert [x['name'] for x in summary['draft']['items']]==draft['draft']['catalogue']
            expect(p.locator('.mk-ready div')).to_have_count(2)
            expect(p.locator('.mk-source')).to_contain_text('अभी कुछ भी साझा नहीं हुआ है')
            snap(p,'first-market')
            p.locator('.mk-panel fieldset .mk-primary').click()
            expect(p.locator('.mk-panel .mk-list')).to_be_visible()
            expect(p.locator('.mk-link')).to_have_count(0)
            p.locator('.mk-source button').click()
            expect(p.locator('.gs-open-market')).to_be_visible()
            p.locator('.gs-open-market').click()
            expect(p.locator('.mk-source')).to_contain_text('पहले वाली दुकान सुरक्षित है')
            print('PASS saved site to trial store, no hosting, no link and no overwrite',flush=True)
            print('PASS spoken work, niche activity, three looks, reload, owner review and private draft',flush=True)
        print('PASS',lang,intent,'both codes, automatic continuation and onboarding',flush=True)
        p.evaluate('localStorage.clear()')
        p.goto(base+'/login?start='+intent+'&lang='+lang)
        expect(p.locator('.gb-login input:visible')).to_have_count(1)
        expect(p.locator('input[name=password]')).to_have_count(0)
        snap(p,intent+'-identifier')
        address=['+91 ९०००००००२०','web@example.invalid','9000000022'][idx]
        p.locator('input[name=username]').fill(address)
        p.locator('.gb-login .ga-submit').click()
        expect(p.locator('.gb-login .gb-code-option')).to_be_visible()
        snap(p,intent+'-methods')
        if intent=='team':
            p.locator('input[name=password]').fill('Example-only-2026')
            with p.expect_response('**/api/auth/login') as signed:
                p.locator('.gb-login .ga-submit').click()
        else:
            with p.expect_response('**/api/auth/login/code/send') as sent:
                p.locator('.gb-login .gb-code-option').click()
            assert sent.value.ok
            expect(p.locator('input[autocomplete=one-time-code]')).to_be_visible()
            snap(p,intent+'-login-code')
            code=p.request.get(base+'/fixture/'+('sms' if idx==0 else 'email')).json()['code']
            with p.expect_response('**/api/auth/login/code/verify') as signed:
                if idx==0:p.evaluate('(value)=>window.deliver(value)',code)
                else:p.locator('input[autocomplete=one-time-code]').fill(code)
        assert signed.value.ok,signed.value.status
        p.wait_for_function("Boolean(localStorage.getItem('rankai_token'))")
        assert address not in p.url
        print('PASS unified login',intent,flush=True)
        p.close()
    assert not errors,errors
    browser.close()
