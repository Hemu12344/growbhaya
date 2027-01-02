"""Ephemeral owner fixture. Browser traffic stays on the local test server."""
import json, re, shutil, sys, os
from playwright.sync_api import sync_playwright, expect

config = json.load(sys.stdin)
origin = config["origin"]
assert re.fullmatch(r"http://127\.0\.0\.1:\d+", origin)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("google-chrome") or shutil.which("chromium"))
    errors = []
    p = browser.new_page(viewport={"width": 360, "height": 860})
    p.set_default_timeout(8000)
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.route("**/*", lambda r: r.continue_() if r.request.url.startswith(origin+"/") else r.abort())
    p.add_init_script("localStorage.setItem('rankai_token',"+json.dumps(config["session"])+")")
    p.goto(origin+"/dashboard/operations")
    expect(p.locator(".ops")).to_be_visible(timeout=8000)
    for width in [360, 1280]:
        p.set_viewport_size({"width":width,"height":860})
        for label,expected in [("Delivery","Out for delivery"),("Team","Staff access"),("Alerts","WhatsApp"),("Domain","Connect a subdomain"),("Readiness","Launch readiness"),("Accounts","Payment register")]:
            p.locator(".ops nav").get_by_text(label, exact=True).click()
            expect(p.locator(".ops")).to_contain_text(expected)
            if label=="Accounts":
                expect(p.locator(".ops")).to_contain_text("Review unconfirmed entries")
                p.get_by_label("Posting",exact=True).select_option(index=1)
                expect(p.get_by_text("Confirmed in ledger", exact=True)).to_be_disabled()
                p.get_by_label("Enter the checked amount in rupees").fill("620.00")
                expect(p.get_by_text("Confirmed in ledger", exact=True)).to_be_enabled()
                p.get_by_text("View draft",exact=True).last.click()
                expect(p.locator(".gb-invoice")).to_contain_text("560.00")
            assert p.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),label
            if os.getenv("ENTRY_SHOTS"):
                p.screenshot(path=os.path.join(os.environ["ENTRY_SHOTS"],label+str(width)+".png"))
    p.goto(origin+'/p/'+config['slug'])
    expect(p.locator('.gc-title h1')).to_have_text('Ceramics Studio')
    for width in [360, 768, 1280]:
        p.set_viewport_size({"width":width,"height":890})
        box=p.locator('.gc-sheet').bounding_box()
        expected=0.8 if box['width']<550 else 4/3 if box['width']<890 else 16/9
        assert abs(box['width']/box['height']-expected)<0.02,box
    p.goto(origin+'/p/'+config['slug']+'/about')
    expect(p.locator('.gb-content-panel h2')).to_have_text('From the studio')
    p.locator('.gc-link').click()
    expect(p).to_have_url(origin+'/p/'+config['slug']+'/contact')
    expect(p.locator('.gb-content-panel')).to_have_count(0)
    p.wait_for_load_state('networkidle')
    assert not errors,errors
    p.close()
    browser.close()
    print("PASS orders, team, alerts, domain and invoice review on mobile and desktop")
