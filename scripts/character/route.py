"""The ordinary offline House route, using keys, pointer lock and mouse.

Start on the rug. Climb the log, sack, bench and chest, take two crusts
and the loaf, then look, remove, throw, put down and recover. Allow slow
software renderers by advancing the page's test clock between keyframes.
The path is based on Hearth's kitchen trip in test/hearth/supper.cjs.
"""
import argparse
import json
import math
from pathlib import Path
from house import House, page_for


def angle(a):
    return math.atan2(math.sin(a), math.cos(a))


class Trip(House):
    def __init__(self, page, output):
        super().__init__(page, output)
        self.log = []
        self.key = page.keyboard
        self.hdr = False

    def status(self):
        return self.read("""() => {
          const {game:g, input:i, stash:s} = thief, p = g.player;
          return {x:p.x,y:p.y,z:p.z, ground:p.grounded, climbing:!!p.climbing, speed:p.speed,
            yaw:i.yaw, pitch:i.pitch, gain:i.speed, near:g.near?.name, mode:g.mode,
            act:p.act?.kind, at:p.act?.t, seconds:p.act?.time, taking:p.act?.item?.name,
            bag:p.bag.map(o=>o.name), fill:p.purse.filled, over:s.over, crumbs:g.body.crumbs,
            hasSack:g.body.hasSack, open:g.keep.open, clock:g.night.clock};
        }""")

    def aim(self, yaw, pitch):
        for _ in range(3):
            p = self.status()
            x = round(-angle(yaw - p["yaw"]) / p["gain"])
            y = round((p["pitch"] - pitch) / p["gain"])
            if not x and not y:
                break
            self.xy[0] += x
            self.xy[1] += y
            self.page.mouse.move(*self.xy, steps=math.ceil(max(abs(x), abs(y)) / 200))
        p = self.status()
        assert abs(angle(p["yaw"] - yaw)) < .006 and abs(p["pitch"] - pitch) < .006, p

    def go(self, x, z, run=False):
        active = dash = False
        previous = math.inf
        stalled = 0
        for _ in range(150):
            p = self.status()
            assert p["mode"] == "play", p
            distance = math.hypot(p["x"]-x, p["z"]-z)
            if distance < .024 and p["ground"] and not p["climbing"]:
                if active:
                    self.key.up("w")
                if dash:
                    self.key.up("ShiftLeft")
                active = dash = False
                if p["speed"] < .03:
                    self.live(8/60)
                    return
                self.live(14/60)
                continue
            yaw = math.atan2(p["x"]-x, p["z"]-z)
            if abs(angle(p["yaw"] - yaw)) > .008 or abs(p["pitch"] + .13) > .008:
                self.aim(yaw, -.13)
            fast = run and distance > .22
            if fast != dash:
                (self.key.down if fast else self.key.up)("ShiftLeft")
                dash = fast
            if not active:
                self.key.down("w")
                active = True
            if abs(distance - previous) < .0001 and not p["climbing"]:
                stalled += 1
            else:
                stalled = 0
            assert stalled < 10, (x, z, p)
            previous = distance
            n = math.floor(60 * (distance - (.18 if dash else .015)) / (.62 if dash else .21))
            self.live(min(22, max(2, n))/60)
        raise RuntimeError((x, z, self.status()))

    def draw(self, label=None, dt=1/20):
        record = self.frame(label, dt=dt)
        if self.hdr and label in ["stow", "packed", "lift-out", "put-down"]:
            # A single NaN in the linear frame can cover a large area once
            # the temporal resolve, glow and downsampled exposure see it.
            # Readback is diagnostic only. Never include this in timings.
            raw = self.read("""() => {
              const {renderer:r, picture:p} = thief;
              function bad(t) {
                const b = new Uint16Array(t.width * t.height * 4);
                r.readRenderTargetPixels(t, 0, 0, t.width, t.height, b);
                let invalid=0, signal=0;
                for(let i=0; i<b.length; i+=4) for(let j=i;j<i+3;j++) {
                  if((b[j] & 0x7c00) === 0x7c00) invalid++;
                  if(b[j]) signal++;
                }
                if (!signal) throw Error("empty HDR readback");
                return invalid;
              }
              return [bad(p.target), bad(p.uniforms.frame.value.renderTarget)];
            }""")
            record["invalid"] = raw
            print(label, "non-finite channels in scene and resolve", raw)
            assert raw == [0,0], (label, raw)
        self.log.append(dict(label=label, **record))
        return record

    def take(self, name, bulky=False):
        x, y, z = self.read("""name => {
          const it = thief.game.items.find(i=>i.name===name);
          return [it.x,it.y,it.z];
        }""", name)
        p = self.status()
        dist = math.hypot(p["x"]-x, p["z"]-z)
        self.aim(math.atan2(p["x"]-x, p["z"]-z),
                 max(-1.42, min(1.42, math.atan2(y - p["y"] - .172, dist))))
        self.live(.2)
        if bulky:
            self.draw()
        self.key.press("e")
        self.live(2/60)
        p = self.status()
        print("take", name, p.get("act"), flush=True)
        assert p.get("act") == "loot" and p.get("taking") == name, p
        if bulky:
            # Capture when the arms support the original loaf and at the
            # transfer to the sack. No positioning of camera or prop.
            self.draw()
            for t in [.23, .44, .6, .735, .873]:
                self.live(max(0, (t - self.status().get("at", 1)) * p["seconds"] - .05))
                self.draw({.44: "loaf", .735: "stow"}.get(t))
        self.live(max(.1, p["seconds"] * (1 - self.status().get("at", 1)) + .31))
        assert name in self.status()["bag"], self.status()

    def table(self):
        self.rise()
        for x, z in [(.708, 2.3), (1.34, 2.3), (1.34, 1.56), (.963, 1.49),
                     (.113, 1.49), (.095, .802), (-1.395, .793), (-1.39, .457)]:
            self.go(x, z)
        print("On the tabletop", self.status(), flush=True)
        self.take("crust")
        self.go(-1.39, .01)
        self.take("loaf", True)
        self.go(-.928, .326)
        self.take("crust2")
        self.go(-1.19, .293)
        self.aim(0, -.24)
        self.live(.33)
        self.draw()
        self.draw()
        self.draw()
        assert self.status()["fill"] > .8
        self.key.press("Tab")
        for step in range(1, 17):
            self.draw({6: "lifting", 16: "packed"}.get(step))
        p = self.status()
        assert p["open"] > .99 and len(p["bag"]) == 3 and p["over"] in p["bag"], p
        print("Packed", p, flush=True)

    def empty(self):
        p = self.status()
        name = p["over"]
        self.page.mouse.down()
        self.page.mouse.up()
        self.live(1/60)
        a = self.status()
        assert a.get("act") == "out" and a["taking"] == name, a
        for step in range(1, math.ceil((a["seconds"] + .2) * 20) + 1):
            self.draw({round(a["seconds"] * 4): "take-hold", round(a["seconds"] * 9): "lift-out",
                       round(a["seconds"] * 15): "release"}.get(step))
        p = self.status()
        assert name not in p["bag"] and len(p["bag"]) == 2, p
        self.key.press("Tab")
        for _ in range(11):
            self.draw()
        p = self.status()
        assert p["open"] == 0 and abs(angle(p["yaw"])) < .006 and abs(p["pitch"] + .24) < .006, p
        self.aim(.34, -.22)
        self.page.mouse.down()
        self.page.mouse.up()
        self.live(2/60)
        throw = self.status()
        assert throw.get("act") == "throw", throw
        print("Throw", throw["taking"], flush=True)
        self.draw()
        self.live(.32)
        self.draw("throw")
        self.live(1)
        p = self.status()
        assert len(p["bag"]) < len(throw["bag"]) or p["crumbs"] < throw["crumbs"], p
        if p.get("near"):
            self.go(-1.08, .547)
            self.aim(1.21, -.52)
            self.live(.25)
        self.key.down("e")
        self.live(.52)
        self.key.up("e")
        self.live(.35)
        p = self.status()
        assert not p["hasSack"], p
        sack = self.read("""() => {
          const {x,y,z}=thief.game.body.sack;
          return [x,y,z];
        }""")
        self.aim(math.atan2(p["x"]-sack[0], p["z"]-sack[2]), -1.26)
        self.draw()
        self.draw("put-down")
        self.key.press("e")
        self.live(.7)
        self.draw()
        p = self.status()
        assert p["hasSack"], p
        print("Recovered", p, flush=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("output", type=Path)
    parser.add_argument("--page", type=Path, default=Path("Small-Hours.html"))
    parser.add_argument("--width", type=int, default=1024)
    parser.add_argument("--height", type=int, default=576)
    parser.add_argument("--seed", type=int, default=137)
    parser.add_argument("--packed-only", action="store_true")
    parser.add_argument("--hdr", action="store_true", help="look for invalid linear pixels at key events")
    args = parser.parse_args()
    with page_for(args.page.resolve(strict=True), args.width, args.height, args.seed) as page:
        actor = Trip(page, args.output)
        actor.hdr = args.hdr
        try:
            actor.table()
            if not args.packed_only:
                actor.empty()
        finally:
            (args.output / "trip.json").write_text(json.dumps(actor.log, indent=2) + "\n")


if __name__ == '__main__':
    main()
