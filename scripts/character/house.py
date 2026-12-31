"""Inspect a built Small-Hours.html through normal title and game controls.

Needs Python Playwright and a Chromium with WebGL2. Serve just the HTML over
an ephemeral loopback port. All networking stops after the single page loads.
Use the page's manual clock so slow renderers keep the same simulation time.
"""
import argparse
import base64
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import shutil
import threading
import time
from urllib.parse import urlencode

from playwright.sync_api import sync_playwright


@contextmanager
def page_for(path, width, height, seed, query=None):
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            if self.path.split("?")[0] != "/Small-Hours.html":
                self.send_response(204)
                self.end_headers()
                return
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(path.stat().st_size))
            self.end_headers()
            with path.open("rb") as source:
                shutil.copyfileobj(source, self.wfile)

        def log_message(self, *args):
            pass

    with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server, sync_playwright() as runtime:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        browser = runtime.chromium.launch(
            executable_path=os.getenv("CHROMIUM", shutil.which("chromium")),
            args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-dev-shm-usage"],
        )
        page = browser.new_page(viewport=dict(width=width, height=height))
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        def report(message):
            url = message.location["url"]
            if message.type == "error" and not url.endswith("/favicon.ico"):
                errors.append(f"{url[:100]} {message.text[:800]}")
        page.on("console", report)
        page.set_default_timeout(180000)
        try:
            tick = time.monotonic()
            params = urlencode(dict(seed=seed, change=0, **(query or {})))
            page.goto(f"http://127.0.0.1:{server.server_port}/Small-Hours.html?test&manual&{params}")
            page.wait_for_function("window.thief?.ready")
            page.context.set_offline(True)
            print(f"Chromium {browser.version}, {path.stat().st_size} bytes, ready in {time.monotonic()-tick:.2f} s")
            print(page.evaluate("""() => {
                const gl = thief.renderer.getContext(), ext = gl.getExtension("WEBGL_debug_renderer_info");
                return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
            }"""))
            yield page
        finally:
            server.shutdown()
            browser.close()
            if errors:
                raise RuntimeError(errors[:3])


class House:
    def __init__(self, page, output):
        self.page = page
        self.read = page.evaluate
        self.output = output
        self.output.mkdir(parents=True, exist_ok=True)
        self.xy = [0, 0]

    def rise(self):
        assert self.read("thief.title.mode") == "lie"
        self.page.keyboard.press("Enter")
        self.page.wait_for_function("document.pointerLockElement === thief.renderer.domElement", timeout=12000)
        self.page.mouse.move(*self.xy)
        self.live(1.6)
        self.frame()
        self.live(1.1)
        assert self.read("thief.title.mode === 'play' && thief.game.body.hasSack")

    def live(self, seconds):
        self.read("""n => {
          for(let i=0; i<n; i++) {
            if (thief.title.mode !== "play") thief.title.update(1/60);
            thief.live(1/60);
          }
        }""", round(seconds * 60))

    def frame(self, label=None, dt=1/60):
        result = self.read("""([dt,save]) => {
          const {renderer:r, input, camera, game, hands, stash} = thief;
          thief.step(dt);
          const {calls,triangles}=r.info.render;
          const info = {
            calls, triangles, ...r.info.memory, title:thief.title.mode, mode:game.mode,
            xyz:camera.position.toArray(), view:camera.quaternion.toArray(), yaw:input.yaw, pitch:input.pitch,
            open:game.keep.open, stash:stash.open, nest:stash.nest.visible,
            carried:hands.object.getObjectByName("sack").parent.visible,
            hasSack:game.body.hasSack, near:game.near?.name,
            action:game.player.act?.kind, items:game.player.bag.map(o=>o.name), over:stash.over
          };
          return {info, image:save && r.domElement.toDataURL("image/png").split(",")[1]};
        }""", [dt, bool(label)])
        if label:
            (self.output / (label + ".png")).write_bytes(base64.b64decode(result["image"]))
            print(label, result["info"])
        return result["info"]

    def inspect(self):
        self.rise()
        self.live(0.42)
        self.frame(dt=0.05)
        trace = [self.frame("before-tab")]
        self.page.keyboard.press("Tab")
        for i in range(1, 17):
            trace.append(self.frame({6: "part-open", 16: "open"}.get(i), 1/20))
        assert trace[-1]["open"] > .99
        self.page.keyboard.press("Tab")
        for i in range(1, 14):
            trace.append(self.frame("closed" if i == 13 else None, 1/20))
        assert trace[-1]["open"] < .01
        (self.output / "inspect.json").write_text(json.dumps(trace, indent=2) + "\n")


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("output", type=Path)
    p.add_argument("--page", type=Path, default=Path("Small-Hours.html"))
    p.add_argument("--width", type=int, default=1024)
    p.add_argument("--height", type=int, default=576)
    p.add_argument("--seed", type=int, default=137)
    args = p.parse_args()
    with page_for(args.page.resolve(strict=True), args.width, args.height, args.seed) as page:
        House(page, args.output).inspect()


if __name__ == "__main__":
    main()
