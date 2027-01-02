"""Verify the public customer flow after a synthetic owner authorizes the exact saved version."""
import json
import os
import re
import shutil
import sys
from playwright.sync_api import sync_playwright,expect

data=json.load(sys.stdin)
base,slug=data["base"],data["slug"]
assert re.fullmatch(r'http://127\.0\.0\.1:\d+',base)
url=base+"/p/"+slug
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=shutil.which("google-chrome") or shutil.which("chromium"))
    page=browser.new_page(viewport={"width":1400,"height":980},reduced_motion="reduce")
    page.set_default_timeout(9000)
    page.route("**/*",lambda r:r.continue_() if r.request.url.startswith(base+"/") else r.abort())
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.add_init_script("""window.Razorpay=class {
      constructor(options){this.options=options}
      on(){}
      open(){
        const {key,amount,currency,order_id,handler}=this.options
        if(key!=='rzp_test_SyntheticShop'||amount!==65000||currency!=='INR'||order_id!=='order_Pilot')throw Error('Wrong test checkout')
        handler("""+json.dumps(data["receipt"])+""")
      }
    }""")
    page.goto(url)
    expect(page.locator(".cc-hero h1")).to_have_text("Handmade in Jaipur")
    for width in [320,390,1280]:
        page.set_viewport_size({"width":width,"height":870})
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    page.locator(".cc-tabs").get_by_text("Tableware",exact=True).click()
    expect(page.locator(".cc-products")).not_to_contain_text("Gift hamper")
    row=page.locator(".cc-products article").filter(has_text="Stoneware cups")
    row.locator(".cc-like").click()
    row.locator(".cc-card").click()
    assert page.locator(".cc-dialog .cc-main").evaluate("el=>getComputedStyle(el).backgroundColor")=="rgb(42, 33, 28)"
    page.locator(".cc-dialog .cc-main").click()
    expect(page.locator(".cc-line")).to_contain_text("Stoneware cups")
    page.locator(".cc-dialog .cc-main").click()
    expect(page).to_have_url(url+"/cart")
    expect(page.locator("#store-cart")).to_contain_text("Stoneware cups")
    page.goto(url)
    expect(page.get_by_role("button",name="Save · Stoneware cups",exact=True)).to_have_attribute("aria-pressed","true")
    page.locator(".cc-tools button").last.click()
    page.locator(".cc-line button").first.click()
    expect(page.locator(".cc-line")).to_have_count(0)
    page.keyboard.press("Escape")
    print("PASS: owner-approved storefront, filtered stock, wishlist and shared cart across the public store")
    page.set_viewport_size({"width":1400,"height":980})
    page.goto(url+"/page-catalogue")
    try:
        expect(page.locator(".sp h1")).to_have_text("Everyday stoneware")
        expect(page).to_have_title(re.compile("Everyday stoneware"))
        expect(page.locator(".sp-store")).to_contain_text("Stoneware cups")
        def responsive(name):
            for width in [1400,390,320]:
                page.set_viewport_size({"width":width,"height":940})
                page.evaluate("document.fonts.ready")
                assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),(name,width)
                if os.getenv("SCREEN_DIR"):
                    page.screenshot(path=os.path.join(os.environ["SCREEN_DIR"],name+str(width)+".png"),animations="disabled")
        expect(page.locator(".sp-store .store-grid")).not_to_contain_text("Gift hamper")
        more=page.locator(".pw-header .pw-more>button")
        more.click()
        expect(page.locator(".pw-more>div")).to_be_visible()
        page.keyboard.press("Escape")
        expect(page.locator(".pw-more>div")).to_be_hidden()
        expect(more).to_be_focused()
        page.locator(".sp-kicker").click()
        responsive("collection")
        page.locator(".sp-store").get_by_role("button",name="Add to cart",exact=True).click()
        page.locator(".pw-menu").click()
        page.locator(".pw-header").get_by_role("link",name="The gifting edit").click()
        expect(page.locator(".sp-store .store-grid")).to_contain_text("Gift hamper")
        expect(page.locator(".sp-store .store-grid")).not_to_contain_text("Stoneware cups")
        page.get_by_role("navigation",name="Quick shop navigation").get_by_role("link",name="Cart").click()
        expect(page.locator("#store-cart")).to_contain_text("Stoneware cups")
        expect(page).to_have_url(url+"/cart")
        expect(page.locator("#store-cart option[value=pickup]")).to_have_count(1)
        expect(page.locator("#store-cart option[value=delivery]")).to_have_count(0)
        expect(page.locator("#store-cart textarea[name=deliveryAddress]")).to_have_count(0)
        expect(page.locator("#store-cart")).not_to_contain_text("Delivery availability")
        page.get_by_label(re.compile("Simulate checkout")).check()
        page.locator("#store-cart input[name=name]").fill("Pilot buyer")
        page.locator("#store-cart input[type=tel]").fill("9000000001")
        page.locator("#store-cart input[name=consent]").check()
        page.get_by_role("button",name="Create test order").click()
        page.get_by_role("button",name="Open test checkout").click()
        expect(page.locator(".store-confirmation")).to_contain_text("Payment verified")
        if os.getenv("SCREEN_DIR"):
            page.locator(".store-confirmation").screenshot(path=os.path.join(os.environ["SCREEN_DIR"],"test-payment.png"))
        page.get_by_role("button",name="Continue shopping").click()
        page.locator(".pw-menu").click()
        page.locator(".pw-header").get_by_role("link",name="The gifting edit").click()
        expect(page.locator(".sp")).to_have_attribute("data-look","market")
        expect(page.locator(".sp-store .store-grid")).to_contain_text("Gift hamper")
        page.locator(".store-categories").get_by_role("button",name="All products").click()
        expect(page.locator(".sp-store .store-grid")).to_contain_text("Stoneware cups")
        page.evaluate("window.scrollTo(0,0)")
        responsive("gifting")
        page.get_by_role("navigation",name="Quick shop navigation").get_by_role("link",name="Orders").click()
        expect(page.locator(".store-tracking")).to_be_visible()
        page.goto(url+"/page-unknown")
        expect(page.locator(".pw h1")).to_contain_text("available")
        expect(page.locator('meta[name="robots"][content*="noindex"]').first).to_be_attached()
        assert not errors,errors
    except Exception:
        print(page.locator("body").inner_text()[:450],errors)
        if os.getenv("SCREEN_DIR"):
            page.screenshot(path=os.path.join(os.environ["SCREEN_DIR"],"buyer-failure.png"))
        raise
    finally:
        browser.close()
