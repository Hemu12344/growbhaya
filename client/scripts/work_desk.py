"""Real isolated work desk UI with mocked model transport."""
from playwright.sync_api import expect

def check(p,snap):
    desk=p.locator('.wd')
    expect(desk.locator('textarea')).to_be_visible()
    expect(p.locator('.gs-today,.gs-next,.gb-looks')).to_have_count(0)
    snap(p,'work-start')
    desk.locator('.wd-manual').click()
    expect(desk.locator('input').first).to_have_value('')
    desk.locator('.wd-cancel').click()
    desk.locator('textarea').fill('Track commissioned artwork through delivery with an estimate')
    p.once('dialog',lambda d:d.dismiss())
    desk.locator('.wd-ask').click()
    expect(desk.locator('textarea')).to_be_visible()
    p.once('dialog',lambda d:d.accept())
    with p.expect_response('**/work/*/propose') as proposal:
        desk.locator('.wd-ask').click()
    assert proposal.value.status==200,proposal.value.status
    path=proposal.value.url.removesuffix('/propose')
    def request(url,body=None):
        return p.evaluate("""async ([url,body])=>{
          const r=await fetch(url,{method:body?'PUT':'GET',headers:{Authorization:'Bearer '+localStorage.getItem('rankai_token'),'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined})
          return r.ok?await r.json():r.status
        }""",[url,body])
    expect(desk.locator('input').first).to_have_value('Custom artwork')
    desk.locator('input').first.fill('Art commissions')
    desk.locator('.wd-more').click()
    desk.locator('.wd-field input').last.fill('Format')
    desk.locator('.wd-more').click()
    desk.locator('.wd-field input').last.fill('Deposit')
    desk.locator('.wd-field select').last.select_option('amount')
    snap(p,'work-design')
    desk.locator('button[type=submit]').click()
    expect(desk.locator('.wd-review')).to_contain_text('Format')
    assert request(path)['boards']==[]
    desk.locator('.wd-approve').click()
    desk.locator('.wd-add').click()
    desk.locator('.wd-edit input').first.fill('Landscape series')
    desk.locator('.wd-edit select').first.select_option('1')
    desk.locator('input[type=date]').fill('2025-12-20')
    desk.locator('input[type=number]').first.fill('850.50')
    desk.locator('input[type=number]').last.fill('250.20')
    desk.locator('.wd-edit input[type=text]').last.fill('Canvas')
    desk.locator('button[type=submit]').click()
    expect(desk.locator('.wd-record')).to_have_count(1)
    board=request(path)['boards'][0]
    url=path+'/'+board['boardId']
    assert request(url,dict(action='update',revision=1,approved=True,design=board['design']))==409
    assert request(url,dict(action='edit',revision=2,approved=True,row={**board['rows'][0],'lead':'a'*24}))==400
    assert request(url,dict(action='edit',revision=2,approved=False,row=board['rows'][0]))==400
    assert request(path+'/'+'a'*24,dict(action='create',revision=0,approved=True,design=board['design']))==403
    assert request(path.rsplit('/',1)[0]+'/'+'a'*24)==404
    assert 'Landscape series' not in p.evaluate('JSON.stringify([localStorage,sessionStorage])')
    p.reload()
    expect(desk.locator('.wd-record')).to_contain_text('Landscape series')
    desk.locator('.wd-add').click()
    desk.locator('.wd-edit input').first.fill('Portrait study')
    desk.locator('.wd-edit select').first.select_option('0')
    desk.locator('button[type=submit]').click()
    expect(desk.locator('.wd-record')).to_have_count(2)
    for width in [390,320,1360]:
        p.set_viewport_size({'width':width,'height':900})
        snap(p,'work-'+str(width))
    desk.locator('.wd-compare summary').click()
    desk.locator('.wd-compare select').first.select_option('0')
    desk.locator('.wd-compare select').last.select_option('2')
    expect(desk.locator('.wd-compare [role=status]')).to_contain_text('600.30')
    snap(p,'work-totals')
    desk.locator('.wd-filters button').nth(2).click()
    expect(desk.locator('.wd-record')).to_have_count(1)
    desk.locator('.wd-filters button').first.click()
    desk.locator('[type=search]').fill('portrait')
    desk.locator('.wd-record').click()
    desk.locator('.wd-edit select').first.select_option('2')
    desk.locator('button[type=submit]').click()
    expect(desk.locator('.wd-filters button').last).to_contain_text('1')
    desk.locator('.wd-design').click()
    expect(desk.locator('.wd-steps input').first).to_be_disabled()
    desk.locator('.wd-cancel').click()
    desk.locator('.wd-bar a').click()
    p.locator('.crm a[href*="tool=work"]').click()
    expect(desk.locator('.wd-record')).to_have_count(2)
    print('PASS private tracker, consent, manual, edit, approvals, filters, isolation, plan and reload',flush=True)
