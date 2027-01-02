"""Review private portfolio and website decisions against the paired local API."""
import json
import os
import re
import shutil
import sys
from playwright.sync_api import sync_playwright,expect

config=json.load(sys.stdin)
base=config["base"]
assert re.fullmatch(r'http://127\.0\.0\.1:\d+',base)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=shutil.which("google-chrome") or shutil.which("chromium"))
    errors=[]
    for intent,token in config["sessions"].items():
        page=browser.new_page(viewport={"width":360,"height":850},reduced_motion="reduce")
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.route("**/*",lambda r:r.continue_() if r.request.url.startswith(base+"/") else r.abort())
        page.add_init_script("localStorage.setItem('rankai_token',"+json.dumps(token)+")")
        page.goto(base+("/owner?tab=Operations" if intent=="owner" else "/dashboard?business="+config["businesses"][intent]))
        def picture(name,selector):
            el=page.locator(selector)
            expect(el).to_be_visible()
            for width in [320,390,1280]:
                page.set_viewport_size({"width":width,"height":980})
                # Consecutive desktop -> phone resizes must apply the mobile
                # media query and complete layout even without screenshot I/O.
                page.wait_for_function("w=>window.innerWidth===w", arg=width)
                page.evaluate("""async()=>{
                    await document.fonts.ready
                    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
                }""")
                if selector==".grohome" and width==320:
                    picker=el.locator(".gh-head select")
                    action=el.locator(".gh-head a")
                    bounds=el.bounding_box()
                    box=picker.bounding_box()
                    add=action.bounding_box()
                    assert box["width"]>255 and abs(box["width"]-bounds["width"])<=1,(name,bounds,box)
                    assert add["y"]>=box["y"]+box["height"],(name,box,add)
                sizes=el.evaluate("""e=>{
                    const edge=e.getBoundingClientRect().right
                    return [e.clientWidth,e.scrollWidth,Array.from(e.querySelectorAll('*'))
                        .filter(c=>c.getBoundingClientRect().right>edge+1)
                        .map(c=>[c.tagName,c.getAttribute("class"),c.clientWidth]).slice(0,8)]
                }""")
                assert sizes[1]<=sizes[0]+1,(name,width,sizes)
                if os.getenv("SCREEN_DIR"):
                    page.mouse.move(2,2)
                    el.evaluate("e=>window.scrollBy({top:e.getBoundingClientRect().top-135, behavior:'instant'})")
                    el.screenshot(path=os.path.join(os.environ["SCREEN_DIR"],name+str(width)+".png"),
                        animations="disabled",style=".gv-top,.gv-guide{visibility:hidden}")
        page.on("dialog",lambda d:d.accept("Fixture review") if d.type=="prompt" else d.accept())
        if intent in ["web","team"]:
            expect(page.locator(".grohome")).to_have_attribute("data-desk",intent)
            expect(page.locator(".gd-extras")).to_be_visible()
            expect(page.locator(".gd-extras .gh-panel")).to_have_count(0)
            expect(page.locator(".gd-growth" if intent=="team" else ".gd-team")).to_have_count(0)
        if intent=="web":
            expect(page.locator(".gd-work")).to_contain_text("Page title")
            audit=page.locator(".gi-audit")
            audit.locator("summary").click()
            expect(audit).to_contain_text("4 comparable checks")
            audit.get_by_role("button",name="Fixed · 1").click()
            expect(audit.locator("article")).to_contain_text("Missing canonical")
            audit.get_by_role("button",name="Still open · 1").click()
            audit.locator("article button").click()
            expect(page.locator(".gd-work h3")).to_have_text("Meta description")
            audit.get_by_role("button",name="All checks · 4").click()
            picture("movement",".gi-audit")
            audit.get_by_role("button",name="New problems · 1").click()
            audit.locator("article button").click()
            expect(page.locator(".gd-work h3")).to_have_text("Page title")
            page.get_by_label("Proposed text").fill("Jaipur pottery | Ceramics")
            page.get_by_role("button",name="Approve & track").click()
            expect(page.locator(".gd-work")).to_contain_text("Waiting for a new check")
            expect(page.locator(".gd-work")).to_contain_text("Jaipur pottery | Ceramics")
            with page.expect_download() as task:
                page.get_by_role("button",name="Download instructions").click()
            assert "Jaipur pottery | Ceramics" in task.value.path().read_text()
            sources=page.locator(".gi-sources")
            sources.locator("summary").click()
            expect(sources).to_contain_text("With sources · 3/3")
            sources.get_by_role("button",name="Lost · 1").click()
            expect(sources.locator("article")).to_contain_text("Blue Clay")
            expect(sources.locator("article")).not_to_contain_text("secret")
            sources.get_by_label("AI provider").select_option("openai")
            sources.get_by_role("button",name="Gained · 1").click()
            expect(sources.locator("article")).to_contain_text("handmade cups")
            sources.get_by_label("AI provider").select_option("")
            sources.get_by_label("Source domain").select_option("craftjournal.example.com")
            expect(sources.locator("article")).to_have_count(2)
            sources.get_by_label("Source domain").select_option("")
            picture("citations",".gi-sources")
            sources.locator("summary").click()
            picture("growth",".gd-growth")
            picture("search-home",".grohome")
            page.locator(".gd-extras summary").click()
            expect(page.locator(".gd-extras")).to_contain_text("All businesses")
            page.locator(".gd-extras summary").first.click()
            # Prove both the owner mutation and its follow-up read succeeded.
            # A failed approval, stale revision or rate limit must fail the test.
            endpoint=base+"/api/tools/outcomes/"+config["businesses"][intent]
            with page.expect_response(lambda r:r.url==endpoint and r.request.method=="GET",timeout=15000) as refreshed:
                with page.expect_response(lambda r:r.url==endpoint and r.request.method=="POST",timeout=15000) as closed:
                    page.get_by_role("button",name="Close review").click()
                assert closed.value.status==200,closed.value.status
            assert refreshed.value.status==200,refreshed.value.status
            assert not refreshed.value.json().get("review")
            expect(page.get_by_role("button",name="Approve & track")).to_be_visible()
            page.locator(".gd-score a").last.click()
            expect(page.locator(".gi-sources")).to_contain_text("With sources · 3/3")
        elif intent=="team":
            expect(page.locator(".gd-clients a")).to_have_count(3)
            expect(page.locator(".ga-score")).to_contain_text("17")
            page.get_by_label("Filter clients").select_option("missing")
            expect(page.locator(".gd-clients a")).to_have_count(1)
            expect(page.get_by_role("button",name="Approve report")).to_have_count(0)
            page.get_by_label("Filter by city").select_option("Agra")
            expect(page.get_by_role("button",name="Clear filters")).to_be_visible()
            page.get_by_role("button",name="Clear filters").click()
            page.get_by_role("button",name="28 days",exact=True).click()
            expect(page.locator(".ga-score")).to_contain_text("34")
            page.get_by_role("button",name="7 days",exact=True).click()
            expect(page.locator(".ga-score")).to_contain_text("17")
            expect(page.locator(".gsr-rivals")).to_contain_text("Indigo Works")
            page.locator(".gsr-compose summary").click()
            page.get_by_label("Agency name").fill("River Studio")
            page.get_by_role("button",name="Indigo",exact=True).click()
            page.get_by_role("checkbox",name="Repeat every").check()
            page.get_by_role("button",name="Prepare & schedule",exact=True).click()
            expect(page.locator(".gsr-brand")).to_contain_text("River Studio")
            expect(page.locator(".gsr-plan")).to_contain_text("Next draft")
            page.get_by_role("button",name="Pause schedule").click()
            expect(page.locator(".gsr-plan")).to_contain_text("Schedule paused")
            page.get_by_role("button",name="Approve report").click()
            expect(page.get_by_role("button",name="Download report")).to_be_visible()
            expect(page.locator(".ga-evidence")).to_contain_text("OpenAI")
            picture("portfolio",".gd-team")
            picture("agency-home",".grohome")
            with page.expect_download() as saved:
                page.get_by_role("button",name="Download report").click()
            html=saved.value.path().read_text()
            assert "Ceramics team" in html and "Other client" not in html and "<script" not in html
            assert "Indigo Works" not in html and "Private memo" not in html
            assert "River Studio" in html and "Private answer" not in html and "Private contact" not in html
            page.get_by_label("Client email").fill("web@example.invalid")
            page.get_by_role("button",name="Create private link").click()
            url=page.get_by_label("Private link",exact=True).input_value()
            assert url.startswith(base+"/client-review#")
            recipient=browser.new_page(viewport={"width":360,"height":850})
            recipient.on("pageerror",lambda e:errors.append(str(e)))
            recipient.route("**/*",lambda r:r.continue_() if r.request.url.startswith(base+"/") else r.abort())
            recipient.add_init_script("localStorage.setItem('rankai_token',"+json.dumps(config["sessions"]["web"])+")")
            recipient.goto(url)
            report=recipient.locator(".gar article")
            expect(report).to_contain_text("Ceramics team")
            expect(report).not_to_contain_text("Other client")
            expect(report).to_contain_text("Claude")
            expect(report).to_contain_text("River Studio")
            expect(report).not_to_contain_text("Indigo Works")
            for width in [320,390,1280]:
                recipient.set_viewport_size({"width":width,"height":1024})
                assert recipient.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
                if os.getenv("SCREEN_DIR"):
                    recipient.screenshot(path=os.path.join(os.environ["SCREEN_DIR"],"recipient"+str(width)+".png"),full_page=True)
            recipient.get_by_label("Language",exact=True).select_option("hi")
            expect(report).to_contain_text("वेबसाइट लीड")
            recipient.get_by_label("Language",exact=True).select_option("hinglish")
            expect(report).to_contain_text("Pehle")
            page.get_by_role("button",name="Withdraw approval").click()
            expect(page.get_by_role("button",name="Approve report")).to_be_visible()
            recipient.reload()
            expect(recipient.get_by_role("alert")).to_contain_text("Report unavailable")
            recipient.close()
            expect(page.get_by_role("button",name="Approve report")).to_be_visible()
        else:
            group=page.locator(".ops-controls").filter(has_text="AI budgets")
            group.get_by_role("button",name="Pause",exact=True).first.click()
            expect(group.get_by_role("button",name="Resume",exact=True)).to_be_visible()
            picture("operator",".ops-controls:has-text('AI budgets')")
            group.get_by_role("button",name="Resume",exact=True).click()
            expect(group.get_by_role("button",name="Pause",exact=True)).to_have_count(4)
            page.get_by_role("button",name="Pilot",exact=True).click()
            board=page.locator(".pr-board")
            expect(board).to_contain_text("Rehearsal only")
            expect(board.locator(".pr-counts")).to_contain_text("1/7")
            board.get_by_role("combobox",name="Device").select_option("Android")
            board.get_by_role("combobox",name="Language").select_option("Hindi")
            for key,value in [("minutes","9"),("baseline","18"),("guided","8")]:
                board.locator("input[name="+key+"]").fill(value)
            for item in board.locator(".pr-task input").all():
                item.check()
            for key in ["assisted","incident"]:
                board.locator("input[name="+key+"][value=no]").check()
            picture("pilot",".pr-board")
            board.get_by_role("button",name="Save observation").click()
            expect(board.locator(".pr-counts")).to_contain_text("2/7")
            expect(board).to_contain_text("All session targets met")
            board.get_by_role("button",name=re.compile("Site 1")).click()
            expect(board).to_contain_text("Tracked a sample lead")
            expect(board.locator("input[name=baseline]")).to_have_count(0)
            board.get_by_role("button",name=re.compile("Agency 1")).click()
            expect(board).to_contain_text("Verified client isolation")
            board.get_by_role("button",name=re.compile("Own shop")).click()
            expect(board).to_contain_text("18 original inputs")
            page.set_viewport_size({"width":320,"height":820})
            board.locator(".pr-picker select").select_option("site2")
            expect(board).to_contain_text("Tracked a sample lead")
            board.locator(".pr-picker select").select_option("agency1")
            expect(board).to_contain_text("Verified client isolation")
            assert board.evaluate("e=>e.scrollWidth<=e.clientWidth+1")
        page.close()
    assert not errors,errors
    browser.close()
    print("PASS: Growth consent, portfolio filters, signed-off download, private client link, withdrawal and provider pause on paired app at 320, 390 and 1280 px")
