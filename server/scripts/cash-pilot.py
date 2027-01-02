"""Real checkout in a mobile browser. Owner confirmation uses a separate browser session. Mail delivery is simulated."""
import base64
import hashlib
import json
import os
import re
import time
import shutil
import sys
import uuid
from playwright.sync_api import sync_playwright, expect

config = json.load(sys.stdin)
base = config["base"]
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=shutil.which("google-chrome") or shutil.which("chromium"))
    page = browser.new_page(viewport={"width":360,"height":800})
    page.set_default_timeout(15000)
    page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(base+"/") else r.abort())
    page.on("pageerror", lambda e: print("Browser error",e))
    def api(path, data=None, method="POST", status=200, actor="owner"):
        response = page.request.fetch(base+"/api"+config["manage"]+path, data=data,
            method=method if data is not None else "GET", headers={"Authorization":"Bearer "+config[actor]})
        assert response.status == status, (path,response.status,response.text()[:400])
        if status < 300:
            return response.json().get("data")
    signup_context = browser.new_context(viewport={"width":360,"height":800})
    signup = signup_context.new_page()
    signup.route("**/*", lambda r: r.continue_() if r.request.url.startswith(base+"/") else r.abort())
    signup.goto(base+"/login?mode=register")
    # Retain coverage of the original neutral account and post-verification route choice.
    signup.locator("[data-language=en]").click()
    signup.get_by_role("button",name="I’ll decide later").click()
    signup.get_by_label("Full name").fill("Demo Owner")
    signup.get_by_label("Email address").fill("signup@example.invalid")
    signup.locator('input[name=password]').fill("Fixture-only-2026")
    expect(signup.get_by_role("link",name="Privacy Policy")).to_be_visible()
    assert signup.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    with signup.expect_response("**/api/auth/register") as created:
        signup.get_by_role("button",name="Create account",exact=True).click()
    assert created.value.status == 201
    assert "workspaceName" not in created.value.request.post_data_json
    expect(signup.get_by_text("Check your inbox",exact=True)).to_be_visible(timeout=15000)
    code = signup.request.get(base+"/fixture/inbox").json()["code"]
    expect(signup.locator(".gb-otp-demo")).to_have_attribute("data-motion","true")
    signup.get_by_label("Verification code").fill(code[:3])
    expect(signup.get_by_role("button",name="Verify and continue")).to_be_disabled()
    expect(signup.locator(".gb-otp-demo")).to_have_attribute("data-story","local-shop",timeout=10000)
    expect(signup.get_by_label("Verification code")).to_have_value(code[:3])
    with signup.expect_response("**/api/account/otp") as verified:
        signup.get_by_label("Verification code").fill(code)
    assert verified.value.ok
    expect(signup.get_by_role("heading",name="What would you like to do?")).to_be_visible(timeout=15000)
    def capture(name):
        assert signup.evaluate("document.documentElement.scrollWidth<=innerWidth+1"), name
        if os.getenv("SCREEN_DIR"):
            signup.mouse.move(2,2)
            signup.evaluate("document.fonts.ready")
            signup.screenshot(animations="disabled",path=os.path.join(os.environ["SCREEN_DIR"],name+".png"),full_page=not name.startswith("dashboard"))
    capture("start-360")
    signup.set_viewport_size({"width":1280,"height":850})
    capture("start-desktop")
    signup.get_by_role("button",name="Preview dashboard").click()
    expect(signup.get_by_role("heading",name="Example dashboard")).to_be_visible()
    signup.get_by_role("button",name="Back",exact=True).click()
    signup.set_viewport_size({"width":360,"height":800})
    signup.locator(".gs-language select").select_option("hi")
    expect(signup.get_by_role("heading",name="आप क्या करना चाहते हैं?")).to_be_visible()
    capture("start-hindi")
    signup.locator(".gs-language select").select_option("hinglish")
    signup.get_by_role("button",name="Abhi nahi pata",exact=False).click()
    signup.evaluate("""void (window.SpeechRecognition=class {
      start(){this.onresult({results:[[{transcript:'Asha Kirana'}]]});this.onend()}
      stop(){} abort(){}
    })""")
    signup.once("dialog", lambda dialog: dialog.dismiss())
    signup.get_by_role("button",name="Bolein",exact=True).click()
    expect(signup.get_by_label("Dukaan ya business ka naam")).to_have_value("")
    signup.once("dialog", lambda dialog: dialog.accept())
    signup.get_by_role("button",name="Bolein",exact=True).click()
    expect(signup.get_by_role("button",name="Dukaan ya business ka naam Asha Kirana")).to_be_visible()
    expect(signup.get_by_label("Shehar ya kasba")).to_have_value("")
    signup.get_by_label("Shehar ya kasba").fill("281001")
    signup.get_by_role("button",name="Jawaab bhejein").click()
    expect(signup.get_by_role("alert")).to_be_visible()
    signup.get_by_label("Shehar ya kasba").fill("Mathura")
    signup.get_by_role("button",name="Jawaab bhejein").click()
    signup.reload()
    expect(signup.get_by_role("button",name="Shehar ya kasba Mathura")).to_be_visible()
    expect(signup.get_by_role("button",name="Dukaan ya business ka naam Asha Kirana")).to_be_visible()
    signup.get_by_label("Aap kya bechte hain",exact=False).fill("Doodh, bread aur kirana")
    capture("details-hinglish")
    signup.get_by_role("button",name="Details check karein").click()
    expect(signup.get_by_label("Business category")).to_have_value("Kirana")
    capture("review-hinglish")
    submit=signup.get_by_role("button",name="Haan, save karein")
    signup.route("**/api/experience/simple/confirm",lambda r:r.abort(),times=1)
    submit.click()
    expect(signup.get_by_role("alert")).to_be_visible()
    expect(signup.get_by_label("Business category")).to_have_value("Kirana")
    with signup.expect_response("**/api/experience/simple/confirm") as receipt:
        submit.click()
    assert receipt.value.status == 201
    expect(signup.get_by_role("heading",name="Aaj kya karna hai?")).to_be_visible(timeout=15000)
    expect(signup.get_by_role("link",name="Orders dekhein")).to_have_count(0)
    expect(signup.locator(".gs-next")).to_contain_text("Pehle ye karein")
    signup.set_viewport_size({"width":360,"height":990})
    capture("dashboard-hinglish")
    signup.set_viewport_size({"width":360,"height":800})
    signup.get_by_role("link",name="Samaan ya services jodein").click()
    sheet=signup.locator("dialog.gs-capture")
    expect(sheet).to_be_visible(timeout=15000)
    signup.keyboard.press("Escape")
    expect(sheet).to_have_count(0)
    signup.goto(base+"/dashboard")
    expect(signup.locator(".gs-next")).to_be_visible(timeout=15000)
    help_button=signup.get_by_role("button",name="Open help guide")
    help_button.click()
    expect(signup.get_by_role("dialog",name="Growbhaya guide")).to_be_visible()
    help_button.click()
    assert help_button.bounding_box()["y"] < signup.locator(".gv-simple-bottom").bounding_box()["y"]
    expect(signup.get_by_label("Dashboard mode")).to_have_count(0)
    signup.get_by_role("link",name="Meri reach dekhein").click()
    expect(signup.get_by_role("heading",name="Customers mujhe kaise dhoondhein?")).to_be_visible()
    expect(signup.get_by_text("Profile checks poore hue",exact=False)).to_be_visible()
    expect(signup.get_by_text("Abhi AI ki report",exact=False)).to_be_visible()
    signup.get_by_label("Competitor ka naam").fill("Nayi Dukaan")
    signup.once("dialog", lambda dialog:dialog.dismiss())
    signup.get_by_role("button",name="List mein jodein").click()
    expect(signup.get_by_label("Competitor ka naam")).to_have_value("Nayi Dukaan")
    signup.once("dialog",lambda dialog:dialog.accept())
    signup.get_by_role("button",name="List mein jodein").click()
    expect(signup.get_by_text("Nayi Dukaan",exact=True)).to_be_visible()
    signup.evaluate("scrollTo(0,0)")
    signup.set_viewport_size({"width":360,"height":1320})
    capture("reach-hinglish")
    signup.set_viewport_size({"width":360,"height":800})
    signup.get_by_role("link",name="Peechhe").click()
    expect(signup.get_by_role("heading",name="Aaj kya karna hai?")).to_be_visible()
    signup.goto(base+"/dashboard/settings")
    signup.once("dialog",lambda dialog:dialog.accept())
    signup.get_by_role("button",name="Access maangein").click()
    expect(signup.get_by_text("Growbhaya ki approval ka intezaar hai.")).to_be_visible()
    signup.reload()
    expect(signup.get_by_text("Growbhaya ki approval ka intezaar hai.")).to_be_visible()
    expect(signup.get_by_label("Dashboard mode")).to_have_count(0)
    signup.goto(base+"/dashboard")
    expect(signup.get_by_role("heading",name="Aaj kya karna hai?")).to_be_visible()
    print("PASS: access stays locked after request, profile and competitor tools work independently")
    signup.get_by_role("link",name="Meri website taiyar karein").click()
    expect(signup.get_by_role("heading",name="Aapko kaunsa design pasand hai?")).to_be_visible(timeout=15000)
    looks=signup.locator(".gs-templates button")
    expect(looks).to_have_count(3)
    expect(looks.first).to_have_attribute("aria-pressed","true")
    signup.get_by_label("Doosri category dekhein").select_option("food")
    expect(signup.locator(".gs-full-site article.pb-site")).to_have_attribute("data-layout","Restaurant")
    signup.locator(".gs-full-site .ds-cta button").click()
    expect(signup.locator(".gs-full-site .wb-catalogue")).to_be_focused()
    signup.get_by_label("Doosri category dekhein").select_option("retail")
    if os.getenv("SCREEN_DIR"):
        signup.set_viewport_size({"width":360,"height":1450})
        signup.evaluate("scrollTo(0,0)")
        signup.screenshot(path=os.path.join(os.environ["SCREEN_DIR"],"templates-hinglish.png"),animations="disabled")
        signup.set_viewport_size({"width":360,"height":800})
    assert signup.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    looks.nth(1).click()
    expect(looks.nth(1)).to_have_attribute("aria-pressed","true")
    chooser=signup.locator(".gs-add-button")
    chooser.click()
    def snap(name):
        if os.getenv("SCREEN_DIR"):
            signup.screenshot(path=os.path.join(os.environ["SCREEN_DIR"],name+".png"),animations="disabled")
    snap("add-hinglish")
    assert not signup.evaluate("performance.getEntriesByType('resource').some(e=>e.name.includes('traineddata'))")
    file=sheet.locator("input[type=file]")
    file.set_input_files({"name":"test.jpg","mimeType":"image/jpeg","buffer":b"invalid input"})
    expect(sheet.get_by_role("alert")).to_be_visible()
    signup.evaluate("""void (window.SpeechRecognition=class {
      start(){this.onresult({results:[[{transcript:'Chai aur Cheeni'}]]});this.onend()}
      stop(){} abort(){}
    })""")
    signup.once("dialog",lambda d:d.accept())
    sheet.get_by_role("button",name="Bolein").click()
    expect(sheet.locator("textarea")).to_have_value("Chai aur Cheeni")
    sheet.get_by_role("button",name="Naam check karein").click()
    sheet.get_by_role("button",name="Preview mein jodein (2)").click()
    expect(signup.locator(".gs-new")).to_contain_text("Chai")
    signup.get_by_role("button",name="Naye naam hatayein").click()
    expect(signup.locator(".gs-new")).to_have_count(0)
    chooser.click()
    # Real on-device OCR with a synthetic printed list. No real photos or identity documents.
    png=signup.evaluate("""()=>{
      const c=document.createElement("canvas")
      c.width=760;c.height=520
      const ctx=c.getContext("2d")
      ctx.fillStyle="white";ctx.fillRect(0,0,c.width,c.height)
      ctx.font="bold 48px Arial";ctx.fillStyle="#101010"
      ;['Sugar','Rice','Coffee','Butter','Bread','Salt'].forEach((x,i)=>ctx.fillText(x,40,65+i*74))
      return c.toDataURL().split(',')[1]
    }""")
    writes=[]
    def note_write(req):
        if req.method not in ('GET','OPTIONS'): writes.append(req.url)
    signup.on("request",note_write)
    file.set_input_files({"name":"list.png","mimeType":"image/png","buffer":base64.b64decode(png)})
    names=sheet.locator(".gc-item input")
    expect(names).to_have_count(5,timeout=45000)
    assert [v.input_value() for v in names.all()]==["Sugar","Rice","Coffee","Butter","Salt"]
    snap("review-list-hinglish")
    names.first.fill("Rice")
    expect(sheet.locator(".gc-next")).to_be_disabled()
    names.first.fill("Brown sugar")
    sheet.get_by_role("button",name="Naam hatayein 5").click()
    sheet.get_by_role("button",name="Preview mein jodein (4)").click()
    expect(signup.locator(".gs-new")).to_contain_text("Brown sugar")
    assert not writes, writes
    assert signup.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    print("PASS: real on-device list reader, voice preview, correction, rejection of duplicates, undo and no write before approval")
    signup.locator(".gs-full-site .pb-item").filter(has_text="Brown sugar").click()
    expect(signup.locator(".eq-preview select")).to_have_value("Brown sugar")
    signup.locator(".eq-questions button").first.click()
    expect(signup.locator(".eq-inbox")).to_contain_text("Brown sugar")
    expect(signup.locator(".eq-preview")).to_contain_text("Kuch nahi bheja gaya")
    expect(signup.locator(".eq-preview input")).to_have_count(0)
    assert not writes
    snap("sample-lead")
    save_draft=signup.get_by_role("button",name="Private draft save karein")
    signup.once("dialog",lambda d:d.dismiss())
    save_draft.click()
    expect(save_draft).to_be_enabled()
    assert not writes
    signup.remove_listener("request",note_write)
    signup.once("dialog",lambda d:d.accept())
    with signup.expect_response(lambda r:r.request.method=="PUT" and "/api/presence/manage/" in r.url) as saved:
        save_draft.click()
    assert saved.value.status==201
    assert "data:image" not in saved.value.request.post_data
    assert "base64" not in saved.value.request.post_data
    assert saved.value.request.post_data_json["action"]=="draft"
    expect(signup.get_by_text("Private draft save ho gaya.",exact=False)).to_be_visible()
    signup.get_by_role("button",name="Hosting aur final price").click()
    signup.get_by_label("Test address chunein").select_option(index=1)
    signup.set_viewport_size({"width":320,"height":880})
    signup.locator('.gq-period input[value=monthly]').check()
    expect(signup.locator('.gq-period')).to_contain_text('2,977.14')
    expect(signup.locator('.gq-period')).to_contain_text('5,435.08')
    expect(signup.locator('.gq-period')).to_contain_text('5,443.34')
    assert signup.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    signup.locator('.gq-period').evaluate("el=>window.scrollBy({top:el.getBoundingClientRect().top-110,behavior:'instant'})")
    snap('compare-hinglish')
    with signup.expect_response('**/launch-quote') as issued:
        signup.get_by_role("button",name="Poori keemat dekhein").click()
    quote=issued.value.json()['quote']
    assert quote['billing']=='monthly' and quote['autoRenew']==False and 'internal' not in quote
    expect(signup.locator('.gq-total')).to_contain_text('2,977.14')
    expect(signup.locator('.gq-month')).to_contain_text('224.20')
    expect(signup.locator('.gq-month')).to_contain_text('2,190.08')
    signup.locator('.gq-month summary').click()
    assert signup.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    signup.locator('.gq-month summary').click()
    # A different tab cannot switch the billing interval or approve using the old annual contract.
    def decision(change,expected):
        data=dict(revision=quote['revision'],id=quote['id'],approved=True,action='approve')
        data.update(change)
        result=signup.request.post(issued.value.url,headers={'Authorization':issued.value.request.headers['authorization']},data=data)
        assert result.status==expected
    decision({},409)
    decision({'billing':'monthly','amountMinor':1},400)
    signup.once('dialog',lambda d:d.accept() if '2,977.14' in d.message and '224.20' in d.message else d.dismiss())
    signup.locator('.gs-quote .gq-approve').click()
    expect(signup.locator('.gq-status')).to_be_visible()
    decision({'action':'rehearse'},409)
    signup.once('dialog',lambda d:d.accept())
    signup.locator('.gs-quote .gq-approve').click()
    expect(signup.locator('.gq-receipt')).to_be_visible()
    decision({'action':'rehearse','billing':'monthly'},200)
    signup.once('dialog',lambda d:d.accept())
    signup.locator('.gs-quote>div>div>button').last.click()
    signup.locator('.gq-period input[value=annual]').check()
    print('PASS: monthly vs annual, consent binds cadence, single monthly reservation, private reversal')
    signup.set_viewport_size({"width":360,"height":800})
    signup.get_by_role("button",name="Poori keemat dekhein").click()
    expect(signup.locator(".gq-total")).to_contain_text("5,435.08")
    assert signup.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    signup.set_viewport_size({"width":360,"height":1110})
    signup.locator(".gs-quote").evaluate("el=>window.scrollBy({top:el.getBoundingClientRect().top-120,behavior:'instant'})")
    snap("price-hinglish")
    signup.set_viewport_size({"width":360,"height":800})
    consent=signup.get_by_role("button",name="Test price manzoor karein")
    signup.once("dialog",lambda d:d.dismiss())
    consent.click()
    expect(consent).to_be_visible()
    signup.once("dialog",lambda d:d.accept())
    consent.click()
    expect(signup.locator(".gq-status")).to_contain_text("Website publish nahi hui")
    signup.once("dialog",lambda d:d.accept())
    signup.get_by_role("button",name="Test launch dekhein").click()
    expect(signup.locator(".gq-receipt")).to_contain_text("website private hai")
    expect(signup.locator(".gq-receipt li")).to_have_count(6)
    assert signup.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    signup.get_by_role("button",name="Hosting aur final price").click()
    print("PASS: mock price, explicit acceptance and separate publication step")
    publish=signup.get_by_role("button",name="Publish se pehle check karein")
    publish.click()
    expect(signup.locator("dialog.gs-publish")).to_contain_text("Brown sugar")
    snap("owner-review-hinglish")
    signup.get_by_role("button",name="Publish kiye bina wapas").click()
    expect(signup.locator("dialog.gs-publish")).to_have_count(0)
    slug=saved.value.json()["slug"]
    assert signup.request.get(base+"/api/presence/public/"+slug).status==404
    signup.get_by_role("button",name="Badlaav karein").click()
    expect(signup.get_by_label("Business name",exact=True)).to_have_value("Asha Kirana",timeout=15000)
    print("PASS: voice consent and review, category-specific previews, dismissal, private save and optional editor")
    publish.click()
    with signup.expect_response(lambda r:r.request.method=="PUT" and "/api/presence/manage/" in r.url) as approved:
        signup.get_by_role("button",name="Manzoor karke publish karein").click()
    assert approved.value.status==200 and approved.value.request.post_data_json["ownerApproved"] is True
    expect(signup.get_by_alt_text("Business page QR")).to_be_visible(timeout=15000)
    snap("published-hinglish")
    page.goto(base+"/p/"+slug)
    expect(page.locator("link[rel=canonical]")).to_have_attribute("href",base+"/p/"+slug)
    data=json.loads(page.locator('script[type="application/ld+json"]').text_content())
    assert data["name"]=="Asha Kirana" and data["url"]==base+"/p/"+slug and "draft" not in data
    expect(page.locator('meta[name=robots]')).to_have_attribute("content","noindex, nofollow")
    page.get_by_role("button",name="Brown sugar").click()
    expect(page.locator("#enquire")).to_be_focused()
    expect(page.locator("#enquire select").first).to_have_value("Brown sugar")
    expect(page.locator(".pb-simple-action")).to_be_hidden()
    expect(page.locator("#enquire input[name=consent]")).not_to_be_checked()
    page.locator("#enquire input[name=name]").fill("Fixture Visitor")
    page.locator("#enquire input[type=tel]").fill("9000000001")
    page.locator("#enquire .eq-questions button").first.click()
    expect(page.locator("#enquire textarea")).to_have_value("Kya ye abhi mil sakta hai?")
    page.locator("#enquire textarea").fill("Can I collect this tomorrow?")
    page.once("dialog",lambda d:d.dismiss())
    page.locator("#enquire .eq-questions button").last.click()
    expect(page.locator("#enquire textarea")).to_have_value("Can I collect this tomorrow?")
    page.once("dialog",lambda d:d.accept())
    page.locator("#enquire .eq-questions button").last.click()
    expect(page.locator("#enquire textarea")).to_have_value("Iska kya daam hai?")
    if os.getenv("SCREEN_DIR"):
        page.locator("#enquire").screenshot(path=os.path.join(os.environ["SCREEN_DIR"],"buyer-enquiry.png"),animations="disabled")
    page.locator("#enquire button[type=submit]").click()
    assert page.locator("#enquire input[name=consent]").evaluate("el=>el.validity.valueMissing")
    assert page.locator("#enquire input[name=consent]").evaluate("el=>el.validationMessage")=="Bhejne se pehle contact ki permission dein."
    page.locator("#enquire input[name=consent]").check()
    expect(page.locator("#enquire input[name=consent]")).to_be_checked()
    with page.expect_response("**/enquiries") as received:
        page.get_by_role("button",name="Sawaal bhejein").click()
    assert received.value.status==201
    assert received.value.request.post_data_json["message"]=="Brown sugar · Iska kya daam hai?"
    expect(page.get_by_text("Aapka sawaal Asha Kirana ko bhej diya hai.")).to_be_visible(timeout=12000)
    print("PASS: private enquiry practice, editable buyer question, explicit consent and one real loopback enquiry")
    signup.goto(base+"/dashboard")
    expect(signup.locator(".gs-next")).to_contain_text("Customers ki nayi entry",timeout=15000)
    expect(signup.locator(".gs-results")).to_contain_text("Website enquiries")
    signup.locator(".gs-results").get_by_role("button",name="7 din").click()
    expect(signup.locator(".gs-results dd").nth(1)).to_have_text("1")
    expect(signup.locator(".gv-simple-bottom a")).to_have_count(4)
    snap("new-enquiry-hinglish")
    signup.locator(".gs-next a").click()
    expect(signup.get_by_text("Fixture Visitor",exact=True)).to_be_visible(timeout=15000)
    expect(signup.get_by_label("Filter by stage")).to_have_value("New")
    signup.goto(base+"/dashboard/presence")
    signup.once("dialog", lambda d:d.accept())
    with signup.expect_response(lambda r:r.request.method=="PUT" and "/api/presence/manage/" in r.url) as hidden:
        signup.get_by_role("button",name="Page unpublish karein",exact=True).click(timeout=15000)
    assert hidden.value.status==200
    assert signup.request.get(base+"/api/presence/public/"+slug).status==404
    history=signup.get_by_role("button",name="Purane versions",exact=True)
    history.click()
    copies=signup.locator("dialog.gs-history")
    expect(copies.locator(".gs-storage")).to_contain_text("Site storage")
    assert copies.evaluate("el=>el.scrollWidth<=el.clientWidth+1")
    snap("storage-hinglish")
    export_copy=copies.locator(".gc-export")
    signup.once("dialog",lambda d:d.dismiss())
    export_copy.click()
    signup.once("dialog",lambda d:d.accept())
    with signup.expect_download() as info:
        export_copy.click()
    bundle=json.loads(info.value.path().read_text())
    assert bundle["format"]=="growbhaya.website" and bundle["profile"]["name"]=="Asha Kirana"
    assert set(bundle)=={"version","format","revision","exportedAt","profile","manifest"}
    payload={key:bundle[key] for key in ("format","version","revision","profile")}
    canonical=signup.evaluate("value=>JSON.stringify(value)",payload).encode("utf-8")
    assert bundle["manifest"]=={"bytes":len(canonical),"sha256":hashlib.sha256(canonical).hexdigest()}
    print("PASS: mobile storage view, cancellation and scoped draft export")
    published=copies.locator(".gc-photo[data-kind=public]")
    expect(published).to_have_count(1)
    published.click()
    expect(copies.locator("article").first).to_contain_text("Brown sugar")
    assert copies.evaluate("el=>el.scrollWidth<=el.clientWidth+1")
    snap("history-hinglish")
    restore=copies.get_by_role("button",name="Private draft banayein",exact=True)
    signup.once("dialog",lambda d:d.dismiss())
    restore.click()
    expect(restore).to_be_visible()
    def restore_draft(button):
        signup.once("dialog",lambda d:d.accept())
        with signup.expect_response(lambda r:r.request.method=="POST" and r.url.endswith("/restore")) as restored:
            button.click()
        assert restored.value.status==200
        assert not restored.value.json().get("live")
        expect(copies).to_have_count(0)
        assert signup.request.get(base+"/api/presence/public/"+slug).status==404
    restore_draft(restore)
    history.click()
    expect(copies.locator(".gc-photo[data-kind=undo]")).to_have_count(1)
    copies.locator(".gc-photo").filter(has_text="Pichhla draft").click()
    restore_draft(copies.get_by_role("button",name="Pichhla draft wapas laayein",exact=True))
    print("PASS: shop owner previews, cancels, restores and undoes privately on mobile, public link stays hidden")
    print("PASS: dismissed release stays private, owner publishes, QR renders, enquiry appears in the right workspace, unpublish hides page")
    signup.wait_for_load_state("networkidle")
    history.click()
    expect(copies.locator(".gs-storage")).to_be_visible()
    second=signup_context.new_page()
    second.route("**/*", lambda r:r.fulfill(status=200,body="<html></html>",content_type="text/html"))
    second.goto(base+"/session-switch")
    second.evaluate("localStorage.removeItem('rankai_token')")
    expect(copies).to_have_count(0)
    expect(signup.locator(".gs-designer")).to_have_count(0)
    print("PASS: closing the account session in a second tab removes private previews and export controls")
    signup_context.close()
    print("PASS: signup, OTP, device draft, language switching, preview, validation, retry, private approval and shop to builder")
    # The signup, operator, buyer and delivery scenarios share the loopback IP.
    # Give the second journey a full API window. Do not disable any server limiter.
    headers=page.request.get(base+"/api/site").headers
    window=dict(re.findall(r"(remaining|reset)=(\d+)",headers.get("ratelimit","")))
    if int(window.get("remaining",0))<135:
        seconds=int(window.get("reset",60))+1
        assert 0<seconds<=62
        print("Waiting for the server's API window before the independent cash journey",seconds)
        time.sleep(seconds)
    profile = dict(name="Pilot Grocery",location="Demo",about="A test grocery",hours="",whatsapp="",theme="Forest",catalogue=["Rice"],
                   website=dict(enabled=True,design="Modern",headline="Pilot Grocery",tagline="",cta="",aboutTitle="",gallery=False,services=[],faq=[],
                                commerce=dict(mode="manual",supportEmail="",delivery="",refund="",terms="",privacy="")))
    api("",dict(action="publish",revision=0,handle="pilot-grocery",profile=profile), "PUT",201)
    api("/products",dict(sku="RICE",tax=dict(hsn="1006",rateBps=500),name="Rice",category="Grains",description="1 kg",priceMinor=14900,stock=1,active=True),status=201)
    api("/pricing",dict(revision=0,earnPercent=5,seller=dict(gstin="09ABCDE1234F1Z5",legalName="Synthetic Grocery",address="Example locality",shippingRateBps=500),returns=dict(enabled=True,days=7),cash=dict(delivery=True,pickup=True),slots=["Evening"],
        delivery=dict(enabled=True,feeMinor=3500,freeAboveMinor=50000,pins=["281001"]),coupons=[]),"PUT")
    url=base+"/p/pilot-grocery"
    page.goto(url)
    def click(name):
        page.get_by_role("button",name=name,exact=True).click()
    def width():
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),page.url
    click("Add to cart")
    width()
    page.get_by_role("navigation",name="Quick shop navigation").get_by_role("link",name="Cart",exact=True).click()
    page.locator('input[name=name]').fill("Synthetic buyer")
    page.locator('input[type=tel]').fill("9000000001")
    page.get_by_label("How would").select_option("delivery")
    page.get_by_label("Delivery address").fill("Test street")
    page.get_by_label("Delivery PIN code").fill("281001")
    page.get_by_label("Preferred delivery window").select_option("Evening")
    page.locator("select").filter(has=page.locator("option[value=cash]")).select_option("cash")
    with page.expect_response("**/api/presence/public/pilot-grocery/quote") as quote:
        click("Apply coupon / review total")
    assert quote.value.ok,quote.value.status
    page.locator('#store-cart input[name=consent]').check()
    width()
    click("Place cash order")
    expect(page.get_by_text("Order received",exact=True)).to_be_visible()
    order=api("/orders")[0]
    assert order["totalMinor"]==18400 and order["cash"] and order["slot"]=="Evening"
    assert api("/products")[0]["stock"]==0
    path="/orders/"+order["_id"]
    def operation(action,**kwargs):
        return dict(action=action,key=str(uuid.uuid4()),**kwargs)
    collect=operation("collect",amountMinor=18400)
    ops=path+"/operations"
    api(ops,collect,status=403,actor="viewer")
    api(ops,collect,status=404,actor="other")
    api(ops,collect,status=409)
    owner = browser.new_page(viewport={"width":390,"height":840})
    owner.route("**/*", lambda r: r.continue_() if r.request.url.startswith(base+"/") else r.abort())
    owner.add_init_script("localStorage.setItem('rankai_token',"+json.dumps(config['owner'])+")")
    owner.goto(base+"/dashboard/presence")
    owner.get_by_role("button",name="Products, orders & bookings").click(timeout=20000)
    store_nav=owner.get_by_role("group",name="Store management sections")
    store_nav.get_by_role("button",name="Products",exact=True).click()
    owner.get_by_label("Product name",exact=True).fill("Stoneware mug")
    owner.get_by_role("button",name="Help write description",exact=True).click()
    owner.locator(".gc-options button").first.click()
    description=owner.locator('textarea[name="productDescription"]')
    expect(description).to_have_value("")
    owner.locator(".gc-review .gc-use").click()
    assert "Stoneware mug" in description.input_value()
    owner.get_by_role("button",name="Undo suggestion").click()
    expect(description).to_have_value("")
    assert owner.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    print("PASS: 390px product description proposal, approval and undo without product mutations")
    owner.get_by_role("group",name="Store management sections").get_by_role("button",name="Orders").click()
    confirm=owner.get_by_role("button",name="Confirm order",exact=True)
    expect(confirm).to_be_visible(timeout=12000)
    assert owner.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    owner.once("dialog",lambda d:d.dismiss())
    confirm.click()
    assert api("/orders")[0]["status"]=="pending"
    owner.once("dialog",lambda d:d.accept())
    with owner.expect_response("**/orders/*/status") as changed:
        confirm.click()
    assert changed.value.status==200
    assert api("/orders")[0]["status"]=="confirmed"
    owner.goto(base+"/dashboard")
    expect(owner.get_by_label("Dashboard mode")).to_have_count(0)
    expect(owner.locator(".ga-start input")).to_be_visible()
    owner.get_by_role("link",name="Check my reach",exact=True).click()
    expect(owner.get_by_text("Published details · 4 / 5")).to_be_visible()
    expect(owner.get_by_text("Add opening hours to your page.")).to_be_visible()
    expect(owner.get_by_role("button",name="Check my website")).to_be_enabled()
    expect(owner.get_by_text("1 / 2",exact=True)).to_be_visible()
    expect(owner.get_by_text("Answers linking to your website · 1")).to_be_visible()
    expect(owner.get_by_text("Market Grocery",exact=True)).to_be_visible()
    expect(owner.locator(".gs-rival span")).to_have_text("AI answers · 1")
    if os.getenv("SCREEN_DIR"):
        owner.set_viewport_size({"width":390,"height":1540})
        owner.evaluate("scrollTo(0,0)")
        owner.screenshot(animations="disabled",path=os.path.join(os.environ["SCREEN_DIR"],"published-sample.png"))
        owner.set_viewport_size({"width":390,"height":840})
    owner.get_by_role("link",name="Review AI scan options").click()
    expect(owner.get_by_role("combobox",name="Select business",exact=True)).to_have_value(config["manage"].split("/")[-1])
    owner.goto(base+"/dashboard")
    owner.get_by_role("link",name="View orders",exact=True).click()
    expect(owner.get_by_role("group",name="Store management sections").get_by_role("button",name="Orders")).to_have_attribute("aria-pressed","true")
    owner.wait_for_load_state("networkidle")
    owner.close()
    print("PASS: 390px owner order review, dismissal and explicit confirmation")
    api(path+"/status",dict(status="fulfilled"),"PATCH",409)
    api(ops,operation("courier",carrier="Demo",awb="TR123",url="https://example.invalid/track"))
    for step in ["dispatched","outForDelivery"]:
        api(path+"/progress",dict(progress=step),"PATCH")
    update=path+"/delivery-update"
    sample=dict(action="share",approved=True,version=0,minutes=30,area=dict(lat=27.49238,lng=77.67319))
    api(update,sample,status=403,actor="viewer")
    api(update,sample,status=404,actor="other")
    api(update,dict(sample,approved=False),status=400)
    def delivery(phone="+919000000001",code=200):
        response=page.request.post(base+"/api/presence/public/pilot-grocery/orders/track", data=dict(reference=order["reference"],phone=phone))
        assert response.status==code
        if code==200:return response.json()["data"].get("deliveryUpdate")
    assert not delivery()
    api(update,sample)
    api(update,sample,status=409)
    delivery("+919000000002",404)
    assert delivery()["area"]==dict(lat=27.49,lng=77.67)
    api(update,dict(action="remove",version=1,approved=True))
    assert not delivery()
    api(update,dict(sample,version=2))
    page.goto(url+"/track")
    page.locator('input[type=tel]').fill("9000000001")
    click("Find my order")
    expect(page.locator(".delivery-notice")).to_contain_text("Expected by")
    assert page.locator(".delivery-notice iframe").count()==0
    width()
    if os.getenv("SCREEN_DIR"):
        page.locator(".delivery-notice").evaluate("el=>el.scrollIntoView({block:'center',behavior:'instant'})")
        page.screenshot(animations="disabled",path=os.path.join(os.environ["SCREEN_DIR"],"delivery-time.png"))
    # Observe the intended URL without making any external map request.
    page.route("https://www.openstreetmap.org/**",lambda r:r.fulfill(content_type="text/html",body="<p>Map test</p>"))
    click("Show last shared area")
    expect(page.locator(".delivery-notice iframe")).to_have_attribute("title","Approximate order location")
    src=page.locator(".delivery-notice iframe").get_attribute("src")
    assert "27.49%2C77.67" in src and order["reference"] not in src and "9000000001" not in src
    click("Hide map")
    print("PASS: consent, delivery estimate, rounded area, withdrawal, stale and wrong buyer rejection")
    api(ops,operation("collect",amountMinor=1),status=409)
    api(ops,collect)
    api(ops,collect)
    api(ops,dict(collect,amountMinor=1),status=409)
    assert not delivery()
    api(update,dict(sample,version=3),status=409)
    for value,state in [(17000,"discrepancy"),(18000,"settled")]:
        result=api(ops,operation("settle",amountMinor=value,feeMinor=400,reference="S1"))
        assert result["remittance"]==state
    def draft(credit=False,fmt="csv"):
        result=page.request.post(base+"/api"+config["manage"]+path+"/tax-draft",data=dict(destination="09",credit=credit,format=fmt),headers={"Authorization":"Bearer "+config["owner"]})
        assert result.ok,result.text()[:240]
        return result.body()
    original=draft()
    assert original==draft() and b'1006' in original
    assert draft(fmt="pdf").startswith(b'%PDF')
    page.goto(url+"/track")
    page.locator('input[type=tel]').fill("9000000001")
    click("Find my order")
    expect(page.get_by_text("AWB TR123",exact=False)).to_be_visible()
    page.get_by_label("Reason").fill("Damaged bag")
    click("Request return")
    expect(page.get_by_text("Return status: requested")).to_be_visible()
    width()
    api(path+"/return",dict(action="approve"),"PATCH")
    api(path+"/return",dict(action="receive",restock=True),"PATCH")
    api(path+"/return",dict(action="close",manualResolved=True),"PATCH",409)
    api(ops,operation("refund",amountMinor=18400,reference="REF1",reason="Returned"))
    api(path+"/return",dict(action="close"),"PATCH")
    assert api("/products")[0]["stock"]==1
    assert b'DC' in draft(True)
    assert api("/store-insights")["orders"]["paidMinor"]==0
    print("PASS: Mobile buyer, courier COD, reconciliation, return, stock and refund")
    browser.close()
