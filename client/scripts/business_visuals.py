"""Customer-visible category examples. All requests stay local, all shop data synthetic."""
import json
import os
import shutil
import subprocess
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect

def check_visuals(browser,base):
    assert base=="http://127.0.0.1:4173"
    cases=[
        ("beauty","Noor Studio","Lucknow","Rituals for a slower day.", "Hair, skin and bridal care in Hazratganj.",
         ["Hair spa","Bridal styling","Scalp treatment"],"Request a visit","book"),
        ("food","Chai Ghar","Jaipur","A cup worth slowing down for.","Small-batch chai, hot snacks and a seat by the window.",
         ["Masala chai","Kulhad chai","Matar kachori"],"Explore menu","services"),
        ("service","Aangan Repairs","Agra","A little help around home.","Talk to a local specialist about a repair, installation or service visit.",
         ["Tap repair","Fan installation","Electrical services"],"Request a quote","contact"),
        ("retail","Bazaar Fresh","Indore","Fresh picks for your week.","From seasonal fruit to everyday pantry essentials. Collect your order at the shop.",
         ["Kesar mangoes","Basmati rice","Mustard oil"],"Visit the store","shop"),
        ("learn","Aaroh Academy","Delhi","Find your next lesson.","Explore small group classes for maths and science.",
         ["Maths","Physics","Biology"],"Ask about a course","contact"),
        ("property","Dvara Homes","Pune","Find room to grow.","Explore homes and arrange a viewing with our team.",
         ["Courtyard home","Studio apartment","Garden flat"],"Request a viewing","contact"),
        ("stay","Lake House","Nainital","Slow mornings by the lake.","Ask our hosts about rooms for your travel dates.",
         ["Valley view","Family suite","Lake room"],"Ask about dates","contact"),
        ("supplier","Sutra Textiles","Surat","Fabrics by the roll.","Choose a fabric and ask for wholesale pricing.",
         ["Cotton","Silk","Linen"],"Ask for bulk pricing","contact"),
        ("software","Ledger Desk","Indore","Make space for work.","Get a guided walkthrough for your team.",
         ["Billing","Projects","Time tracking"],"Request a demo","contact"),
        ("fashion","Raag","Udaipur","Draped in colour.","Discover the festive collection and find your size.",
         ["Silk saree","Cotton kurta","Dupatta"],"Visit the store","shop"),
    ]
    # Use the same local layout defaults that the merchant sees.
    styles=json.loads(subprocess.check_output(["node","--input-type=module","-e","""
        import {recommendVisual} from './src/simple/businessStudio.mjs'
        const access={scene:['spread','poster','showroom'],tone:['sand','bloom','pine','lake','spice','night','violet'],
          frame:['soft','arch','round','cut'],font:['book','clean','display'],motion:['still']}
        console.log(JSON.stringify(JSON.parse(process.argv[1]).map(([industry,name,location,,,catalogue])=>
          recommendVisual({industry,name,location,catalogue},access))))
    """,json.dumps(cases)]))
    for index,(kind,name,city,headline,tagline,items,action,destination) in enumerate(cases):
        shop=destination=="shop"
        booking=destination=="book"
        profile=dict(industry=kind,name=name,location=city,about=tagline,hours="",studioLanguage="en",
            theme="Forest",catalogue=items,prices=[] if shop else ["₹450","₹900","₹750"] if booking else [],
            storeEnabled=shop,bookingEnabled=booking,trackingEnabled=True,bookingTimezone="Asia/Kolkata",
            website=dict(enabled=True,visual=dict(styles[index],motion="rise"),headline=headline,tagline=tagline,
            design="Editorial",services=[],faq=[],booking=booking,cta="",gallery=False,
            commerce=dict(mode="manual" if shop else "enquiry")))
        page=browser.new_page(viewport={"width":1360,"height":920},reduced_motion="reduce")
        errors=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        def respond(route):
            url=route.request.url
            if not url.startswith(base+"/"):
                route.abort()
                return
            path=urlsplit(url).path
            if not path.startswith("/api/"):
                route.continue_()
            elif path.endswith("/visual-demo"):
                route.fulfill(json=profile)
            elif path.endswith("/products") and shop:
                route.fulfill(json=dict(storeMode="manual",fulfillmentMethods=["pickup"],data=[
                    dict(_id=str(n+1).zfill(24),sku="STORE-"+str(n),name=label,priceMinor=10000*(n+1),
                         inStock=True,category="Collection",description="") for n,label in enumerate(items)]))
            elif path.endswith("/visit"):
                route.fulfill(status=204)
            else:
                route.fulfill(status=404,json={})
        page.route("**/*",respond)
        page.goto(base+"/p/visual-demo")
        expect(page.locator(".bv h1")).to_have_text(headline)
        expect(page.locator(".bv")).to_have_attribute("data-scene",styles[index]["scene"])
        expect(page.locator(".pw-shop-bottom")).to_have_count(1 if shop else 0)
        if not shop:
            expect(page.locator(".pw a[href$='/track'], .pw a[href$='/cart'],.storefront")).to_have_count(0)
        else:
            expect(page.locator(".store-grid")).to_contain_text(items[0])
        for width in [1360,390,320]:
            page.set_viewport_size({"width":width,"height":920})
            page.evaluate("document.fonts.ready")
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),(kind,width)
            assert page.locator(".bv").evaluate("e=>e.scrollWidth<=e.clientWidth+1"),(kind,width)
            assert page.locator(".bv-stage").evaluate("e=>getComputedStyle(e).animationName")=="none"
            if os.getenv("SCREEN_DIR"):
                page.screenshot(path=os.path.join(os.environ["SCREEN_DIR"],kind+str(width)+".png"),animations="disabled")
        page.emulate_media(reduced_motion="no-preference")
        expect(page.locator(".bv-stage")).to_have_css("animation-name","bv-rise")
        if booking:
            page.locator(".bv-list article").nth(1).get_by_role("link",name=action).click()
            expect(page.locator(".wb-booking select[name=service]")).to_have_value(items[1])
        else:
            page.locator(".bv .ds-cta").get_by_role("link",name=action,exact=True).click()
        expect(page).to_have_url(base+"/p/visual-demo/"+destination)
        if destination=="services":
            expect(page.locator(".bv-list")).to_contain_text(items[2])
        assert not errors,errors
        page.close()
        print("PASS",kind,destination)

if __name__=="__main__":
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=shutil.which("google-chrome") or shutil.which("chromium"))
        check_visuals(browser,"http://127.0.0.1:4173")
        browser.close()
