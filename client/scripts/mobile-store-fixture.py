"""Exercise built storefront in Chromium against synthetic API responses."""
import os
import shutil
import time
import urllib.request
from playwright.sync_api import sync_playwright, expect
from business_visuals import check_visuals
from website_start import check_website_start

BASE = "http://127.0.0.1:4173"
for _ in range(30):
    try:
        with urllib.request.urlopen(BASE, timeout=1):
            break
    except OSError:
        time.sleep(1)
else:
    raise RuntimeError("Vite preview did not start")

profile = {
    "name": "Fixture Grocery", "location": "Demo", "hours": "",
    "about": "A synthetic store for UI testing.", "whatsapp": "",
    "theme": "Forest", "catalogue": ["Rice", "Flour"],
    "storeEnabled": True, "trackingEnabled": True,
    "website": {"enabled": True, "design": "Modern", "headline": "",
                "tagline": "", "cta": "", "aboutTitle": "", "gallery": False,
                "services": [], "faq": [], "commerce": {"mode": "manual"}}
}
products = [
    {"_id": "000000000000000000000001", "name": "Rice", "sku": "RICE",
     "category": "Grains", "description": "Fixture rice", "priceMinor": 14900,
     "currency": "INR", "inStock": True},
    {"_id": "000000000000000000000002", "name": "Flour", "sku": "FLOUR",
     "category": "Pantry", "variantGroup": "Flour", "variantLabel": "1 kg", "description": "Fixture flour", "priceMinor": 6900,
     "currency": "INR", "inStock": True},
    {"_id": "000000000000000000000003", "name": "Flour", "sku": "FLOUR-2KG",
     "category": "Pantry", "variantGroup": "Flour", "variantLabel": "2 kg",
     "description": "Fixture flour", "priceMinor": 12900, "currency": "INR", "inStock": True}
]

def mock(route):
    path = route.request.url.split("?")[0]
    if path.endswith("/products"):
        route.fulfill(json={"data": products, "storeMode": "manual", "testCheckout": False})
    elif path.endswith("/fixture-shop"):
        route.fulfill(json=profile)
    elif path.endswith("/quote"):
        route.fulfill(json={"data": {"subtotalMinor": 12900, "discountMinor": 1290,
                                    "shippingMinor": 0, "totalMinor": 11610,
                                    "couponCode": "SAVE10"}})
    elif path.endswith("/orders/track"):
        route.fulfill(json={"data": {"reference": "a" * 32, "status": "fulfilled",
                                     "totalMinor": 12900, "paymentStatus": "unpaid",
                                     "items": [{"name": "Flour", "variantLabel": "2 kg",
                                                "quantity": 1, "unitPriceMinor": 12900}],
                                     "canRequestReturn": True, "canLeaveFeedback": False}})
    elif path.endswith("/orders/return"):
        route.fulfill(status=201, json={"data": {"status": "requested"}})
    elif path.endswith("/buyer/code"):
        route.fulfill(json={"challenge": "test"})
    elif path.endswith("/buyer/verify"):
        route.fulfill(json={"token": "a"*64})
    elif path.endswith("/buyer"):
        route.fulfill(json={"email":"buyer@example.com","orders":[{
            "reference":"a"*32,"createdAt":"2026-01-01","status":"fulfilled","totalMinor":14900,
            "items":[{"name":"Rice","productId":products[0]["_id"],"quantity":1}]}],
            "rewards":[{"code":"LOYAL10","type":"percent","value":10,"remaining":0}],"address":""})
    elif path.endswith("/buyer/logout"):
        route.fulfill(status=204)
    elif path.endswith("/visit"):
        route.fulfill(status=204)
    else:
        route.fulfill(status=404, json={"message": "Fixture has no such endpoint"})

def no_overflow(page):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), page.url

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=shutil.which("google-chrome") or shutil.which("chromium"))
    check_visuals(browser,BASE)
    for width in (360, 390, 768, 1440):
        page = browser.new_page(viewport={"width": width, "height": 800})
        page.route("**/api/**", mock)
        page.goto(BASE + "/p/fixture-shop/shop")
        expect(page.get_by_role("heading", name="Rice", exact=True)).to_be_visible()
        no_overflow(page)
        login = page.get_by_text("Sign in to save orders", exact=False)
        login.click()
        page.locator('input[type="email"]:visible').first.fill("buyer@example.com")
        page.locator('input[name="consent"]').check()
        page.get_by_text("Email me a code").click()
        page.locator('input[name="code"]').fill("123456")
        page.get_by_text("Verify code").click()
        expect(page.get_by_text("Recent orders")).to_be_visible()
        expect(page.get_by_text("Use LOYAL10")).to_be_visible()
        if width==360:
            page.get_by_role("link",name="Track this order").click()
            expect(page.get_by_label("Order reference",exact=True)).to_have_value("a"*32)
            assert "a"*32 not in page.url
            page.goto(BASE+"/p/fixture-shop/account")
            expect(page.get_by_text("Recent orders")).to_be_visible()
            page.goto(BASE+"/p/fixture-shop/shop")
            page.get_by_text("My account & orders",exact=True).click()
        page.get_by_text("Add again at current prices").click()
        expect(page.get_by_text("Added to cart. Review current prices and quantities before ordering.")).to_be_visible()
        page.wait_for_function("JSON.parse(localStorage.getItem('growbhaya-cart:fixture-shop') || '{}')['000000000000000000000001'] === 1")
        no_overflow(page)
        page.get_by_text("Sign out", exact=True).click()
        login.click()
        page.evaluate("localStorage.removeItem('growbhaya-cart:fixture-shop')")
        page.reload()
        expect(page.get_by_role("heading", name="Rice", exact=True)).to_be_visible()
        nav = page.get_by_role("navigation", name="Quick shop navigation")
        if width <= 390:
            expect(nav).to_be_visible()
            expect(nav.get_by_role("link", name="Shop", exact=True)).to_have_attribute("aria-current", "page")
        else:
            expect(nav).to_be_hidden()
        page.get_by_role("button", name="Grains", exact=True).click()
        expect(page.get_by_role("heading", name="Flour", exact=True)).to_have_count(0)
        page.get_by_role("button", name="Add to cart").click()
        if width <= 390:
            nav.get_by_role("link", name="Cart", exact=True).click()
        else:
            page.get_by_role("link", name="Cart (1)", exact=True).click()
        expect(page.get_by_role("heading", name="Product subtotal ₹149.00")).to_be_visible()
        page.get_by_role("button", name="Add one Rice").click()
        page.reload()
        expect(page.get_by_role("heading", name="Product subtotal ₹298.00")).to_be_visible()
        no_overflow(page)
        page.get_by_role("button", name="Clear cart").click()
        expect(page.get_by_role("heading", name="Your cart is empty")).to_be_visible()
        page.get_by_role("link", name="Browse products").click()
        page.get_by_role("button", name="Pantry", exact=True).click()
        page.get_by_role("combobox", name="Variant for Flour").select_option("000000000000000000000003")
        page.get_by_role("button", name="Add to cart").click()
        page.get_by_role("link", name="Cart (1)", exact=True).click()
        expect(page.get_by_text("Flour · 2 kg", exact=True)).to_be_visible()
        expect(page.get_by_role("heading", name="Product subtotal ₹129.00")).to_be_visible()
        page.get_by_role("textbox", name="Coupon code (optional)").fill("SAVE10")
        expect(page.get_by_role("button", name="Place order", exact=True)).to_be_disabled()
        page.get_by_role("button", name="Apply coupon / review total").click()
        expect(page.get_by_text("Total ₹116.10", exact=True)).to_be_visible()
        expect(page.get_by_role("button", name="Place order", exact=True)).to_be_enabled()
        no_overflow(page)
        page.get_by_role("button", name="Clear cart").click()
        if width <= 390:
            nav.get_by_role("link", name="Orders", exact=True).click()
        else:
            page.get_by_role("link", name="Track order", exact=True).first.click()
        expect(page.get_by_role("heading", name="Track your order")).to_be_visible()
        page.get_by_role("textbox", name="Order reference").fill("a" * 32)
        page.get_by_label("Original mobile number").fill("9000000001")
        page.get_by_role("button", name="Find my order").click()
        page.get_by_role("textbox", name="Reason", exact=True).fill("Fixture return")
        page.get_by_role("button", name="Request return").click()
        expect(page.get_by_text("Return status: requested", exact=True)).to_be_visible()
        no_overflow(page)
        print(f"PASS {width}px: shop, category, persistent cart, variant selection, coupon quote, tracking, return request, no horizontal overflow")
        page.close()
    def signup_failure(route):
        if route.request.url.endswith("/auth/register"):
            assert route.request.post_data_json["workspaceName"] == "Demo shop"
            route.fulfill(status=503, json={"message":"Unavailable in fixture"})
        else:
            route.fulfill(status=404, json={"message":"Unavailable in fixture"})

    page = browser.new_page(viewport={"width":390,"height":820})
    page.route("**/api/**",signup_failure)
    page.goto(BASE+"/login?mode=register")
    page.locator("[data-language=en]").click()
    expect(page.locator(".gb-path")).to_have_count(3)
    page.locator(".gb-path").last.click()
    page.get_by_label("Full name").fill("Demo Owner")
    if not page.locator(".ga-workspace").evaluate("(node)=>node.open"):
        page.locator(".ga-workspace summary").click()
    page.locator("input[name=workspaceName]").fill("Demo shop")
    page.locator(".ga-submit").click()
    page.get_by_label("Email address").fill("signup@example.invalid")
    page.locator(".ga-submit").click()
    page.locator("input[name=password]").fill("Local-only-retry")
    page.locator(".ga-submit").click()
    expect(page.get_by_role("alert")).to_be_visible()
    page.locator(".gb-detail-back").click()
    expect(page.get_by_label("Email address")).to_have_value("signup@example.invalid")
    page.locator(".gb-detail-back").click()
    expect(page.locator("input[name=workspaceName]")).to_have_value("Demo shop")
    expect(page.locator(".ga-submit")).to_be_enabled()
    no_overflow(page)
    page.close()
    print("PASS: optional workspace, error recovery and signup input retention")

    def workspace(route):
        path = route.request.url.split("?")[0]
        if path.endswith("/auth/me"):
            route.fulfill(json={"data":{"user":{"id":"fixture","_id":"fixture","emailVerified":True,"email":"owner@example.com","name":"Demo owner","memberships":[],"workspaceRole":"owner"},
                "workspace":{"id":"shop","name":"A very long workspace name for the mobile layout test"}}})
        elif path.endswith("/businesses/places"):
            route.fulfill(json={"data":[{"googlePlaceId":"demo","name":"Demo Market","category":"Grocery","city":"Mathura","state":"Uttar Pradesh","postalCode":"281001","address":"Test Street","country":"India","phone":"+919000000001"}]})
        elif path.endswith("/businesses"):
            route.fulfill(json={"data":[]})
        else:
            route.fulfill(status=404, json={"message":"Unavailable in fixture"})

    page = browser.new_page(viewport={"width":360,"height":800})
    page.route("**/api/**",workspace)
    page.add_init_script("localStorage.setItem('rankai_token','fixture')")
    page.goto(BASE+"/onboarding")
    page.locator(".onboarding-next-button").click(timeout=10000)
    page.get_by_label("Business or shop name").fill("Demo Market")
    page.get_by_label("City, area or PIN code").fill("Mathura")
    page.locator(".listing-fields button").click()
    page.locator(".listing-option").click()
    expect(page.locator('input[name=postalCode]')).to_have_value("281001")
    page.locator('input[name=address]').fill("Corrected Street")
    no_overflow(page)
    page.locator(".onboarding-next-button").click()
    expect(page.locator(".onboarding-summary")).to_contain_text("Corrected Street")
    expect(page.get_by_text("GSTIN",exact=False)).to_have_count(0)
    no_overflow(page)
    page.close()
    print("PASS: mobile listing selection, editable address and review")

    for width in (360, 1280):
        current = {"revision": 3, "content":{"pages":{}, "pauseSignup":False, "pauseCheckout":False, "maintenance":False}}
        writes = []
        access_decisions = []
        def operator(route):
            path = route.request.url.split("?")[0]
            if path.endswith("/auth/me"):
                route.fulfill(json={"data":{"user":{"id":"platform","platformRole":"super_admin","emailVerified":True,
                    "name":"Test operator","memberships":[],"workspaceRole":"owner"},"workspace":{"id":"fixture"}}})
            elif path.endswith("/platform/dashboard-access"):
                state = ["pending","approved","revoked"][len(access_decisions)]
                row = {"name":"Asha","workspace":"Asha Kirana","email":"shop@example.invalid","userId":"person",
                       "workspaceId":"shop","access":{"revision":len(access_decisions)+1,"changedAt":"2026-12-29T08:00:00Z"}}
                route.fulfill(json={"rows":[row] if "status="+state in route.request.url else [],"more":False})
            elif path.endswith("/platform/dashboard-access/person/shop"):
                assert route.request.method=="PATCH"
                access_decisions.append(route.request.post_data_json)
                route.fulfill(json={"data":{}})
            elif path.endswith("/platform/metrics"):
                route.fulfill(json={"operations":{"www":True,"apex":True,"links":"www","pilotCount":0,
                    "revision":"abcdef12","places":True,"setup":"gemini","testCheckout":True,
                    "liveCheckout":False,"messages":False},"billing":"disabled","audit":[]})
            elif path.endswith("/platform/site"):
                writes.append(route.request.post_data_json)
                if len(writes) == 1:
                    route.fulfill(status=409,json={"message":"Another edit was published. Refresh first."})
                else:
                    current.update(revision=4, content=writes[-1]["content"])
                    route.fulfill(json={"revision":4})
            elif path.endswith("/site"):
                route.fulfill(json=current)
            else:
                workspace(route)

        page = browser.new_page(viewport={"width":width,"height":850})
        page.route("**/api/**", operator)
        page.add_init_script("localStorage.setItem('rankai_token','fixture')")
        page.goto(BASE+"/owner?tab=Operations")
        expect(page.get_by_text("www.growbhaya.com", exact=True)).to_be_visible()
        no_overflow(page)
        pause = page.get_by_role("button", name="Pause new accounts")
        page.once("dialog", lambda dialog: dialog.dismiss())
        pause.click()
        assert not writes
        page.on("dialog", lambda dialog: dialog.accept())
        pause.click()
        expect(page.get_by_role("alert")).to_contain_text("Another edit was published")
        pause.click()
        expect(page.get_by_role("button", name="Resume new accounts")).to_be_enabled()
        assert len(writes) == 2 and writes[-1] == {"revision":3,"content":{"pages":{}, "pauseSignup":True,"pauseCheckout":False,"maintenance":False}}
        no_overflow(page)
        page.get_by_role("button",name="Access",exact=True).click()
        expect(page.get_by_text("Asha Kirana",exact=True)).to_be_visible()
        no_overflow(page)
        if os.getenv("SCREEN_DIR"):
            page.screenshot(path=os.path.join(os.environ["SCREEN_DIR"],f"owner-access-{width}.png"),full_page=True)
        page.get_by_role("button",name="Approve",exact=True).click()
        expect(page.get_by_text("No pending requests.")).to_be_visible()
        page.get_by_role("button",name="Approved",exact=True).click()
        page.get_by_role("button",name="Revoke",exact=True).click()
        expect(page.get_by_text("No approved requests.")).to_be_visible()
        assert access_decisions == [{"action":"approve","revision":1},{"action":"revoke","revision":2}]
        no_overflow(page)
        page.close()
        print(f"PASS {width}px: owner can approve and revoke a dashboard request")
        print(f"PASS {width}px: operator status, dismissal, revision conflict and confirmed change")

    page = browser.new_page(viewport={"width":360,"height":800})
    page.route("**/api/**", workspace)
    page.add_init_script("localStorage.setItem('rankai_token','fixture')")
    page.goto(BASE+"/owner?tab=Operations")
    expect(page).to_have_url(BASE+"/dashboard")
    expect(page.locator(".ops-controls")).to_have_count(0)
    page.close()
    print("PASS: shop owners cannot access platform controls")

    briefs = []
    suggestions = []
    saves = []
    def guided(route):
        path = route.request.url.split("?")[0]
        if path.endswith("/auth/me"):
            route.fulfill(json={"data":{"user":{"id":"local","emailVerified":True,"name":"Local","workspaceRole":"owner"},
                "workspace":{"id":"first","simpleSetup":{"first":True,"ai":True,"orders":False,"brief":"claude","credits":{"remaining":3,"limit":3}}}}})
        elif path.endswith("/simple/brief"):
            briefs.append(route.request.post_data_json)
            route.fulfill(json={"data":{"name":"Fresh Bread","city":"Mathura","offer":"Bread"}})
        elif path.endswith("/simple/credits"):
            route.fulfill(json={"remaining":2,"limit":3})
        elif path.endswith("/setup-suggestions"):
            suggestions.append(route.request.post_data_json)
            if len(suggestions) == 1:
                route.fulfill(status=429,json={"message":"Quota reached"})
            else:
                route.fulfill(json={"data":{"categories":["Bakery","Cafe"],"description":"Fresh Bread in Mathura"}})
        elif path.endswith("/simple/confirm"):
            saves.append(route.request.post_data_json)
            route.fulfill(status=409,json={"code":"EXISTING_BUSINESS"})
        else:
            workspace(route)

    page = browser.new_page(viewport={"width":320,"height":740},color_scheme="dark")
    page.route("**/api/**",guided)
    page.add_init_script("localStorage.setItem('rankai_token','fixture')")
    page.goto(BASE+"/onboarding")
    page.get_by_role("button",name="Take my shop online",exact=False).click()
    story="Fresh Bread in Mathura sells Bread"
    page.get_by_label("Shop or business name").fill(story)
    extract=page.get_by_role("button",name="Find all three details")
    page.once("dialog",lambda d:d.dismiss())
    extract.click()
    assert not briefs
    page.once("dialog",lambda d:d.accept())
    extract.click()
    expect(page.get_by_text("2 / 3",exact=True)).to_be_visible()
    assert briefs==[{"provider":"claude","text":story,"consent":True}]
    ask=page.get_by_role("button",name="Get AI suggestions")
    assert not suggestions and not saves
    ask.click()
    expect(page.get_by_role("alert")).to_contain_text("No suggestions")
    expect(page.get_by_label("Business category")).to_have_value("Bread")
    ask.click()
    page.get_by_role("button",name="Bakery",exact=True).click()
    expect(page.get_by_label("Business category")).to_have_value("Bakery")
    page.get_by_role("button",name="Use this description").click()
    page.get_by_label("Page description").fill("Fresh Bread sells bread in Mathura.")
    page.reload()
    expect(page.get_by_label("Page description")).to_have_value("Fresh Bread sells bread in Mathura.")
    no_overflow(page)
    assert len(suggestions)==2 and not saves
    page.get_by_role("button",name="Confirm and save privately").click()
    expect(page.get_by_role("alert")).to_contain_text("already has a business")
    assert len(saves)==1 and saves[0]["approved"] is True and saves[0]["category"]=="Bakery"
    assert saves[0]["about"]=="Fresh Bread sells bread in Mathura."
    page.evaluate("localStorage.setItem('rankai_token','different-account')")
    page.get_by_role("button",name="Confirm and save privately").click()
    expect(page.get_by_role("alert")).to_contain_text("session changed")
    assert len(saves)==1
    page.close()
    print("PASS: opt-in AI, quota fallback, explicit category approval, existing business and changed session")

    ranked=[]
    requests=[]
    approved=[]
    check_website_start(browser, BASE)
    def premium(route):
        path=route.request.url.split("?")[0]
        if path.endswith("/auth/me"):
            route.fulfill(json={"data":{"user":{"id":"local","emailVerified":True,"name":"Owner","workspaceRole":"owner"},
              "workspace":{"id":"first","name":"Asha Salon","plan":"starter","advancedAccess":{"status":"locked","revision":0},
              "simpleSetup":{"first":False,"designAI":"gemini","copyReview":True,"websiteAI":"gemini","credits":{"remaining":10,"limit":10}}}}})
        elif path.endswith("/businesses"):
            route.fulfill(json={"data":[{"_id":"demo","name":"Asha Salon","category":"Salon","city":"Mathura","localOffer":"Haircuts, styling","description":"Haircuts in Mathura"}]})
        elif path.endswith("/auth/workspaces"):
            route.fulfill(json={"data":[{"id":"first","name":"Asha Salon","role":"owner"}]})
        elif path.endswith("/presence/manage/demo"):
            if route.request.method=="PUT":
                approved.append(route.request.post_data_json)
                return route.fulfill(status=201,json={"draft":approved[-1]["profile"],"websiteTier":"premium","revision":1})
            assert route.request.method=="GET"
            if approved:
                return route.fulfill(json={"needsRegistration":False,"revision":1,"websiteTier":"premium",
                   "draft":{**approved[0]["profile"],"studioLanguage":"en"}})
            route.fulfill(json={"needsRegistration":False,"revision":0,"websiteTier":"premium"})
        elif path.endswith("/growth/demo/website-draft"):
            requests.append(route.request.post_data_json)
            route.fulfill(json={"data":{"provider":"gemini","headline":"Asha Salon in Mathura",
                "tagline":"Talk to Asha about a haircut or a new style.","cta":"Ask about a haircut","aboutTitle":"Meet Asha",
                "design":"Modern","theme":"Plum","about":"Do not apply","commerce":{"mode":"online"}}})
        elif path.endswith("/experience"):
            route.fulfill(json={"data":{"mode":"simple","language":"en"}})
        elif path.endswith("/simple/styles"):
            ranked.append(route.request.post_data_json)
            route.fulfill(json={"data":{"picks":[8,5,0]}})
        elif path.endswith("/simple/credits"):
            route.fulfill(json={"remaining":9-len(requests),"limit":10})
        else:
            workspace(route)
    page=browser.new_page(viewport={"width":390,"height":840})
    page.route("**/api/**",premium)
    page.add_init_script("localStorage.setItem('rankai_token','fixture')")
    page.goto(BASE+"/dashboard/presence")
    designs=page.locator(".gs-templates button")
    expect(designs).to_have_count(3, timeout=15000)
    page.get_by_role("button",name="See all 9 looks").click()
    expect(designs).to_have_count(9)
    assert not ranked
    page.once("dialog",lambda dialog:dialog.accept())
    page.get_by_role("button",name="Ask AI for the top 3").click()
    expect(designs).to_have_count(3)
    expect(designs.nth(2)).to_have_attribute("aria-pressed","true")
    expect(page.get_by_text("AI #1",exact=True)).to_be_visible()
    assert len(ranked)==1 and len(ranked[0]["styles"])==9 and ranked[0]["consent"] is True
    designs.first.click()
    expect(designs.first).to_have_attribute("aria-pressed","true")
    expect(page.locator(".gs-approval small")).to_contain_text("9 / 10")
    no_overflow(page)
    if os.getenv("SCREEN_DIR"):
        page.set_viewport_size({"width":390,"height":1380})
        page.evaluate("scrollTo(0,0)")
        page.screenshot(path=os.path.join(os.environ["SCREEN_DIR"],"premium-sample.png"),animations="disabled")
        page.set_viewport_size({"width":390,"height":840})
    writer=page.locator(".gb-writer")
    writer.locator("summary").click()
    write=writer.get_by_role("button",name="Write my page",exact=False)
    writer.get_by_role("textbox").fill("www.invalid")
    expect(write).to_be_disabled()
    page.evaluate("""void(window.SpeechRecognition=class {
        start(){this.onresult({results:[[{transcript:'Short and friendly',confidence:.98}]]});this.onend()}
        abort(){}
    })""")
    page.once("dialog",lambda d:d.accept())
    writer.get_by_role("button",name="Speak").click()
    expect(writer.get_by_role("textbox")).to_have_value("Short and friendly")
    page.once("dialog",lambda d:d.dismiss())
    write.click()
    assert not requests
    dialogs=[]
    page.once("dialog",lambda d:(dialogs.append(d.message),d.accept()))
    write.click()
    rows=writer.get_by_role("checkbox")
    expect(rows).to_have_count(4)
    assert all(v in dialogs[0] for v in ["Gemini","1 credit","Asha Salon","Short and friendly","Mathura"])
    assert len(requests)==1 and requests[0]["review"]=={"provider":"gemini","consent":True,
      "facts":{"name":"Asha Salon","city":"Mathura","category":"Salon","localOffer":"Haircuts, styling"}}
    assert requests[0]["requirements"]=="Short and friendly"
    expect(page.locator(".gs-approval small")).to_contain_text("8 / 10")
    accept=writer.get_by_role("button",name="Show in preview")
    expect(accept).to_be_disabled()
    rows.first.check()
    title=page.locator(".gs-full-site h1").first
    expect(title).to_have_text("Asha Salon")
    no_overflow(page)
    if os.getenv("SCREEN_DIR"):
        page.set_viewport_size({"width":390,"height":1280})
        writer.evaluate("el=>el.scrollIntoView({block:'center',behavior:'instant'})")
        writer.screenshot(path=os.path.join(os.environ["SCREEN_DIR"],"copy-review.png"),animations="disabled")
        page.set_viewport_size({"width":390,"height":840})
    accept.click()
    expect(title).to_have_text("Asha Salon in Mathura")
    expect(page.locator(".gs-full-site")).not_to_contain_text("Talk to Asha")
    writer.get_by_role("button",name="Remove AI text").click()
    expect(title).to_have_text("Asha Salon")
    writer.locator("summary").click()
    accept.click()
    expect(title).to_have_text("Asha Salon in Mathura")
    assert len(requests)==1 and not approved
    page.get_by_role("button",name="Toggle site navigation").click()
    page.get_by_role("navigation",name="Website navigation").get_by_role("button",name="Services",exact=True).click()
    expect(page.get_by_role("heading",name="Products & services",exact=True)).to_be_visible()
    page.once("dialog",lambda d:d.dismiss())
    page.locator(".gs-approval .gs-save").click()
    assert not approved
    page.once("dialog",lambda d:d.accept())
    with page.expect_response("**/presence/manage/demo"):
        page.locator(".gs-approval .gs-save").click()
    assert len(approved)==1 and approved[0]["action"]=="draft"
    saved=approved[0]["profile"]
    assert saved["website"]["headline"]=="Asha Salon in Mathura" and not saved["website"]["tagline"]
    assert not saved["website"].get("commerce") and saved["about"]=="Haircuts in Mathura"
    page.reload()
    page.get_by_role("button",name="Make changes",exact=True).click(timeout=15000)
    contact=page.locator(".pb-device .ds-cta button").first
    expect(contact).to_be_visible()
    assert contact.evaluate(r"""button=>{
        const css=getComputedStyle(button)
        const luminance=rgb=>rgb.match(/\d+/g).slice(0,3).map(v=>Number(v)/255)
          .map(c=>c<=0.04045?c/12.92:((c+.055)/1.055)**2.4)
          .reduce((total,c,i)=>total+c*[.2126,.7152,.0722][i],0)
        const fg=luminance(css.color),bg=luminance(css.backgroundColor)
        return css.backgroundColor.startsWith('rgb(')&&(Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05)>=4.5
    }"""), "The manual preview lost the cover's contact button colours"
    no_overflow(page)
    page.close()
    print("PASS: voice, cancel, scoped writer consent, one of four suggestions, undo, no extra credit and private save")
    print("PASS: premium local owner explores nine looks, approves a model shortlist and chooses a multi-page preview")

    stock=[]
    def commerce(route):
        path=route.request.url.split("?")[0]
        if path.endswith("/auth/me"):
            return route.fulfill(json={"data":{"user":{"id":"local","emailVerified":True,"name":"Owner","workspaceRole":"owner"},
                "workspace":{"id":"first","name":"Asha Kirana","plan":"growth","advancedAccess":{"status":"locked","revision":0},
                "simpleSetup":{"first":False,"designAI":"gemini","credits":{"remaining":30,"limit":30}}}}})
        if path.endswith("/businesses"):
            return route.fulfill(json={"data":[{"_id":"demo","name":"Asha Kirana","category":"Grocery","city":"Mathura","localOffer":"Rice, flour","description":"Rice and flour in Mathura"}]})
        if path.endswith("/presence/manage/demo/products"):
            if route.request.method=="POST":
                stock.append(route.request.post_data_json)
                return route.fulfill(status=201,json={"data":stock[-1]})
            return route.fulfill(json={"data":stock,"more":False})
        if path.endswith("/presence/manage/demo"):
            if route.request.method=="PUT":
                draft=route.request.post_data_json
                assert draft["action"]=="draft" and draft["profile"]["website"]["commerce"]["mode"]=="manual"
                return route.fulfill(status=201,json={"draft":draft["profile"],"websiteTier":"advanced","revision":1})
            assert route.request.method=="GET"
            return route.fulfill(json={"needsRegistration":False,"revision":0,"websiteTier":"advanced"})
        if path.endswith("/simple/credits"):
            return route.fulfill(json={"remaining":29,"limit":30})
        premium(route)
    page=browser.new_page(viewport={"width":390,"height":900})
    page.route("**/api/**",commerce)
    page.add_init_script("localStorage.setItem('rankai_token','fixture')")
    page.goto(BASE+"/dashboard/presence")
    page.get_by_role("button",name="Shop orders",exact=True).click()
    page.get_by_label("Preferred look").select_option("Elegant")
    choices=page.locator(".gs-templates button")
    expect(page.locator(".pw")).to_have_attribute("data-layout","grocery")
    expect(page.locator(".pw")).to_have_attribute("data-site-kind","commerce")
    page.once("dialog",lambda d:d.accept())
    page.get_by_role("button",name="Ask AI for the top 3").click()
    expect(choices.first).to_contain_text("AI #1")
    assert ranked[-1]["goal"]=="shop" and ranked[-1]["preference"]=="Elegant"
    assert len({r["shopLayout"] for r in ranked[-1]["styles"]})==3
    expect(choices.nth(2)).to_have_attribute("aria-pressed","true")
    choices.first.click()
    expect(page.locator(".pw")).to_have_attribute("data-layout","fashion")
    no_overflow(page)
    if os.getenv("SCREEN_DIR"):
        page.set_viewport_size({"width":390,"height":1390})
        page.evaluate("scrollTo({top:0,behavior:'instant'})")
        page.screenshot(path=os.path.join(os.environ["SCREEN_DIR"],"commerce-styles.png"),animations="disabled")
    nav=page.get_by_role("navigation",name="Quick shop navigation")
    for section,heading in [("Account","Buyer account preview"),("Cart","Shopping cart preview"),("Orders","Order tracking preview")]:
        nav.get_by_role("button",name=section,exact=True).click()
        expect(page.get_by_role("heading",name=heading)).to_be_visible()
        no_overflow(page)
    page.get_by_role("button",name="Enquiries",exact=True).click()
    expect(page.locator(".pw")).to_have_attribute("data-site-kind","services")
    page.get_by_role("button",name="Shop orders",exact=True).click()
    page.once("dialog",lambda dialog:dialog.accept())
    page.get_by_role("button",name="Save this private draft").click()
    inventory=page.locator(".gs-inventory")
    inventory.get_by_role("button",name="Rice",exact=True).click()
    inventory.get_by_label("Price with tax").fill("89.50")
    inventory.get_by_label("Units in stock").fill("12")
    page.once("dialog",lambda dialog:dialog.dismiss())
    inventory.get_by_role("button",name="Review product").click()
    assert not stock
    page.once("dialog",lambda dialog:dialog.accept())
    inventory.get_by_role("button",name="Review product").click()
    expect(inventory.get_by_role("status")).to_contain_text("Products are in stock")
    assert len(stock)==1 and stock[0]["priceMinor"]==8950 and stock[0]["stock"]==12
    no_overflow(page)
    page.close()
    print("PASS: store choice, style preference, AI shortlist, manual override and account, cart and tracking previews")

    def gate(route):
        path = route.request.url.split("?")[0]
        if path.endswith("/businesses"):
            route.fulfill(json={"data":[{"_id":"demo","name":"Demo Market","city":"Mathura","country":"India"}]})
        elif path.endswith("/presence/manage/demo"):
            route.fulfill(json={"needsRegistration":True,"revision":0,"websiteTier":"basic"})
        elif path.endswith("/businesses/demo/registration"):
            assert route.request.post_data_json == {"unregistered":True}
            route.fulfill(json={"kind":"declared"})
        else:
            workspace(route)

    page = browser.new_page(viewport={"width":360,"height":800})
    page.route("**/api/**",gate)
    page.add_init_script("localStorage.setItem('rankai_token','fixture')")
    page.goto(BASE+"/dashboard/presence")
    expect(page.get_by_text("Save declaration",exact=True)).to_be_disabled(timeout=15000)
    expect(page.get_by_text("Save draft",exact=True)).to_be_enabled()
    expect(page.get_by_role("button",name="Publish page")).to_be_disabled()
    page.locator(".gst-declaration input").check()
    no_overflow(page)
    page.get_by_text("Save declaration",exact=True).click()
    expect(page.get_by_role("button",name="Publish page")).to_be_enabled()
    expect(page.locator(".site-registration")).to_have_count(0)
    page.close()
    print("PASS: mobile website registration and small merchant declaration")

    for width in (320,360,390,768):
        page = browser.new_page(viewport={"width":width,"height":740}, has_touch=True, color_scheme="light")
        page.route("**/api/**", workspace)
        page.goto(BASE + "/")
        expect(page.locator(".dv-bar")).to_be_visible()
        no_overflow(page)
        expect(page.locator("html")).to_have_attribute("data-theme", "light")
        page.emulate_media(color_scheme="dark")
        expect(page.locator("html")).to_have_attribute("data-theme", "dark")
        page.emulate_media(color_scheme="light")
        expect(page.locator("html")).to_have_attribute("data-theme", "light")
        page.locator(".dv-bar .dv-menu").click(timeout=5000)
        expect(page.locator("#dv-nav")).to_be_visible()
        def palette():
            return page.evaluate("""() => ['.gb-public', '.gb-header', '.gb-copy h1', '.gb-preview-body']
                .map(selector => {
                    const style = getComputedStyle(document.querySelector(selector))
                    return [style.backgroundColor, style.color]
                })""")
        light = palette()
        page.get_by_role("button", name="Appearance, switch to dark mode").tap()
        expect(page.locator("html")).to_have_attribute("data-theme", "dark")
        assert all(a != b for a, b in zip(light, palette()))
        expect(page.locator(".gb-theme button")).to_have_accessible_name("Switch to light mode")
        page.get_by_role("button", name="Products", exact=True).click()
        page.locator("#dv-nav").get_by_role("link", name="Website builder", exact=False).click()
        expect(page).to_have_url(BASE + "/products/website-builder")
        expect(page.locator(".dv-bar")).to_have_count(1)
        no_overflow(page)
        page.reload()
        expect(page.locator("main h1")).to_be_visible()
        expect(page).to_have_url(BASE + "/products/website-builder")
        expect(page.locator("html")).to_have_attribute("data-theme", "dark")
        page.locator(".gb-theme button").tap()
        expect(page.locator("html")).to_have_attribute("data-theme", "light")
        page.emulate_media(color_scheme="dark")
        page.reload()
        expect(page.locator("main h1")).to_be_visible()
        expect(page.locator("html")).to_have_attribute("data-theme", "light")
        page.evaluate("localStorage.setItem('rankai_token','fixture')")
        page.on("pageerror", lambda e: print("page error",str(e)[:300]))
        page.goto(BASE + "/dashboard")
        page.wait_for_timeout(800)
        expect(page.locator(".gv-top")).to_be_visible()
        for mode,customer in (("simple","small"),("advanced","medium")):
            page.evaluate("customer=>localStorage.setItem('growbhaya-experience:fixture:shop',JSON.stringify({businessType:customer}))",customer)
            page.reload()
            expect(page.locator('.gv-top')).to_be_visible()
            expect(page.locator('select[aria-label="Dashboard mode"]')).to_have_count(0)
            expect(page.locator('.gv-simple-home')).to_have_count(1 if mode=='simple' else 0)
            page.wait_for_timeout(350)
            no_overflow(page)
            for element in page.locator(".gv-top > *").all():
                rect = element.bounding_box()
                assert rect and rect["x"] >= -1 and rect["x"]+rect["width"] <= width+1, (width,mode,rect)
            page.get_by_label("Open menu",exact=True).click(timeout=5000)
            expect(page.locator(".gv-side")).to_be_visible()
            page.get_by_label("Close menu",exact=True).click(timeout=5000)
        print(f"PASS {width}px landing, workspace, merchant and growth navigation")
        page.close()
    browser.close()
