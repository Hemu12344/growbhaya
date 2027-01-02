"""Isolated Chromium check. Uses the fake provider in dual-registration.mjs."""
from playwright.sync_api import expect


def check_design(p, snap):
    p.locator('[data-path=store]').click()
    choices=p.locator('.ap-options .ap-use')
    expect(choices).to_have_count(3)
    choices.first.click()
    expect(p.locator('.lc-sample')).to_be_visible()
    p.locator('.fw-screen > .fw-link').first.click()
    p.locator('[data-path=website]').click()
    expect(choices).to_have_count(3)
    def generate():
        p.once('dialog',lambda d:d.accept())
        with p.expect_response('**/experience/simple/action-design') as result:
            p.locator('.ap-tools button').first.click()
        assert result.value.ok,result.value.status
        expect(choices.first.locator('.ap-sample')).to_have_attribute('data-design','Elegant')
    p.once('dialog',lambda d:d.dismiss())
    p.locator('.ap-tools button').first.click()
    expect(p.locator('.ap-panel [role=status]')).not_to_contain_text('Gemini')
    generate()
    snap(p,'options-mobile')
    p.set_viewport_size({'width':1300,'height':910})
    snap(p,'options-desktop')
    p.set_viewport_size({'width':390,'height':850})
    p.locator('.ap-option summary').first.click()
    p.locator('.ap-option select').nth(1).select_option('violet')
    p.evaluate('''void(window.SpeechRecognition=class{
        start(){this.onresult({results:[[{transcript:'पहला डिज़ाइन',confidence:.97}]]});this.onend()}
        stop(){} abort(){}
    })''')
    p.once('dialog',lambda d:d.accept())
    p.locator('.ap-tools button').last.click()
    expect(p.locator('.fw-preview .ds-cover')).to_have_attribute('data-design','Elegant')
    # A return to compare designs reuses this owner's proposals without a second charge.
    p.locator('.fw-screen > .fw-link').last.click()
    expect(p.locator('.ap-panel [role=status]')).to_contain_text('Gemini')
    p.locator('.ap-option summary').first.click()
    p.locator('.ap-option select').nth(1).select_option('violet')
    choices.first.click()
    for field,answer in [('name','धरती साथी'),('city','जयपुर')]:
        p.locator('[data-prompt='+field+'] textarea').fill(answer)
        p.locator('.fw-question .fw-main').click()
        expect(p.locator('.fw-preview')).to_contain_text(answer)
    expect(p.locator('.fw-preview')).to_contain_text('खर्च पूछें')
    snap(p,'owner-check')
    with p.expect_response('**/experience/simple/confirm') as approved:
        p.locator('.fw-card .fw-main').click()
    assert approved.value.ok,approved.value.status
    expect(p.locator('.gs-designer')).to_be_visible()
    expect(p.locator('.gs-full-site .ds-cover')).to_have_attribute('data-cut','arch')
    def save():
        p.once('dialog',lambda d:d.accept())
        with p.expect_response(lambda r:'/api/presence/manage/' in r.url and r.request.method=='PUT') as saved:
            p.locator('.gs-designer .gs-save').click()
        assert saved.value.ok,(saved.value.status,saved.value.text()[:180])
        response=saved.value.json()
        assert not response.get('live')
        return response['draft']['presentation']
    assert save()['tone']=='violet'
    token=p.evaluate("localStorage.getItem('rankai_token')")
    path='/api/experience/simple/action-design'
    brief={'businessId':'f'*24,'language':'hi','channel':'website','provider':'gemini','consent':True}
    headers={'Authorization':'Bearer '+token}
    assert p.request.post(p.url.split('/dashboard')[0]+path,headers=headers,data=brief).status==404
    business=approved.value.json()['businessId']
    p.goto(p.url.split('/dashboard')[0]+'/dashboard?business='+business)
    expect(p.locator('.od-desk')).to_be_visible()
    expect(p.locator('.od-sample')).to_contain_text('सर्वे का खर्च पूछें')
    expect(p.locator('.od-desk a[href*="tool=orders"]')).to_have_count(0)
    snap(p,'mobile-desk')
    p.set_viewport_size({'width':1400,'height':980})
    snap(p,'desktop-desk')
    p.locator('.od-desk a').first.click()
    expect(p.locator('.ap-current')).to_be_visible()
    p.set_viewport_size({'width':390,'height':850})
    p.locator('.ap-brief input').fill('गहरे रंग और मिलने का समय पूछें')
    generate()
    with p.expect_response('**/experience/simple/action-design') as duplicate:
        p.once('dialog',lambda d:d.accept())
        p.locator('.ap-tools button').first.click()
    assert duplicate.value.status==429
    expect(p.locator('.ap-panel [role=alert]')).to_be_visible()
    choices.nth(1).click()
    expect(p.locator('.gs-full-site .ds-cover')).to_have_attribute('data-cut','cut')
    snap(p,'new-edit')
    assert save()['tone']=='night'
    p.locator('.gs-open-market').click()
    expect(p.locator('.mk-panel')).not_to_have_count(0)
    p.locator('.ap-open').click()
    expect(p.locator('.ap-current')).to_contain_text('मिलने का समय पूछें')
    choices.nth(1).click()
    expect(p.locator('.mk-panel .mk-list')).to_be_visible()
    with p.expect_response(lambda r:r.url.endswith('/market') and r.request.method=='PUT') as saved:
        p.locator('.mk-panel fieldset .mk-primary').click()
    assert saved.value.ok and 'presentation' in saved.value.json()['draft']
    expect(p.locator('.mk-panel fieldset')).to_have_count(0)
    expect(p.locator('.mk-link')).to_have_count(0)
    snap(p,'store-review')
