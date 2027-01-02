"""Paired UI test. Synthetic data only, network restricted to the fixture."""
import json
import os
import re
import shutil
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

data = json.load(sys.stdin)
base = data["origin"]
assert re.fullmatch(r"http://127\.0\.0\.1:\d+", base)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("google-chrome") or shutil.which("chromium"))
    page = browser.new_page(viewport={"width": 360, "height": 840}, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(base + "/") else r.abort())
    page.add_init_script("localStorage.setItem('rankai_token'," + json.dumps(data["session"]) + ")")
    page.on("dialog", lambda dialog: dialog.accept())
    page.set_default_timeout(5800)
    page.goto(base + "/dashboard?business=" + data["business"])
    desk = page.locator(".gs-search")
    def view(name):
        for width in [320, 390, 1280]:
            page.set_viewport_size({"width": width, "height": 920})
            page.evaluate("async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))}")
            bounds = desk.evaluate("e=>[e.clientWidth,e.scrollWidth,document.documentElement.scrollWidth]")
            assert bounds[0] >= bounds[1]-1 and bounds[2] <= width+1, (name,width,bounds)
            if os.getenv("ENTRY_SHOTS") and width > 320:
                page.evaluate("""()=>document.querySelectorAll("body *").forEach(e=>{if(["fixed","sticky"].includes(getComputedStyle(e).position)&&!e.contains(document.querySelector(".gs-search")))e.dataset.fixtureOverlay=""})""")
                desk.screenshot(style="body *:is([data-fixture-overlay]){visibility:hidden!important}",path=str(Path(os.environ["ENTRY_SHOTS"]) / (name + str(width) + ".png")))
    def click(label):
        desk.get_by_role("button", name=label, exact=True).first.click()
    try:
        desk.locator(".gs-banner").click()
        expect(desk.locator(".gs-values")).to_be_visible()
        view("Growth")
        desk.get_by_label("Inspect day").press("Home")
        click("Impressions")
        expect(desk.get_by_label("Inspect day")).to_have_value("0")
        desk.locator(".gs-table summary").click()
        expect(desk.locator("tbody tr")).to_have_count(56)
        click("Competitors")
        expect(desk.locator(".gs-mention-row")).to_have_count(2)
        expect(desk).to_contain_text("Mint Paper")
        expect(desk.locator('.gs-track > div').first).to_be_visible()
        assert desk.locator('.gs-track > div').first.bounding_box()['width'] > 20
        view("Rivals")
        click("Results")
        expect(desk.locator(".gs-receipt")).to_contain_text("clicks")
        view("Recheck")
        click("Import")
        desk.locator("select").select_option("28")
        rows = ["Date,Clicks,Impressions,CTR,Position"]
        for r in data["dates"]:
            rows.append("{date},{clicks},{impressions},0%,{position:.2f}".format(**r))
        queries = ["Top queries,Clicks,Impressions,CTR,Position",
                   '"paper shops, jaipur",3,200,1.5%,3','handmade diaries,2,90,2%,3.4',
                   'drop this,1,30,3%,1','test@example.org,1,31,3%,2']
        for i, lines in enumerate([rows,queries]):
            desk.locator('input[type="file"]').nth(i).set_input_files({"name":"sample.csv","mimeType":"text/csv","buffer":"\n".join(lines).encode()})
        click("Review files")
        expect(desk.locator(".gs-remove")).to_have_count(3)
        desk.locator(".gs-remove").last.get_by_role("button").click()
        view("Consent")
        click("Use reviewed data")
        expect(desk.locator(".gs-values")).to_be_visible()
        expect(desk.locator(".gs-term")).to_have_count(2)
        desk.get_by_role("searchbox").fill("diaries")
        click("Use topic")
        click("Edit in proposal")
        expect(page.locator(".gd-proposal input")).to_have_value("handmade diaries")
        with page.expect_download() as result:
            click("Print-ready summary")
        summary = Path(result.value.path()).read_text()
        assert "handmade diaries" not in summary and "Mint Paper" in summary and "OWNER CSV" in summary
        with page.expect_download() as result:
            click("Export history with queries")
        exported = json.loads(Path(result.value.path()).read_text())
        assert len(exported["rows"]) == 2
        assert "drop this" not in str(exported)
        desk.get_by_label("Saved search report").select_option(index=1)
        expect(desk).to_contain_text("Jaipur invitations")
        page.reload()
        desk.locator(".gs-banner").click()
        expect(desk).to_contain_text("handmade diaries")
        assert not errors, errors
        print("PASS 320/390/1280 dashboard, report timeline, query removal, manual proposal, export, history switch and reload")
    except Exception:
        print(errors, page.locator("body").inner_text()[:800])
        raise
    finally:
        browser.close()
