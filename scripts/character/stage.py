"""Capture selected views of one deformed actor in the optional stage."""
from argparse import ArgumentParser
import base64
from pathlib import Path
from house import page_for

parser = ArgumentParser(description=__doc__)
parser.add_argument("page", type=Path)
parser.add_argument("directory", type=Path)
parser.add_argument("--views", nargs="+", default=["front", "side", "rear", "face"])
parser.add_argument("--width", type=int, default=600)
parser.add_argument("--height", type=int, default=760)
parser.add_argument("--seed", type=int, default=137)
parser.add_argument("--open", action="store_true")
parser.add_argument("--advance", type=int, default=0, help="Additional 60 Hz ticks before the first view.")
parser.add_argument("--take", nargs="+", type=float, help="Sample a lift, e.g. .21 .38 .52. Needs a load.")
parser.add_argument("--load", default="empty", choices=["empty", "table", "snug", "light", "full", "market", "long", "fine", "coin", "needle", "watch", "wheel", "fish"])
args = parser.parse_args()
args.directory.mkdir(exist_ok=True, parents=True)
with page_for(args.page, args.width, args.height, args.seed, {"load": args.load}) as page:
    if args.advance:
        page.evaluate("ticks => thief.advance(ticks)", args.advance)
    if args.open or args.take:
        page.evaluate("thief.advance(49, {look:true})")
    for phase in (args.take or [None]):
        stem = ""
        if phase is not None:
            print(page.evaluate("u => thief.take(u)", phase))
            stem = f"{round(100*phase):02d}-"
        for view in args.views:
            url, stats = page.evaluate("""name => {
              const stats = thief.draw(name);
              return [thief.renderer.domElement.toDataURL(),stats];
            }""", view)
            (args.directory / f"{stem}{view}.png").write_bytes(base64.b64decode(url.split(",")[1]))
            print(view, stats)
