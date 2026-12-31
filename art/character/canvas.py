"""The thief's sack. Bake a hand-quilted canvas, patches, ties and repair yarn.

Run from anywhere with Python, NumPy, Pillow+WebP and SciPy. The sources use
millimetres at character scale. An optional --sculpt DIR writes dense PLYs
for further sculpting in Blender. Keep them outside version control. For a
small change, rebake directly from these functions. No network or DCC needed.
"""
import argparse
from pathlib import Path

import numpy as np
from numpy import abs, clip, cos, sin, sqrt, pi
from scipy.ndimage import map_coordinates
from PIL import Image

from linen import OUT, mix, ridge, smooth

TAU = 2 * pi
# X and Y here are the UV axes on the unrolled pattern. X runs to increasing
# U on the original model. Y points down the length toward the bottom seam.
# For the 96-station neckline see src/character/cord.js.
EXITS = range(44, 135, 6)


class Bolt:
    def __init__(self, size, cm, seed, samples=2):
        self.w, self.h = size
        self.width, self.height = cm
        self.ss = samples
        self.seed = np.random.default_rng(seed)
        y, x = np.indices((self.h * samples, self.w * samples), dtype='f')
        self.x = (x + .5) * self.width / (self.w * samples)
        self.y = (y + .5) * self.height / (self.h * samples)

    def noise(self, xscale, yscale=None):
        a = max(2, int(self.width / xscale))
        b = max(2, int(self.height / (yscale or xscale)))
        noise = self.seed.standard_normal((b, a), dtype='f')
        return map_coordinates(noise, (self.y * (b / self.height), self.x * (a / self.width)),
                               order=1, mode='grid-wrap')

    def weave(self, color, pitch=.43, rough=.93):
        # Little groups of tow follow slightly wandering warp and weft.
        # Vary the value of a whole strand separately from local flecks.
        a, b = round(self.width / pitch), round(self.height / (.95 * pitch))
        slub = self.noise(.65, 8)
        crimp = self.noise(7, 1)
        wave = self.noise(9, 14)
        self.fuzz = self.noise(.127)
        u = (self.x + .08 * wave + .016 * slub) * (a / self.width)
        v = (self.y + .11 * self.noise(11, 4) + .021 * crimp) * (b / self.height)
        warp, weft = cos(TAU * u), cos(TAU * v)
        over = smooth(cos(pi * u) * cos(pi * v), -.4, .5)
        thread = mix(warp, weft, over)
        hole = np.minimum(0, weft + warp)
        trough = self.noise(5, 1.1)
        self.heightmap = (.031 * thread + .012 * hole + .073 * wave + .023 * slub
                          + .019 * crimp + .024 * trough + .006 * self.fuzz)
        self.dye = (.98 + .055 * slub + .042 * crimp + .05 * thread + .041 * hole
                    + .057 * wave + .037 * self.fuzz + .04 * self.noise(.66))
        self.color = self.dye[..., None] * np.array(color, 'f')
        self.rough = rough - .019 * thread + .032 * slub + .016 * self.fuzz
        return self

    def pigment(self, color, weight):
        ink = np.array(color, 'f')
        for i, c in enumerate(ink):
            self.color[..., i] += (self.dye * c - self.color[..., i]) * weight

    def stitch(self, s, t, pitch=2., width=.19, color=(202, 161, 108), mask=1.,
               tilt=.2, cross=False):
        if cross:
            ell = (s - .5 * pitch * (t / width)) / pitch
            d = sqrt(((ell - np.rint(ell)) / .28) ** 2 + (t / width) ** 4)
            eye = ridge(abs(t) - width, .22) * ridge(ell - np.rint(ell), .19)
            height = .24
        else:
            b = (s / pitch + .5) % 1 - .5
            f = t + tilt * b + .022 * self.fuzz
            d = sqrt((b / .406) ** 6 + (f / width) ** 2)
            eye = ridge(abs(b) - .375, .089) * ridge(f, width * 1.45)
            height = .16
        stitch = mask * smooth(d, 1.25, .68)
        self.heightmap += height * stitch - .13 * eye * mask
        self.color *= (1 - .29 * ridge(d, 1.73) * mask - .24 * eye * mask)[..., None]
        self.pigment(color, stitch)
        self.rough -= .083 * stitch

    def wear(self, amount):
        # Rubbing takes up grease and polishes the surface of the yarn.
        self.rough -= .17 * amount
        self.pigment((72, 47, 33), .54 * amount)

    def bake(self):
        # Differentiate the high-resolution displaced surface, combine normals
        # per texel and transfer the unresolved slope variance to roughness.
        gy, gx = np.gradient(self.heightmap, self.height / (self.h * self.ss),
                             self.width / (self.w * self.ss))
        inv = 1 / sqrt(1 + gx * gx + gy * gy)

        def average(im):
            return im.reshape(self.h, self.ss, self.w, self.ss).mean((1, 3))

        x, y, z = average(-gx * inv), average(-gy * inv), average(inv)
        lost = clip(1 - sqrt(x * x + y * y + z * z), 0, .4)
        r = sqrt(clip(average(self.rough ** 2) + .52 * lost, .24, .99))
        shape = np.stack((x * .5 + .5, y * .5 + .5, r), -1) * 255
        albedo = np.stack([average(self.color[:, :, i]) for i in range(3)], -1)
        return [clip(np.rint(im), 0, 255).astype('uint8') for im in (albedo, shape)]

    def sculpt(self, filename):
        # Binary PLY metres. Consecutive rows share welded vertices.
        h, w = self.x.shape
        with open(filename, "wb") as out:
            header = ["ply", "format binary_little_endian 1.0", f"element vertex {w*h}",
                      "property float x", "property float y", "property float z",
                      f"element face {(w-1)*(h-1)*2}", "property list uchar int vertex_indices",
                      "end_header", ""]
            out.write("\n".join(header).encode())
            for i in range(h):
                row = np.stack([a[i] for a in (self.x, self.y, self.heightmap)], 1)
                out.write(np.ascontiguousarray(row * .001, dtype="<f4").tobytes())
            f = np.empty((w - 1, 2), dtype=[('size', 'u1'), ('points', '<i4', (3,))])
            f['size'] = 3
            base = np.arange(w - 1, dtype=np.int32)[:, None, None]
            f['points'] = base + np.array([[0, 1, w], [1, w+1, w]], 'i4')
            for i in range(h - 1):
                out.write(f.tobytes())
                f['points'] += w


def body():
    canvas = Bolt((2048, 1024), (208, 104), 853)
    canvas.weave((136, 113, 83))
    x, y = canvas.x, canvas.y
    age = canvas.noise(9, 17)
    grunge = canvas.noise(2.46, 2.33)
    wiggle = canvas.noise(14, 7.9)
    # A pair of faint warp stripes survives near one side of each panel.
    stripe = abs(((x + .13 * wiggle) % 104) - 23.9)
    canvas.pigment((95, 73, 56), .45 * smooth(stripe, 1.31, .73))
    canvas.pigment((158, 120, 83), .49 * ridge(stripe - 2.67, .35))
    # The mouth has been turned over a cord and faced with blue wool. It
    # has a sun-bleached edge, a rust-coloured insertion and two stitch lines.
    yoke = y + .15 * wiggle + .09 * grunge
    chafe = abs(yoke - 9.2)
    canvas.pigment((52, 77, 88), smooth(yoke, 9.6, 8.2))
    canvas.pigment((79, 95, 99), smooth(yoke, 4.6, 2))
    canvas.pigment((160, 78, 43), smooth(chafe, 1.16, .71))
    canvas.heightmap += .14 * ridge(yoke - 8.1, .74) - .09 * ridge(yoke - 10.49, .47)
    canvas.stitch(x + .18 * grunge, yoke - 6.55, 208 / 83, .207, (182, 157, 103))
    canvas.stitch(x + .07 * wiggle, yoke - 11.29, 208 / 119, .137, (115, 73, 42))
    # Bound eyelets and the little channels pulled into the cloth. Use the
    # same stations as the sliding drawcord in the game.
    yn = y[:386]
    d = np.full_like(yn, 100)
    for station in EXITS:
        dx = abs(x[:386] - 208 * ((station % 96) / 96))
        d = np.minimum(d, np.minimum(dx, 208 - dx))
    depth = yn - 13.31
    r = sqrt((d * .91) ** 2 + depth * depth)
    ring = ridge(r - 1.21, .322)
    wick = .5 + .5 * cos(np.arctan2(d, depth) * 14)
    canvas.heightmap[:386] += (.046 + .13 * wick) * ring - .12 * ridge(r, .76)
    canvas.heightmap[:386] += .22 * sin(d * 1.4) * ridge(depth - 1.15, 6.25) * ridge(d, 3.8)
    canvas.color[:386] *= (1 - .86 * ridge(r, 1.32) + (.23 + .61 * wick) * ring)[..., None]
    wool = (.44 + .36 * wick) * ring
    canvas.color[:386] += (np.array([179, 124, 74], 'f') - canvas.color[:386]) * wool[..., None]
    canvas.rough[:386] -= .21 * ring
    # Hand-felled seams fold to one side. The whipstitches grow less evenly
    # spaced towards the bottom where the canvas has stretched.
    edge = (x + .176 * wiggle + .048 * grunge + 52) % 104 - 52
    canvas.heightmap += .38 * ridge(edge + .54, .95) - .21 * ridge(edge - .67, .4)
    canvas.color *= (1 - .32 * ridge(edge - .81, .75))[..., None]
    mask = smooth(y, 2.1, 4) * smooth(y, 102, 97)
    canvas.stitch(y + .12 * wiggle + .14 * cos(.63 * y), edge, 2.06, 1.47,
                  (184, 145, 94), mask=mask, cross=True)
    canvas.stitch(x + .21 * wiggle, yoke - 101.76, 208 / 84, 1.65,
                  (167, 126, 83), mask=smooth(y, 97, 99), cross=True)
    # A stitched knife slit on the outside of the opposite panel.
    scar = .29 * sin(.77 * y) + .19 * cos(.52 * y)
    seam = x - 151.5 - scar + .13 * (y - 61)
    mask = smooth(y, 46, 49) * smooth(y, 70, 67)
    canvas.heightmap -= .29 * mask * ridge(seam, .49)
    canvas.color *= (1 - .5 * mask * ridge(seam, .57))[..., None]
    canvas.stitch(y, seam, 1.21, 1.46, (112, 81, 53), mask=mask, cross=True)
    canvas.stitch(y - .36, -seam, 2.52, 1.1, (155, 122, 71), mask=mask, cross=True)
    # Dirty lower corners. The two pressure points are always cleaner at
    # the very top, with finger marks and polished fibres below the roll.
    low = smooth(y + 3 * age + 3 * grunge, 58, 104)
    hold = (ridge(x - 139, 9) + ridge(x - 63, 8)) * ridge(y - 11.41, 10)
    canvas.wear(clip(.66 * low + .47 * hold + .11 * smooth(grunge, .7, 2), 0, 1))
    canvas.color *= (.86 + .096 * age - .075 * grunge + .22 * ridge(y, 6))[..., None]
    return canvas


def repair():
    # A mended corner of a blue smock, slightly too small for the worn area.
    b = Bolt((512, 512), (44, 39), 515).weave((68, 85, 89), .39)
    x, y = b.x, b.y
    age = b.noise(7)
    stripe = abs(x - 9.68 + .17 * y + .11 * age)
    b.pigment((137, 87, 59), .76 * smooth(stripe, .94, .65))
    b.pigment((183, 160, 99), .7 * ridge(stripe - 1.67, .23))
    b.pigment((125, 136, 120), .57 * ridge(stripe - 2.48, .18))
    # The edge is turned under before the whipstitch.
    for along, across, length in ((x, y, 44), (y, x, 39)):
        for i, side in enumerate((across, across.max() - across)):
            edge = side - 1.15 + .08 * age
            b.heightmap += .14 * ridge(edge, 1)
            b.stitch(along + .12 * age, edge, length / (21 if i else 16), 1.24,
                     (175, 137, 86), cross=True)
    b.wear(.43 * smooth(y + 3 * age, 17, 34))
    return b


def cord():
    b = Bolt((512, 128), (21.6, 5.4), 103, 3).weave((164, 98, 48), .36, .73)
    x, y = b.x, b.y
    # A three-ply cord. Smaller fibres wind in the opposing direction.
    twist = TAU * (7 * x / b.width + 3 * y / b.height) + .057 * b.noise(.55)
    filament = TAU * (21 * x / b.width - 18 * y / b.height)
    trough = (.5 - .5 * cos(twist)) ** 1.6
    b.heightmap += .013 * sin(filament) - .137 * trough
    b.color *= (1.18 - .32 * trough + .057 * cos(filament))[..., None]
    b.rough -= .03 * cos(twist)
    return b


def strap():
    b = Bolt((512, 128), (18, 5.7), 502, 3).weave((113, 71, 43), .29, .83)
    x, y = b.x, b.y
    # Alternating chevrons at about the width of the heel of his thumb.
    centre = abs(y - b.height * .5)
    band = .5 + .5 * cos((centre * 1.61 - x) * TAU / 4.5)
    b.pigment((69, 53, 44), .68 * smooth(band, .64, .84))
    b.pigment((154, 103, 62), smooth(centre, 1.18, 1.64))
    b.pigment((70, 49, 32), .75 * ridge(centre - 2.31, .12))
    b.stitch(x, centre - 1.74, 1.38, .154, (188, 142, 81))
    b.wear(.6 * smooth(centre, 1.81, 2.4))
    return b


def binding():
    # Warm flax folded around the lip. Short running stitches hold it fast.
    b = Bolt((512, 256), (26, 11), 395, 3).weave((181, 146, 101), .31, .81)
    x, y = b.x, b.y
    run = x + .078 * b.noise(.56, 2.9)
    wear = b.noise(2.31, 3.23)
    wrapped = (.5 + .5 * cos(TAU * 17 / 26 * run + .24 * y))
    b.heightmap -= .093 * wrapped ** 3
    b.color *= (.98 - .1 * wrapped + .064 * wear)[..., None]
    b.stitch(y + .06 * wear, x - 17.22 + .078 * (y - 5.5), 11 / 7, .39, (108, 69, 41))
    b.stitch(y - .11, x - 17.93 + .078 * (y - 5.5), 11 / 7, .29, (72, 63, 54))
    b.wear(.34 * smooth(wear, -.5, 1))
    return b


def lining():
    # An older piece of the same cloth is let in on the bias. A repair in
    # the lower corner leaves most of the floor quiet behind the loot.
    b = Bolt((1024, 512), (103, 93), 1495, 3).weave((91, 79, 67), .45, .94)
    x, y = b.x, b.y
    grain = b.noise(9, 11)
    loose = b.noise(2.3)
    u = x - b.width / 2
    v = y - b.height / 2
    r = sqrt((u / 48) ** 2 + (v / 42) ** 2)
    t = np.arctan2(v / 42, u / 48)
    wav = .32 * sin(t * 3 + 5 * r) + .22 * grain
    # Long lines from dragging a crust, several generations of repairs.
    scratch = 1.1 * sin(.16 * y) + .13 * loose
    cut = ridge(x - 62 - .31 * y - scratch, .33)
    b.pigment((121, 108, 87), cut * ridge(y - 57, 7.37))
    b.wear(.51 * smooth(r + .09 * grain, .16, 1) + .23 * smooth(loose, .56, 1.73))
    b.heightmap += .185 * cos(t * 16 + 3.5 * r) * smooth(r, .41, 1)
    # A hemmed ring of top stitches at the bottom of the bag.
    edge = (r - .849) * 45 + wav
    b.heightmap += .24 * ridge(edge + .75, .64) - .19 * ridge(edge, .67)
    b.color *= (1 - .26 * ridge(edge, .39))[..., None]
    b.stitch(t * 37 + .16 * grain, edge + .93, TAU * 37 / 101, .17, (162, 124, 83))
    # Corner scrap, fastened on a slight slant. Some field stitches have
    # worn through toward the centre. The small ochre mark is a grain head.
    a = (x - 26.4) * .946 + (y - 33.7) * .324 + .12 * grain
    c = (y - 33.7) * .946 - (x - 26.4) * .324 + .12 * loose
    ex = abs(a) - 7.1
    ey = abs(c) - 9.15
    edge = np.maximum(ex, ey)
    mask = smooth(edge, 1.48, .9)
    b.heightmap += .39 * mask + .16 * ridge(edge - .32, .79)
    b.pigment((62, 77, 80), mask)
    b.color *= (1 - .41 * ridge(edge - 1.36, .6))[..., None]
    b.stitch(c + .3, ex, 2.04, .785, (170, 128, 77), mask=smooth(ey, .69, 0), cross=True)
    b.stitch(a, ey, 1.66, .79, (170, 124, 78), mask=smooth(ex, .65, 0), cross=True)
    # The shape is sewn in tilted pairs of stitches. It has no UI meaning.
    stalk = a - .22 * c + .047 * loose
    b.stitch(c, stalk, 1.66, .23, (199, 148, 80), mask=smooth(abs(c), 6.59, 5.75))
    for k in (-1, 1):
        length = stalk * k
        germ = (c + 4.2 + length * .68 + .43 * k) / 2.13
        kernel = smooth(((length - 1.39) / 1.21) ** 2 + ((germ - np.rint(germ)) / .22) ** 2, 1.3, .64)
        kernel *= smooth(germ, -.9, 0) * smooth(germ, 3.82, 2.94)
        b.pigment((211, 160, 89), kernel)
        b.heightmap += .15 * kernel
        b.rough -= .11 * kernel
    b.color *= (1.08 + .14 * grain - .16 * smooth(r, .62, 1))[..., None]
    return b


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--sculpt', type=Path, help='Optional folder outside Git for binary PLYs')
    parser.add_argument('--out', type=Path, default=OUT)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    if args.sculpt:
        args.sculpt.mkdir(parents=True, exist_ok=True)
    tiles = np.empty((2, 1536, 2048, 3), dtype='uint8')
    for fn, x, y in [(body, 0, 0), (repair, 0, 1024), (cord, 512, 1024),
                     (strap, 512, 1152), (binding, 512, 1280), (lining, 1024, 1024)]:
        b = fn()
        print(fn.__name__, b.x.shape, flush=True)
        if args.sculpt:
            b.sculpt(args.sculpt / (fn.__name__ + '.ply'))
        tiles[:, y:y+b.h, x:x+b.w] = b.bake()
        del b
    for i, layer in enumerate(('color', 'shape')):
        filename = args.out / ('canvas-' + layer + '.webp')
        Image.fromarray(tiles[i]).save(filename, method=6, quality=(82, 84)[i])
        print(filename.name, filename.stat().st_size, 'bytes')


if __name__ == '__main__':
    main()
