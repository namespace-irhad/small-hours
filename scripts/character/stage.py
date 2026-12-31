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
parser.add_argument("--load", default="empty", choices=["empty", "table", "snug", "light", "full", "market", "long", "fine"])
args = parser.parse_args()
args.directory.mkdir(exist_ok=True, parents=True)
with page_for(args.page, args.width, args.height, args.seed, {"load": args.load}) as page:
    if args.open:
        page.evaluate("thief.advance(49, {look:true})")
    for view in args.views:
        url, stats = page.evaluate("""name => {
          const stats = thief.draw(name);
          return [thief.renderer.domElement.toDataURL(),stats];
        }""", view)
        (args.directory / f"{view}.png").write_bytes(base64.b64decode(url.split(",")[1]))
        print(view, stats)
