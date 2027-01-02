"""Blank V2 website, explicit AI approval, no default content or saving."""
from playwright.sync_api import expect

def check_website_start(browser, base):
    requests, saves = [], []
    sections = ['Services','Booking','About','Gallery','Reviews','FAQ']
    def handle(route):
        path = route.request.url.split('?')[0]
        if path.endswith('/auth/me'):
            route.fulfill(json={'data':{'user':{'id':'local','name':'Owner','emailVerified':True,'workspaceRole':'owner'},
              'workspace':{'id':'first','name':'Studio','plan':'starter','advancedAccess':{'status':'locked','revision':0},
              'simpleSetup':{'first':False,'copyReview':True,'websiteAI':'gemini','writerChoice':{'provider':'gemini','version':'fixture'},'credits':{'remaining':10,'limit':10}}}}})
        elif path.endswith('/businesses'):
            route.fulfill(json={'data':[{'_id':'demo','name':'Kalaa','category':'Art','entryChannel':'website','localOffer':'Art classes','city':'Jaipur',
                 'description':'Private business brief','services':['Hidden service']}]})
        elif path.endswith('/auth/workspaces'):
            route.fulfill(json={'data':[{'id':'first','name':'Studio','role':'owner'}]})
        elif path.endswith('/presence/manage/demo'):
            if route.request.method=='PUT':
                saves.append(route.request.post_data_json)
                return route.fulfill(json={'draft':saves[-1]['profile'],'websiteTier':'premium','revision':1})
            route.fulfill(json={'needsRegistration':False,'revision':0,'websiteTier':'premium'})
        elif path.endswith('/growth/demo/website-draft'):
            requests.append(route.request.post_data_json)
            route.fulfill(json={'data':{'provider':'gemini','headline':'Art at Kalaa','tagline':'Explore our studio','cta':'Write to us','aboutTitle':'A little about us',
              'layouts':[{'design':'Modern','theme':'Forest','image':'process','sectionOrder':sections},
                         {'design':'Elegant','theme':'Plum','image':'portrait','sectionOrder':sections[::-1]}]}})
        elif path.endswith('/experience'):
            route.fulfill(json={'data':{'mode':'simple','language':'en'}})
        elif path.endswith('/simple/credits'):
            route.fulfill(json={'remaining':9,'limit':10})
        else:
            route.fulfill(status=404,json={})
    page=browser.new_page(viewport={'width':320,'height':820})
    page.route('**/api/**',handle)
    page.add_init_script("localStorage.setItem('rankai_token','fixture')")
    page.goto(base+'/dashboard/presence?tool=editor')
    studio=page.locator('.ls-website')
    expect(studio).to_be_visible(timeout=15000)
    expect(studio.locator('[aria-pressed=true],input:checked')).to_have_count(0)
    expect(page.locator('.pb-preview-pane')).to_have_count(0)
    assert 'store' not in studio.inner_text().lower()
    assert not requests and not saves
    button=studio.locator('.gb-apply')
    page.once('dialog',lambda d:d.dismiss())
    button.click()
    assert not requests
    page.once('dialog',lambda d:d.accept())
    button.click()
    expect(studio.locator('.gv-layouts button')).to_have_count(2)
    expect(button).to_be_disabled()
    expect(studio.locator('[aria-pressed=true],input:checked')).to_have_count(0)
    assert len(requests)==1 and requests[0]['style']=='Explore' and requests[0]['review']['consent']
    assert 'Private business brief' not in str(requests)
    studio.locator('.gb-suggestion input').first.check()
    expect(button).to_be_disabled()
    studio.locator('.gv-layouts button').last.click()
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    button.click()
    expect(page.locator('.pb-preview-pane')).to_contain_text('Art at Kalaa')
    assert not saves
    page.get_by_role('button',name='Undo edit',exact=True).click()
    expect(studio).to_be_visible()
    studio.locator('.ls-manual summary').click()
    expect(studio.locator('.ls-manual>button')).to_be_disabled()
    studio.locator('[data-swatch=Elegant]').click()
    studio.locator('[data-swatch=Plum]').click()
    studio.locator('.ls-manual>button').click()
    expect(page.locator('.pb-preview-pane')).to_be_visible()
    page.set_viewport_size({'width':1360,'height':930})
    expect(page.get_by_role('button',name='Redo edit',exact=True)).to_be_disabled()
    assert not saves
    page.get_by_role('button',name='Save draft',exact=True).click()
    expect(page.get_by_role('button',name='Undo edit',exact=True)).to_be_disabled()
    assert len(saves)==1 and saves[0]['action']=='draft'
    profile=saves[0]['profile']
    assert not profile['catalogue'] and not profile['about']
    assert profile['website']['design']=='Elegant' and profile['theme']=='Plum'
    assert not profile['website']['headline'] and not profile['website']['tagline']
    assert not profile['website']['booking'] and not profile['website']['gallery']
    page.close()
    print('PASS website starts blank, consent, selective AI, undo, manual design, private save')

def trial(page,snap):
    page.locator('.gs-next a').click()
    studio=page.locator('.ls-website')
    button=studio.locator('.gb-apply')
    expect(button).to_be_enabled()
    expect(studio.locator('[aria-pressed=true],input:checked')).to_have_count(0)
    expect(page.locator('.pb-preview-pane')).to_have_count(0)
    page.once('dialog',lambda d:d.dismiss())
    button.click()
    expect(studio.locator('.gb-build')).to_have_count(0)
    page.once('dialog',lambda d:d.accept())
    with page.expect_response('**/experience/simple/trial-site') as generated:
        button.click()
        expect(studio.locator('.gb-build')).to_contain_text('Kalaa')
    assert generated.value.ok,generated.value.status
    assert generated.value.request.post_data_json['approval']['consent']
    layouts=studio.locator('.ls-picks button')
    expect(layouts).to_have_count(2)
    expect(button).to_be_disabled()
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    snap(page,'trial-website-options')
    layouts.first.click()
    check=studio.locator('input[type=checkbox]')
    expect(check).not_to_be_checked()
    check.check()
    layouts.last.click()
    expect(check).not_to_be_checked()
    button.click()
    page.get_by_role('button',name='Undo edit',exact=True).click()
    studio.locator('.ls-redo').click()
    with page.expect_response(lambda r:'/presence/manage/' in r.url and r.request.method=='PUT') as saved:
        page.get_by_role('button',name='Save draft',exact=True).click()
    assert saved.value.ok,saved.value.status
    data=saved.value.json()
    assert data['draft']['layout']=='Classic' and data['draft']['theme']=='Plum'
    assert not data['draft']['about'] and not data['draft']['catalogue'] and not data.get('live')
    print('PASS trial website with opt-in design, unchecked introduction, change, undo, redo and private save',flush=True)
