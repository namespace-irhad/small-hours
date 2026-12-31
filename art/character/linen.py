"""Cut, dye and bake the two sleeves. Original procedural fabric in millimetres.

Run from the repository root with Python 3, NumPy, SciPy and Pillow (WebP).
Each sleeve is a 44 x 60 mm pattern on the bind pose. We take the tangents of
a dense displaced surface before reducing it for the skinned runtime mesh.
Only the two small material maps are used by the game.
"""
from pathlib import Path
import numpy as np
from numpy import clip, cos, sin, pi, exp, sqrt, absolute as abs
from scipy.ndimage import map_coordinates
from PIL import Image

OUT = Path(__file__).resolve().parents[2] / "assets" / "character"
W, H, SS = 384, 576, 3
WIDTH, HEIGHT = 44, 60
TAU = 2 * pi


def mix(a, b, t):
    return a + (b - a) * t


def smooth(x, a, b):
    f = clip((x - a) / (b - a), 0, 1)
    return f * f * (3 - 2 * f)


def ridge(d, width):
    return exp(-((d / width) ** 2))


def sleeve(right):
    y, x = np.mgrid[0:H*SS, 0:W*SS].astype('f')
    y = (y + .5) * HEIGHT / (H * SS)
    x = (x + .5) * WIDTH / (W * SS)
    rnd = np.random.default_rng(1327 + int(right))

    def noise(width, height=None):
        a = max(2, round(WIDTH / width))
        b = max(2, round(HEIGHT / (height or width)))
        samples = rnd.standard_normal((b, a), dtype=np.float32)
        return map_coordinates(samples, (y / HEIGHT * b, x / WIDTH * a),
                               order=1, mode='grid-wrap')

    # An irregular two-over-one twill. Warp threads drift with the cut.
    slub = noise(.8, 6)
    tide = noise(4, 9)
    w = (x + .082 * tide + .017 * slub) * (126 / WIDTH)
    h = (y + .06 * noise(8, 2) + .02 * noise(5, 1)) * (177 / HEIGHT)
    warp, weft = cos(TAU * w), cos(TAU * h)
    twill = smooth(cos((TAU / 3) * (w - h)), -.58, .02)
    fluff = noise(.12)
    yarn = mix(weft, warp, twill)
    cross = clip(warp + weft, -2., 0.)
    z = .021 * yarn + .012 * cross + .005 * slub + .004 * fluff
    z += .04 * tide + .012 * noise(.5, 2) + .025 * noise(4, .7)
    dye = .93 + .07 * yarn + .043 * cross + .05 * slub + .028 * fluff
    dye += .047 * tide + .065 * noise(2.2, 4)
    # The outer arm and fold crests bleach, the inner cuff picks up soot.
    worn = .5 + .5 * cos(TAU * (x / WIDTH + .14))
    dye += .13 * worn - .12 * smooth(y, 9, 0) + .05 * noise(.7)
    rgb = dye[..., None] * np.array([84, 105, 113], 'f')
    rough = .88 + .025 * slub + .032 * fluff - .034 * yarn

    def pigment(color, strength):
        nonlocal rgb
        rgb = mix(rgb, np.array(color, 'f') * dye[..., None], strength[..., None])

    def thread(along, across, pitch=1.52, tint=(217, 166, 94), mask=1.):
        nonlocal z, dye, rough, rgb
        stitch = (along / pitch + .5) % 1. - .5
        n = across + .12 * stitch + .023 * fluff
        r = sqrt((stitch / .45) ** 4 + (n / .155) ** 2)
        hole = ridge(abs(stitch) - .425, .095) * ridge(n, .24) * mask
        pull = smooth(r, 1.28, .72) * mask
        z += pull * .148 - hole * .117
        pigment(tint, pull)
        rgb *= (1. - .41 * hole)[..., None]
        rough -= .11 * pull

    # A flat-felled seam. Roll one side over the other and backstitch.
    edge = (x - (34.7 if right else 9.6) + .21 * sin(.21 * y) + 22) % 44 - 22
    z += .21 * ridge(edge, .63) - .08 * ridge(edge + .74, .3)
    pigment((52, 70, 74), .7 * ridge(edge + .74, .3))
    thread(y + .08 * tide, edge - .24, 1.72, (164, 146, 104))

    # He braces this elbow on the ground. A scavenged scrap covers the hole.
    px = (x - (37.4 if right else 5.7) + 22) % 44 - 22
    py = y - (18 if right else 20)
    a = .18 if right else -.29
    u, v = px * cos(a) - py * sin(a), px * sin(a) + py * cos(a)
    u += .08 * tide
    v += .16 * sin(1.3 * u) + .035 * fluff
    if right:
        p = (abs(u / 6.8) ** 5 + abs(v / 7.9) ** 5) ** .2
        patch = smooth(p, 1.025, .98)
        # Tea-stained warm drill cloth. Stitch holes are dark depressions.
        pigment((145, 92, 64), patch)
        z += .32 * patch + .10 * ridge(p - .961, .04)
        z += .03 * patch * sin(TAU * (u - .36 * v) / .6)
        rough -= .065 * patch
        thread(v, abs(u) - 6.12, mask=smooth(abs(v), 6.28, 5.74))
        thread(u, abs(v) - 7.1, mask=smooth(abs(u), 5.7, 4.84))
        # Two crossing bar tacks to arrest a split at the top corner.
        for sign in [-1, 1]:
            thread((u + 5.2) * 1.32, v - 6.35 + sign * (u + 5.2),
                   2.5, mask=smooth(abs(u + 5.2), 1.11, .84) * (abs(v - 6.35) < 2))
    else:
        # A short darn perpendicular to the old tear.
        tear = v + .24 * sin(u) + .05 * fluff
        rip = smooth(abs(u), 5, 3.8)
        pigment((36, 46, 53), ridge(tear, .52) * rip)
        for i in range(-4, 5):
            thread(tear, u - i * .93 + .11 * tear, 2.9, (166, 110, 67),
                   smooth(abs(tear), 1.46, 1.27))

    # The twice-folded cuff keeps the raw edge and the sleeve off the hand.
    hem = y - 4.9 - .22 * sin(x * TAU * 3 / WIDTH) - .07 * slub
    folded = smooth(hem, .05, -.12)
    pigment((53, 68, 75), folded)
    z += .19 * folded + .10 * ridge(hem + .32, .3) - .06 * ridge(hem - .24, .29)
    z += .06 * ridge(y - .35, .28)
    pigment((164, 84, 47), smooth(abs(hem + 1.53), .64, .51))
    thread(x + .12 * slub, hem + .56, WIDTH / 28)
    thread(x + .11 * tide, y - .73 + .05 * slub, WIDTH / 34, (171, 148, 109))
    pigment((182, 150, 103), .7 * ridge(y - .18, .14))
    return rgb, z, rough


def bake(source):
    rgb, height, rough = source
    dy, dx = np.gradient(height, HEIGHT / (H * SS), WIDTH / (W * SS))
    length = sqrt(1 + dx * dx + dy * dy)
    nx, ny = -dx / length, -dy / length

    def reduce(a):
        return a.reshape(H, SS, W, SS, -1).mean(axis=(1, 3))

    n = reduce(np.stack((nx, ny, 1 / length), axis=2))
    flatness = clip(1. - np.linalg.norm(n, axis=2), 0, .3)
    # A lost highlight becomes roughness when several strands share a pixel.
    r = sqrt(clip(reduce(rough)[:, :, 0] ** 2 + .54 * flatness, .32, .98))
    n[:, :, 0:2] = .5 + .5 * n[:, :, 0:2]
    n[:, :, 2] = r
    return reduce(rgb), n * 255


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    left, right = (bake(sleeve(side)) for side in (False, True))
    for i, kind in enumerate(("color", "shape")):
        texels = np.hstack((left[i], right[i]))
        data = clip(np.rint(texels), 0, 255).astype('uint8')
        path = OUT / f"sleeve-{kind}.webp"
        Image.fromarray(data).save(path, quality=(85, 88)[i], method=6)
        print(path.name, path.stat().st_size, 'bytes')


if __name__ == "__main__":
    main()
