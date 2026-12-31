"""Small Hours smoke tests. See docs/hearth/PLAY.md for requirements."""
import argparse
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright


class Player:
    """One isolated cookie jar, tab, storage area and WebGL context."""

    def __init__(self, browser, options, name, fragment=""):
        self.name, self.out = name, options.out
        self.context = browser.new_context(viewport={"width": options.width, "height": options.height})
        self.page = self.context.new_page()
        self.page.set_default_timeout(180000)
        self.errors, self.sockets = [], []
        self.page.on("pageerror", lambda error: self.errors.append(str(error)))
        self.page.on("websocket", lambda sock: self.sockets.append(sock.url))
        self.page.on("console", lambda m: self.errors.append(m.text) if
                     m.type == "error" and "Failed to load resource" not in m.text else None)
        self.url = options.url + "?test&manual&seed=41&change=0" + fragment
        self.page.goto(self.url)
        self.ready()

    def ready(self):
        self.page.wait_for_function("window.thief?.ready", timeout=240000)
        self.page.wait_for_selector("#first", state="detached")
        self.check()

    def check(self):
        assert not self.errors, self.errors

    def get(self, expression):
        return self.page.evaluate("() => { const s = thief, m = s.hearth.model; return (" + expression + "); }")

    def rise(self):
        # Enter the real title with the keyboard. Spend graphics frames on the
        # hand-off of the sack, use play.js's clock-only path between those.
        self.page.keyboard.press("Enter")
        self.page.evaluate("""() => {
            const s = thief;
            for (let i = 0; i < 30; i++) {
              if ([14, 17, 24, 27].includes(i)) s.step(.1);
              else { s.title.update(.1); s.live(.1); }
            }
        }""")
        assert self.get("s.title.mode === 'play' && s.game.body.hasSack")
        self.check()

    def draw(self, label, frames=2):
        self.page.evaluate("(n) => {thief.picture.forget(); for (let i = 0; i < n; i++) thief.step(.02)}", frames)
        self.check()
        if self.out:
            self.out.mkdir(exist_ok=True, parents=True)
            self.page.screenshot(path=self.out / f"{self.name}-{label}.jpg", type="jpeg", quality=93)

    def walk(self, frames, key=None, yaw=None, pitch=None):
        # Supply exact mouse angles for deterministic replay. Keep the movement,
        # taps, holds, impacts and outcomes on the ordinary keyboard path.
        if yaw is not None:
            self.page.evaluate("([yaw,pitch]) => Object.assign(thief.input,{yaw,pitch:pitch??0})", [yaw, pitch])
        if key:
            self.page.keyboard.down(key)
        self.page.evaluate("(n)=>{for(let i=0;i<n;i++) thief.live(1/60)}", frames)
        if key:
            self.page.keyboard.up(key)
        self.check()

    def close(self):
        self.check()
        self.context.close()


def solo(browser, options):
    p = Player(browser, options, "solo")
    p.context.set_offline(True)
    p.rise()
    p.draw("desk")
    assert p.get("m.mode === 'home' && m.focus === 'house' && s.camera.layers.isEnabled(7)")
    p.walk(1, "e")
    p.walk(125, "w", 0)
    p.walk(228, "d")
    p.walk(208, "w")
    p.walk(20, yaw=0, pitch=-.78)
    p.draw("wax")
    assert p.get("m.mode === 'house' && !s.camera.layers.isEnabled(7)")
    p.walk(1, "e")
    p.walk(1)
    assert p.get("m.cargo.length === 1 && m.cargo[0].itemId === 'wax' && !m.profile.stock.lining.some(Boolean)")
    p.walk(203, "s", 0)
    p.walk(230, "a")
    p.walk(104, "s")
    p.walk(27, yaw=.55, pitch=-.43)
    if options.out:
        p.draw("wick")
    p.walk(64, "e")
    p.walk(173)
    p.draw("back")
    assert p.get("m.mode === 'home' && m.profile.stock.lining[0].itemId === 'wax' && m.profile.coins === 0")
    assert p.get("m.profile.wins.house === 1 && s.night.record.nights === 1")
    assert p.get("JSON.parse(localStorage.getItem('thief-hearth')).voyages[0].result === 'home'")
    p.page.keyboard.press("i")
    p.page.locator("[data-from=lining][data-slot='0']").click(modifiers=["Shift"])
    assert p.get("m.profile.stock.drawer[0].itemId === 'wax' && m.menu && s.title.mode === 'play'")
    p.page.locator("[data-action=pin]").click()
    p.page.keyboard.press("Escape")
    assert p.get("!m.menu && s.title.mode === 'play' && m.profile.stock.drawer[0].kept")
    p.walk(124, "w", -1.466, .01)
    p.walk(20)
    assert p.get("m.focus === 'hatch'")
    if options.out:
        p.draw("buyer")
    p.walk(1, "e")
    assert p.page.locator("[data-action=sell]").is_disabled()
    p.page.locator("[data-action=pin]").click()
    p.page.locator("[data-action=sell]").click()
    assert p.get("m.profile.sales === 1 && m.profile.coins === 1 && !m.profile.stock.drawer.some(Boolean)")
    assert p.get("JSON.parse(localStorage.getItem('thief-hearth')).receipts[0].itemId === 'wax'")
    p.page.locator("[data-action=panel][data-id=book]").click()
    assert p.page.get_by_text("No. 001").count() == 1
    p.page.keyboard.press("Escape")
    assert not p.sockets
    p.close()
    print("PASS · title, no network, desk, keyboard pickup, wick, quick transfer, pin, sale and receipt")


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--url", default="http://127.0.0.1:4343/")
    cli.add_argument("--browser", help="Path to Chromium if installed separately from Playwright")
    cli.add_argument("--width", default=704, type=int)
    cli.add_argument("--height", default=396, type=int)
    cli.add_argument("--out", type=Path, help="Optional directory for a few in-game views, outside the repo")
    options = cli.parse_args()
    assert urlsplit(options.url).hostname in ("127.0.0.1", "localhost", "::1"), "Use a local test relay"
    with sync_playwright() as tools:
        browser = tools.chromium.launch(executable_path=options.browser, headless=True, args=[
            "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
            "--disable-dev-shm-usage", "--disable-background-timer-throttling", "--disable-renderer-backgrounding",
        ])
        try:
            solo(browser, options)
        finally:
            browser.close()


if __name__ == "__main__":
    main()
