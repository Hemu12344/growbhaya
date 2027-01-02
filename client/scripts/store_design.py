"""Private V2 store on an isolated server with a delayed model response."""
from playwright.sync_api import expect

def generate(p, capture):
    button = p.locator('.ap-tools button').first
    p.once('dialog',lambda d:d.dismiss())
    button.click()
    expect(p.locator('.gb-build')).to_have_count(0)
    p.once('dialog',lambda d:d.accept())
    with p.expect_response('**/experience/simple/action-design') as response:
        button.click()
        progress = p.locator('.gb-build')
        expect(progress).to_contain_text('Kalaa')
        expect(progress).to_contain_text('Vases')
        assert progress.locator('.gb-build-sheet').bounding_box()['width']>180
        expect(button).to_be_disabled()
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
        if capture:
            capture(p)
        else:
            assert not progress.evaluate('node=>node.getAnimations({subtree:true}).length')
    assert response.value.ok,response.value.status
    payload=response.value.request.post_data_json
    assert payload['approval']['consent'] and payload['approval']['provider']=='gemini'
    assert payload['products']==['Clay mugs','Tea bowls','Vases']
    expect(p.locator('.gb-build')).to_have_count(0)
    expect(p.locator('.ap-options .ap-use')).to_have_count(3)

def initial(p,snap):
    expect(p.locator('.ap-options,.gb-shop-sample,.gb-wishes [aria-pressed=true]')).to_have_count(0)
    p.emulate_media(reduced_motion='no-preference')
    p.locator('.ap-brief input').fill('Warm colours with a product grid')
    def capture(p):
        p.wait_for_timeout(1400)
        assert p.locator('.gb-build').evaluate('node=>node.getAnimations({subtree:true}).length>0')
        snap(p,'store-building')
    generate(p,capture)
    snap(p,'store-first-options')
    p.locator('.ap-options .ap-use').first.click()
    expect(p.locator('.lc-sample .gb-mast')).to_have_attribute('data-cover','showcase')
    snap(p,'store-onboarding')

def edit(p,snap):
    p.locator('.gs-next a').click()
    expect(p.locator('.mk-list')).to_have_attribute('data-cover','showcase')
    choices=p.locator('.ls-items button')
    expect(choices).to_have_count(3)
    expect(p.locator('.mk-inputs input,.ls-items [aria-pressed=true]')).to_have_count(0)
    for i in [0,1,2]:
        choices.nth(i).click()
    expect(p.locator('.mk-inputs input')).to_have_count(6)
    expect(p.locator('.mk-inputs input').nth(1)).to_have_value('')
    p.emulate_media(reduced_motion='reduce')
    p.set_viewport_size({'width':320,'height':820})
    p.locator('.mk .ap-open').click()
    p.locator('.ap-brief input').fill('Use a monogram')
    generate(p,None)
    snap(p,'store-choices-small')
    p.set_viewport_size({'width':1360,'height':950})
    snap(p,'store-choices-desktop')
    card=p.locator('.ap-options .ap-option').last
    card.locator('summary').click()
    card.locator('select').last.select_option('airy')
    card.locator('.ap-use').click()
    expect(p.locator('.mk-list')).to_have_attribute('data-spacing','airy')
    p.locator('.ap-result button').click()
    expect(p.locator('.mk-list')).to_have_attribute('data-cover','showcase')
    p.locator('.mk .ap-open').click()
    expect(p.locator('.ap-options .ap-use')).to_have_count(3)
    card.locator('.ap-use').click()
    with p.expect_response(lambda r:r.url.endswith('/market') and r.request.method=='PUT') as saved:
        p.locator('.mk-panel fieldset .mk-primary').click()
    assert saved.value.ok and not saved.value.json()['live']
    p.reload()
    expect(p.locator('.mk-list')).to_have_attribute('data-cover','monogram')
    expect(p.locator('.mk-product')).to_have_count(3)
    snap(p,'store-after-reload')
    print('PASS verified trial store from initial design to edit, undo, comparison, private save and reload')
