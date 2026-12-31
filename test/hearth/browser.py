"""Small Hours smoke tests. See docs/hearth/PLAY.md for requirements."""
import argparse
import os
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright


class Player:
    """One isolated cookie jar, tab, storage area and WebGL context."""

    def __init__(self, browser, options, name, fragment=""):
        self.name, self.out = name, options.out
        self.requested = os.environ.get("HEARTH_FRAMES", "").split(",")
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
        if self.save_frame(label):
            self.out.mkdir(exist_ok=True, parents=True)
            self.page.screenshot(path=self.out / f"{self.name}-{label}.jpg", type="jpeg", quality=93)

    def save_frame(self, label):
        return self.out and (not self.requested[0] or label in self.requested)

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


def cord(browser, options):
    """Wind the spool with two real finds. The light follows our own return."""
    p = Player(browser, options, "cord")
    p.context.set_offline(True)
    p.rise()
    p.walk(1, "e")
    for n, key in [(125, "w"), (228, "d"), (208, "w"), (20, None), (1, "e"),
                   (124, "w"), (20, None), (1, "e")]:
        p.walk(n, key, 0, -.34)
    assert p.get("m.cargo.map(o => o.itemId)") == ["wax", "red_thread"]
    for n, key in [(332, "s"), (231, "a"), (106, "s")]:
        p.walk(n, key, 0)
    p.walk(27, yaw=.55, pitch=-.34)
    p.walk(64, "e")
    p.walk(176)
    p.walk(21, yaw=-.805, pitch=-.101)
    assert p.get("m.focus === 'winder' && m.profile.wins.house === 1")
    if p.save_frame("spool"):
        p.draw("spool")
    p.walk(1, "e")
    assert p.page.locator("[data-action=wind][data-id=coins]").count() == 0
    p.page.locator("[data-action=wind][data-id=parts]").click(timeout=5000)
    assert p.get("m.profile.cord === true && !m.profile.stock.lining.some(Boolean) && !m.profile.sales")
    p.page.locator("[data-action=close]").first.click()
    p.walk(35, yaw=0)
    assert p.get("m.focus === 'house' && !m.menu")
    if not p.get("document.pointerLockElement === s.renderer.domElement"):
        p.page.mouse.click(options.width // 2, options.height // 2)
    p.page.wait_for_function("document.pointerLockElement === thief.renderer.domElement", timeout=5000)
    p.walk(1, "e")
    p.walk(1, "f")
    assert p.get("m.cord === 'wound' && m.profile.cord === true")
    for n, key in [(125, "w"), (228, "d"), (172, "w")]:
        p.walk(n, key, 0)
    p.walk(21, yaw=2.945, pitch=-.43)
    p.walk(1, "f")
    p.walk(132)
    p.draw("way")
    assert p.get("m.cord === 'lit' && s.scene.getObjectByName('The way back').visible")
    assert p.get("typeof m.profile.cord === 'string'")
    revision = p.get("m.profile.revision")
    p.walk(1, "f")
    assert p.get("m.cord === 'dark' && !s.scene.getObjectByName('The way back').visible")
    p.walk(1, "f")
    assert p.get("m.cord === 'lit' && s.scene.getObjectByName('The way back').visible")
    assert revision == p.get("m.profile.revision")
    for n, key in [(167, "s"), (230, "a"), (104, "s")]:
        p.walk(n, key, 0)
    p.walk(27, yaw=.55, pitch=-.34)
    p.walk(64, "e")
    p.walk(176)
    assert p.get("m.mode === 'home' && m.profile.wins.house === 2 && !m.profile.cord")
    assert p.get("!s.scene.getObjectByName('The way back') && !JSON.parse(localStorage['thief-hearth']).cord")
    assert not p.sockets
    p.close()
    print("PASS · two nights, spare parts at the desk, F lights the route, single use and safe return")


def fittings(browser, options):
    """Carry four items back along the floor, then pay with parts or cash."""
    p = Player(browser, options, "fittings")
    p.context.set_offline(True)
    p.rise()
    p.walk(1, "e")
    # A deterministic walk in the existing Blood house. The copper and the
    # bent tooth both make enough noise for a giant to hear the pickup.
    route = [
        (125, "w", 0), (228, "d", 0), (208, "w", 0), (20, None, 0), (1, "e", 0),
        (124, "w", 0), (20, None, 0), (1, "e", 0),
        (104, "a", 0), (58, "s", 0), (18, None, 2), (1, "e", 2),
        (69, "w", 0), (99, "a", 0), (19, None, 1.5), (1, "e", 1.5),
    ]
    for n, key, yaw in route:
        p.walk(n, key, yaw, -.34)
    assert p.get("m.cargo.map(o => o.itemId)") == ["wax", "red_thread", "copper_wire", "brass_key"]
    assert not p.get("m.profile.stock.lining.some(Boolean)")
    p.page.wait_for_function("document.pointerLockElement === thief.renderer.domElement", timeout=5000)
    p.page.mouse.move(0, 0)
    p.page.keyboard.press("Tab")
    p.walk(60)
    p.draw("carried", 3)
    assert p.get("s.scene.getObjectByName('My lining')?.visible")
    assert p.get("m.cargo.every(f => s.scene.getObjectByName('My lining').getObjectByName(f.itemId))")
    # Point through the trailing half of the two-stitch brass key. This
    # travels through the native hand deltas, without setting a pick in JS.
    p.page.mouse.move(134, -250, steps=2)
    p.draw("hand")
    assert p.get("s.stash.pick < 0 && m.patch?.itemId === 'brass_key' && m.patch.at === 3"), p.get(
        "[s.stash.pick, m.patch, s.input.handX, s.input.handY, s.stash.open, s.input.look]")
    p.page.mouse.down()
    p.page.mouse.up()
    assert p.page.locator("[data-from=lining][data-slot='3'][aria-pressed=true]").count() == 1
    p.page.keyboard.press("Escape")
    p.walk(36)
    assert p.get("!m.menu && !s.input.look && !s.game.player.purse.looking && m.cargo.length === 4")
    for n, key in [(206, "d"), (344, "s"), (231, "a"), (106, "s")]:
        p.walk(n, key, 0)
    p.walk(27, yaw=.55, pitch=-.34)
    p.walk(64, "e")
    p.walk(176)
    assert p.get("m.mode === 'home' && m.profile.stock.lining.filter(Boolean).length === 4")
    assert p.get("m.profile.sales === 0 && m.profile.coins === 0")
    p.walk(120, yaw=-.3, pitch=-.1)
    p.page.keyboard.press("i")

    def button(action):
        return p.page.locator("[data-action=" + action + "]")

    def slot(index):
        return p.page.locator("[data-from=lining][data-slot='" + str(index) + "']")

    for at in [2, 3]:
        slot(at).click(modifiers=["Shift"])
    slot(0).click()
    if p.save_frame("stock"):
        p.draw("stock")
    p.page.keyboard.press("r")
    slot(6).click()
    assert p.get("m.profile.stock.lining[6].itemId === 'brass_key' && m.profile.stock.lining[6].turned")
    p.page.keyboard.press("Escape")
    p.walk(124, "w", -1.466, .01)
    p.walk(20)
    assert p.get("m.focus === 'hatch'")
    p.draw("kept")
    echo = "s.hearth.object.getObjectByName('the wrong side').visible"
    assert not p.get(echo)
    p.walk(1, "e")
    slot(6).click()
    button("sell").click()
    assert p.get("m.profile.sales === 1 && m.profile.coins === 5")
    assert p.get("m.profile.soldIds") == ["brass_key"]
    p.page.locator("[data-action=panel][data-id=gear]").click()
    assert button("buy").is_enabled() and button("make").is_enabled()
    if p.save_frame("price"):
        p.draw("price")
    button("make").click()
    assert p.get("m.profile.equippedIds") == ["felt_wraps"]
    assert p.get("m.profile.coins === 4 && !m.profile.stock.drawer.some(Boolean)")
    assert p.get("m.profile.stock.lining[4].itemId === 'copper_wire'")
    button("equip").click()
    assert p.get("m.profile.equippedIds.length === 0 && m.profile.gear.length === 1")
    button("equip").click()
    p.page.keyboard.press("Escape")
    p.draw("sold")
    assert p.get(echo)
    assert p.get("JSON.parse(localStorage['thief-hearth']).equippedIds") == ["felt_wraps"]
    # Select the actual copper on its high shelf. Its owner can manage
    # that piece immediately and put it in the wooden drawer.
    p.walk(14, yaw=p.get("Math.atan2(m.eye.x-1.548, m.eye.z-4.306)"),
           pitch=p.get("Math.atan2(.204,Math.hypot(m.eye.x-1.548,m.eye.z-4.306))"))
    assert p.get("m.aim?.itemId === 'copper_wire' && m.aim.at === 4")
    p.walk(1, "e")
    assert slot(4).get_attribute("aria-pressed") == "true"
    button("pin").click()
    slot(4).click(modifiers=["Shift"])
    p.page.keyboard.press("Escape")
    p.walk(12, yaw=-2.398, pitch=-.22)
    assert p.get("m.focus === 'drawer'")
    p.draw("cabinet", 3)
    assert p.get("s.hearth.object.getObjectByName('Sliding drawer').position.z > 0")
    assert p.get("s.hearth.object.getObjectByName('felt_wraps').visible")
    assert p.get("s.hearth.object.getObjectByName('Under the lid').children.some(b => b.name === 'copper_wire' && b.count)")
    assert p.get("s.hearth.object.getObjectByName('Across the mat').count > 0")
    p.walk(282, "w", 1.365, -.1)
    p.walk(22, yaw=.258, pitch=.17)
    assert p.get("m.focus === 'ferry'")
    p.walk(1, "e")
    p.walk(179)
    assert p.get("m.ferry.a === 2 && m.ferry.elapsed > 2.9")
    p.draw("ferry")
    assert p.get("m.profile.stock.drawer.some(s => s?.kept && s.itemId === 'copper_wire') && m.profile.coins === 4")
    p.walk(300, "w", -2.165)
    p.walk(22, yaw=-2.265, pitch=.17)
    assert p.get("m.focus === 'plan'")
    p.draw("pins")
    p.walk(1, "e")
    assert p.page.locator(".knots button").count() == 5
    p.page.locator(".knots button").last.click()
    assert p.page.locator(".knots [aria-current]").inner_text().startswith("Bent brass key")
    p.page.locator(".sheet").focus()
    p.page.keyboard.press("Enter")
    assert p.page.locator(".loupe").is_visible()
    if p.save_frame("thread"):
        p.page.screenshot(path=options.out / "fittings-thread.jpg", type="jpeg", quality=95)
    p.page.locator(".follow").click()
    p.page.locator(".unwind input").focus()
    p.page.keyboard.press("End")
    assert p.page.locator(".follow").inner_text() == "Retrace"
    p.page.keyboard.press("Escape")
    if p.save_frame("tea"):
        p.walk(22, yaw=p.get("Math.atan2(m.eye.x-1.204, m.eye.z-4.588)"), pitch=.075)
        p.draw("tea")
    assert not p.get("s.hearth.object.getObjectByName('Company').visible")
    assert not p.sockets
    p.close()
    print("PASS · four finds, pointer on the physical flap, key sale, echo, parts, worn fitting, drawer, ferry and retracing the House plan")


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--url", default="http://127.0.0.1:4343/")
    cli.add_argument("--browser", help="Path to Chromium if installed separately from Playwright")
    cli.add_argument("--width", default=704, type=int)
    cli.add_argument("--height", default=396, type=int)
    cli.add_argument("--fittings", action="store_true", help="Longer offline run with a four-item haul and a fitting")
    cli.add_argument("--cord", action="store_true", help="Wind and use a return thread over two nights")
    cli.add_argument("--out", type=Path, help="Optional directory for a few in-game views, outside the repo")
    options = cli.parse_args()
    assert urlsplit(options.url).hostname in ("127.0.0.1", "localhost", "::1"), "Use a local test relay"
    with sync_playwright() as tools:
        browser = tools.chromium.launch(executable_path=options.browser, headless=True, args=[
            "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
            "--disable-dev-shm-usage", "--disable-background-timer-throttling", "--disable-renderer-backgrounding",
        ])
        try:
            (fittings if options.fittings else cord if options.cord else solo)(browser, options)
        finally:
            browser.close()


if __name__ == "__main__":
    main()
