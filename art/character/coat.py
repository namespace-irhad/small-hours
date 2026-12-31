"""Indigo work shirt, britches, scarf and trimmings, in bind millimetres.

The old cut uses 30 mm per UV repeat. See src/character/wardrobe.js for
the transferred islands and the tailoring of the underlying skinned cut.
Bake an oversampled relief field, reduce unit tangent normals and use the
normal variance to broaden speculars in unresolved thread. Linear X/Y and
roughness are stored separately from sRGB colour.
"""
from pathlib import Path
import numpy as np
from numpy import sin, cos, sqrt, exp, pi, clip, absolute as abs
from scipy.ndimage import map_coordinates
from PIL import Image

OUT = Path(__file__).resolve().parents[2] / "assets" / "character"
W, H, PX, SS = 192, 160, 8, 3
TAU = 2 * pi
INK = (40, 54, 61)
BONE = (195, 165, 111)
BLUE = (80, 100, 109)
RUSSET = (159, 81, 47)


def mix(a, b, t):
    return a + (b - a) * t


def smooth(x, a, b):
    f = clip((x - a) / (b - a), 0, 1)
    return f * f * (3 - 2 * f)


def ridge(d, width):
    return exp(-((d / width) ** 2))


class Cloth:
    def __init__(self, w, h, start, base, seed, density=3, fuzz=1):
        self.w, self.h = w, h
        self.rng = np.random.default_rng(seed)
        y, x = np.mgrid[0:h*PX*SS, 0:w*PX*SS].astype('f')
        self.x = x = (x + .5) / (PX * SS) - w / 2
        self.y = y = (y + .5) / (PX * SS) + start
        self.bias = bias = self.noise(7.3, 4.2)
        self.slub = slub = self.noise(.71, 5.2)
        self.fig = fig = self.noise(.13)
        self.scuff = scuff = self.noise(1.9, 2.8)
        # A slight drift across the bias and an occasional fat warp thread.
        u = (x + .033 * bias + .016 * slub) * density
        v = (y + .042 * self.noise(7.8, 2.8) + .016 * self.noise(3, .71)) * density * .97
        warp, weft = cos(TAU * u), cos(TAU * v)
        over = smooth(cos(TAU / 3 * (u - v)), -.56, .23)
        twill = mix(weft, warp, over)
        inter = clip(warp + weft, -2, 0)
        self.z = .021 * twill + .013 * inter + .005 * slub + .003 * fig * fuzz
        self.z += .031 * bias + .022 * self.noise(6.2, .95) + .009 * self.noise(.41, 1.15)
        self.dye = .945 + .058 * twill + .043 * inter + .051 * slub + .034 * fig * fuzz
        self.dye += .041 * bias + .051 * scuff + .043 * self.noise(.72)
        self.rgb = self.dye[..., None] * np.asarray(base, 'f')
        self.rough = .887 + .021 * slub + .026 * fig - .027 * twill + .02 * bias

    def noise(self, width, height=None):
        a = max(2, round(self.w / width))
        b = max(2, round(self.h / (height or width)))
        field = self.rng.standard_normal((b, a), 'f')
        return map_coordinates(field, [(self.y - self.y[0, 0]) * (b / self.h),
                                       self.x * (a / self.w)], order=1, mode='grid-wrap')

    def dye_to(self, color, t):
        self.rgb = mix(self.rgb, np.asarray(color, 'f') * self.dye[..., None], t[..., None])

    def dim(self, t):
        self.rgb *= (1. - t)[..., None]

    def thread(self, along, across, pitch=1.78, tint=BONE, mask=1, width=.154):
        i = (along / pitch + .5) % 1. - .5
        n = across + i * .13 + .016 * self.fig
        gap = ridge(abs(i) - .419, .097) * ridge(n, .23) * mask
        r = sqrt((i / .453) ** 4 + (n / width) ** 2)
        pull = smooth(r, 1.21, .77) * mask
        self.z += pull * .164 - gap * .143
        self.dye_to(tint, pull)
        self.dim(.46 * gap)
        self.rough -= .081 * pull

    def fell(self, along, d, mask=1, launder=(149, 141, 111), dbl=False):
        # A rolled welt with a crease on the far side, working thread in
        # the flat. The worn crown is lighter and softer than the crease.
        d = d + .05 * self.slub
        welt = ridge(d, .59) * mask
        pinch = ridge(d + .76, .29) * mask
        self.z += .21 * welt - .12 * pinch
        self.dim(.35 * pinch - .095 * welt)
        self.thread(along + .052 * self.bias, d - .22, 1.71, launder, mask)
        if dbl:
            self.thread(along + .41, d - 1.12, 1.81, launder, mask, .126)

    def bake(self):
        dy, dx = np.gradient(self.z, 1. / (PX * SS))
        length = sqrt(1 + dx * dx + dy * dy)
        def reduce(a):
            return a.reshape(self.h * PX, SS, self.w * PX, SS, -1).mean(axis=(1, 3))
        n = reduce(np.stack((-dx / length, -dy / length, 1 / length), axis=2))
        flatness = clip(1. - np.linalg.norm(n, axis=2), 0, .34)
        r = sqrt(clip(reduce(self.rough)[:, :, 0] ** 2 + .59 * flatness, .17, .989))
        n[:, :, 0:2] = .5 + .5 * n[:, :, 0:2]
        n[:, :, 2] = r
        return reduce(self.rgb), n * 255


def shirt():
    f = Cloth(116, 66, 92, BLUE, 657)
    x, y, a = f.x, f.y, abs(f.x)
    # The folded placket lies under the real crossed laces. Its long edges
    # separate at the collar, and come to a stop above the rope.
    left = a - 4.72 - .066 * (y - 131) + .13 * sin(y * .75)
    taper = smooth(y, 116.5, 119)
    top = smooth(y, 119.5, 141.8)
    width = (.84 + .16 * top) * smooth(a, 8.5, 5.4)
    placket = smooth(left, .18, -.32) * taper
    f.dye_to((48, 64, 69), placket * .84)
    f.dim(.33 * ridge(x, .54) * taper)
    f.z -= .291 * ridge(x, .59) * taper
    f.fell(y, left, taper, (157, 129, 84))
    f.dye_to((131, 68, 40), .9 * taper * ridge(left + .52, .28))
    f.fell(x, 117.2 - y, width)
    for n in range(4):
        h = 124.7 + n * 5.5
        spot = sqrt((a - (3.62 + .05 * (h - 131))) ** 2 + (y - h) ** 2)
        f.z += .18 * ridge(spot - .61, .24) - .28 * ridge(spot, .38)
        f.dye_to((127, 95, 50), .89 * ridge(spot - .64, .21))
        f.dim(.68 * ridge(spot, .49))
    # The shoulder yoke has the warp across the shoulders. Two backstitch
    # lines and a bar tack stop it opening at the edge of each armhole.
    yoke = y - 134.5 + .178 * (a - 34) + .34 * f.bias
    crosses = smooth(a, 13, 24)
    f.dye_to((62, 80, 86), .78 * smooth(yoke, 0, .43) * crosses)
    f.fell(x, yoke, crosses, (145, 139, 105), True)
    seam = a - 27.7 + .35 * sin(y * .28)
    f.fell(y, seam, smooth(y, 148, 135), (126, 123, 96))
    for k in range(3):
        f.thread(yoke + 1.4, a - 23.5 + k * .55, 3.4, RUSSET,
                 smooth(abs(yoke + 1.4), 1.84, 1.48))
    # His sling has polished the right shoulder and chest. Its band crosses
    # the shirt diagonally, from the right shoulder toward the left hip.
    tape = x - (y - 123.7) * 1.02 - .28 * f.slub
    rub = ridge(tape, 5.8) * smooth(y, 107, 116) * smooth(y, 151, 141)
    f.dye_to((129, 134, 123), .57 * rub * clip(.73 + .33 * f.scuff, .08, 1))
    f.rough -= .117 * rub
    # A little dart rises on each side from the load-bearing waist.
    dart = a - 14.43 - .05 * (y - 120) + .24 * sin(.41 * y)
    height = smooth(y, 126, 108)
    f.z += .317 * ridge(dart, .76) * height
    f.dim(.176 * ridge(dart - .97, .42) * height)
    f.thread(y, dart + .14, 1.54, (131, 137, 115), height)
    f.dim(.15 * smooth(y, 110, 102))
    return f


def waist():
    f = Cloth(116, 30, 77, (62, 81, 89), 4313)
    a, y = abs(f.x), f.y
    # The facing carries the faded brick selvedge also visible at the cuff.
    hem = y - 86.9 + 3.5 * ridge(f.x, 10) + .31 * sin(.35 * f.x) + .057 * f.slub
    f.dye_to((48, 61, 64), smooth(hem, .3, 0))
    f.dye_to(RUSSET, smooth(abs(hem + 1.65), .76, .61))
    f.fell(f.x, hem, launder=(192, 162, 110))
    f.thread(f.x, hem + 2.97, 1.91, (147, 134, 99))
    f.fell(y, a - 27.4 + .057 * (y - 90))
    f.dim(.235 * smooth(y, 93, 99))
    return f


def britches():
    f = Cloth(76, 104, 5, (69, 63, 55), 425, 2.53, 1.3)
    x, y = f.x, f.y
    seam = x - 14.9 - .086 * (y - 42) + .48 * sin(y * .29)
    f.fell(y, seam, launder=(122, 105, 77), dbl=True)
    f.fell(y, x + 15 + .24 * sin(y * .61), launder=(93, 83, 70))
    # Knees, seat and cuffs go pale where the threads abrade.
    bleach = ridge(x - 4, 11.8) * ridge(y - 50, 11) + ridge(abs(x) - 24.4, 10) * ridge(y - 79, 10)
    f.dye_to((110, 96, 75), .64 * bleach * clip(.77 + .24 * f.slub, .16, 1))
    f.rough -= .114 * bleach
    # The legs tuck into narrow ankle wraps. The free end doubles back
    # over itself along a diagonal. A little road dirt clings to the bottom.
    leg = y + .16 * f.slub
    edge = leg - 23.5 - .48 * sin(.18 * x)
    wrap = smooth(edge, .32, .10)
    f.dye_to((54, 50, 42), wrap)
    winding = (leg - .109 * x) - 3.06 * np.floor((leg - .109 * x) / 3.06) - 1.53
    f.z += wrap * (.172 * ridge(winding, .51) - .101 * ridge(winding + .7, .29))
    f.dim(.27 * wrap * ridge(winding + .7, .42))
    f.fell(x, edge, launder=(129, 102, 68))
    f.dye_to((44, 32, 23), clip(.71 + f.fig * .34, 0, 1) * smooth(leg + f.scuff, 20, 11.4))
    return f


def scarf():
    f = Cloth(116, 26, 146, (124, 58, 38), 613, 2.77, 1.35)
    x, y = f.x, f.y
    # A piece cut across a worn kitchen napkin. The reverse is smoked,
    # the folded edge a darker madder red, with a hand woven selvedge.
    selvedge = y - 154.64 - .82 * sin(.117 * x) - .189 * sin(.54 * x) + .07 * f.slub
    f.dye_to((77, 36, 27), .91 * smooth(selvedge, .4, -.1))
    f.dye_to((176, 97, 50), smooth(abs(selvedge + 1.07), .391, .247))
    f.thread(x, selvedge - .43, 1.74, (207, 154, 83), width=.132)
    f.thread(x - .58, selvedge + 1.93, 1.74, (175, 120, 68), width=.12)
    f.z += .18 * ridge(selvedge, .71)
    point = abs(((x + 2.45) % 4.9) - 2.45) - 1.225
    woven = smooth(abs(abs(selvedge + .76) - .54 * point - .53), .18, .068)
    f.dye_to((149, 88, 51), woven * .61)
    crease = y - 159 - 1.6 * cos(.107 * x)
    f.dim(.19 * ridge(crease, .7))
    f.z -= .29 * ridge(crease, .69)
    # A few check threads are still visible high on the inside.
    stitch = smooth(y, 158, 161)
    bands = smooth(cos(x * TAU / 9.), .883, .97)
    f.dye_to((78, 40, 27), bands * .52 * stitch)
    f.dye_to((168, 84, 54), .53 * ridge(y - 163, .34))
    return f


def collar():
    f = Cloth(116, 26, 138, (65, 80, 83), 55)
    h = f.y - 157.7
    f.fell(f.x, h)
    f.dye_to((48, 55, 53), smooth(h, 0, .43))
    return f


def belt():
    f = Cloth(116, 12, -6, (86, 52, 32), 901)
    edge = abs(f.y) - 3.21
    f.z += .09 * f.noise(.41, .66) + .033 * f.fig
    f.rough = .674 + .076 * f.slub - .077 * ridge(edge, .4)
    f.dye_to((133, 87, 44), ridge(edge, .46))
    f.thread(f.x, edge + .43, 1.98, (171, 122, 64))
    return f


def trimmings():
    f = Cloth(76, 56, 0, (110, 86, 55), 511, 2.83)
    # A neutral bolt for scraps, ties and the exposed parts of the cap.
    f.dye_to((138, 132, 119), smooth(f.x, -9, -5))
    f.dye_to((58, 74, 81), smooth(f.y, 36, 38))
    f.dye_to((50, 28, 21), smooth(f.x, 16, 18) * smooth(f.y, 42, 48))
    # Reserve the unused square x 150–164 y 146–160 for a brass pin.
    # Long scratches over the polish, dark oxide inside punched dots.
    metal = smooth(abs(f.x - 3), 7.4, 5.4) * smooth(f.y, 41.8, 43.85)
    file = f.noise(.53, .074)
    age = smooth(f.bias + .48 * f.scuff + .16 * f.fig, -.07, .96)
    brass = mix(np.asarray((207, 156, 81), 'f'), np.asarray((112, 79, 48), 'f'), age[..., None])
    strokes = (1 + .053 * file + .035 * f.fig)[..., None]
    f.rgb = mix(f.rgb, brass * strokes, metal[..., None])
    f.rough = mix(f.rough, .44 + .12 * age + .055 * file, metal)
    f.z = mix(f.z, .0037 * file + .011 * age, metal)
    return f


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    maps = np.zeros((2, H * PX, W * PX, 3), 'uint8')
    for stock, x, y in [(shirt, 0, 0), (waist, 0, 66), (scarf, 0, 96), (collar, 0, 122), (belt, 0, 148),
                        (britches, 116, 0), (trimmings, 116, 104)]:
        block = stock()
        for i, plate in enumerate(block.bake()):
            maps[i, y*PX:(y+block.h)*PX, x*PX:(x+block.w)*PX] = clip(np.rint(plate), 0, 255)
        del block, plate
    for i, kind in enumerate(("color", "shape")):
        out = OUT / f"coat-{kind}.webp"
        Image.fromarray(maps[i]).save(out, quality=(87, 89)[i], method=6)
        print(out.name, out.stat().st_size, 'bytes')


if __name__ == "__main__":
    main()
