"""Check the published frontend against a deterministic address response."""
import os
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as runtime:
    browser = runtime.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    page.add_init_script("localStorage.setItem('quietmap.help.seen','1')")
    page.route("https://**/*", lambda route: route.abort())
    address = {"geometry": {"coordinates": [39.006, 45.052]},
               "properties": {"street": "Тестовая улица", "city": "Краснодар"}}
    page.route("https://photon.komoot.io/**", lambda route: route.fulfill(json={"features": [address]}))
    page.goto(os.getenv("QUIETMAP_TEST_URL", "http://localhost:8394"))
    expect(page.locator(".leaflet-overview-pane img")).to_be_visible()
    page.wait_for_function("document.querySelector('.leaflet-overview-pane img')?.naturalWidth > 0")
    page.locator("#open-route").click()
    page.locator("#route-change-address").click()
    page.locator("#route-address").fill("Тестовая улица")
    page.locator("#address-form button").click()
    page.locator(".address-option").click()
    expect(page.locator("#route-destination-name")).to_contain_text("Тестовая улица")
    page.locator("#clear-route").click()
    page.locator("#add-pin").click()
    page.locator("#map").click()
    name = 'Метка «Парк» <юг> & "вход"'
    page.locator("#pin-form input[name=name]").fill(name)
    page.locator("#pin-form [type=submit]").click()
    expect(page.locator("#details h2")).to_have_text(name)
    page.reload()
    expect(page.locator("#places h3", has_text=name)).to_have_count(1)
    browser.close()
