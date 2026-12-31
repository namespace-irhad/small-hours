"""Paint and sculpt an original face in the front plane of figure.glb.

Distances are millimetres in bind space. +X is the thief's right. Inspect
the matching deformations, globe masks and lid travel in portrait.js.
"""
from pathlib import Path
import numpy as np
from numpy import abs, clip, cos, exp, pi, sin, sqrt
from scipy.ndimage import map_coordinates
from PIL import Image
from linen import mix, ridge, smooth

OUT = Path(__file__).resolve().parents[2] / "assets" / "character"
W, H, SS = 384, 512, 3
WIDTH, HEIGHT = 24, 32


def paint():
    rng = np.random.default_rng(203)
    y, x = np.mgrid[0:H*SS, 0:W*SS].astype('f')
    y = 186 - (y + .5) * HEIGHT / (H * SS)
    x = (x + .5) * WIDTH / (W * SS) - 12
    u = abs(x)

    def noise(size, v=None):
        grid = rng.standard_normal((round(HEIGHT / (v or size)), round(WIDTH / size)), dtype=np.float32)
        return map_coordinates(grid, ((y - 154) / (v or size), (x + 12) / size), order=1, mode="reflect")

    def ellipse(h, v, a, b):
        return exp(-((u - h) / a) ** 2 - ((y - v) / b) ** 2)

    freckles = noise(.091)
    blotch = noise(1.14)
    grain = noise(.041)
    pores = noise(.097)
    warm = noise(.42)
    micro = 1.4 * grain + 2.4 * pores + 2.7 * warm + 4.1 * blotch
    rgb = np.array([181, 126, 94], dtype='f') + micro[..., None]
    z = .0045 * grain - .013 * clip(pores - .22, 0, 2) + .005 * warm + .008 * blotch
    rough = .65 + .034 * pores + .019 * warm - .095 * ellipse(0, 169, 1.4, 3.4)

    def tint(t, color):
        nonlocal rgb
        weight = clip(t, 0., 1.)[..., None]
        rgb = mix(rgb, np.array(color, 'f') + .82 * micro[..., None], weight)

    # Unequal exposure to weather and a flush across the cheekbones.
    tint(.42 * ellipse(4.6, 169.2, 2.9, 2.2) + .54 * ellipse(.2, 167.9, 1.6, 1.2), (188, 89, 68))
    tint(.28 * ellipse(3.4, 176.7, 4, 3.4) + .56 * ellipse(0, 169.6, .58, 2.1), (219, 163, 121))
    tint(.43 * ellipse(5.6, 165.8, 1.59, 2.7) + .42 * ellipse(8, 173.7, 1.4, 4), (125, 78, 57))
    tint(.31 * ellipse(4.4, 168.9, 2.1, 1.), (215, 142, 93))
    tint(.34 * ellipse(9.6, 169., 1.6, 3.1), (165, 69, 52))

    # Lower eyelid and the socket under the brow. The globe is a separate
    # part of the original mesh and gets an iris in the material.
    tint(.65 * ellipse(3.54, 172.4, 2.45, 1.47), (86, 44, 31))
    tint(.46 * ellipse(3.72, 170.7, 1.95, .72), (104, 65, 58))
    lid = y - 171.72 - .08 * (u - 3.4)
    bell = 1 - ((u - 3.43) / 1.53) ** 2
    eye = smooth(bell, -.19, .26)
    tint(.88 * eye * ridge(lid - bell * .5, .157), (40, 21, 17))
    tint(.57 * eye * ridge(lid + bell * .43, .097), (89, 42, 32))
    tint(.42 * eye * ridge(lid + bell * .76, .15), (214, 138, 106))
    tired = (lid + 1.21 - .2 * (u - 3.52) ** 2)
    tint(.32 * ridge(tired, .088) * ellipse(3.6, 171., 1.83, 1.6), (94, 52, 44))
    z -= .044 * ridge(tired, .099) * ellipse(3.6, 171., 1.83, 1.6)
    for j in [0, 1]:
        age = y - (171.83 - .15 * j) + (u - 4.91) * (.17 + .33 * j)
        crow = ridge(age + .024 * pores, .065) * ellipse(5.68, 171.55, .64, 1.16)
        tint(.46 * crow, (103, 53, 43))
        z -= .025 * crow

    # A small healed split crosses the right brow. The broken hair line
    # follows this same cut on the sculpt, below the swept fringe.
    scar = x - 4.53 + (y - 173.6) * .33 - .026 * warm
    split = ridge(scar, .135) * ridge(y - 173.89, 1.58)
    tint(.78 * split, (220, 157, 128))
    z -= .068 * split
    rough -= .13 * split
    brow = 173.53 + .52 * sin((u - 1.8) * .82) + .23 * (x < 0)
    shade = ridge(y - brow, .56) * smooth(u, 1.04, 1.86) * smooth(u, 6.61, 5.02)
    tint(.75 * shade * (1. - split), (60, 33, 22))
    for i in range(2):
        fold = y - 175.63 - i * .78 - .17 * cos(x * 1.27) - .032 * warm
        m = ridge(fold, .073) * ridge(x + .83 - i * .6, 3.21)
        z -= .028 * m
        tint(.31 * m, (124, 73, 56))

    # Some specks are hard edged and some lie below the surface.
    sun = ellipse(3.97, 169.3, 2.24, 1.25) + .44 * ellipse(.48, 169.3, 1.28, 1.5)
    tint(.58 * sun * clip((freckles + .24 * warm - .83) * 1.3, 0, 1), (85, 44, 27))
    for _ in range(53):
        cx, cy = rng.choice([-1, 1]) * rng.uniform(.1, 6.75), rng.normal(169.3, .69)
        r = rng.uniform(.035, .13)
        # Evaluate the footprint locally so the bake scales with surface area.
        col, row = round((cx + 12) * W * SS / WIDTH), round((186 - cy) * H * SS / HEIGHT)
        sl = np.s_[row-15:row+16, col-15:col+16]
        m = ridge(x[sl] - cx, r) * ridge(y[sl] - cy, r * .77)
        rgb[sl] *= 1 - rng.uniform(.22, .51) * m[..., None]

    # Nostril, crease, philtrum, chapped lips.
    nostril = ellipse(1.12, 166.79, .43, .23)
    tint(.92 * nostril, (46, 19, 15))
    z -= .091 * nostril
    tint(.56 * ellipse(0, 165.9, .36, .85), (104, 59, 43))
    crease = ridge(u - 2.13 + (y - 166.5) * .46 + .042 * warm, .117) * ridge(y - 165.41, 1.68)
    tint(.32 * crease, (78, 47, 33))
    z -= .041 * crease
    lip = y - 164.03 - .11 * sin(1.32 * u) + .07 * sin(2.24 * u + .42)
    cupid = 1 - (u / 2.89) ** 2
    lips = smooth(cupid, -.075, .21) * smooth(abs(lip) - .68 * cupid, .15, -.12)
    tint(lips, (154, 73, 60))
    tint(.54 * lips * ridge(lip + .38, .24), (204, 115, 94))
    tint(.92 * smooth(cupid, -.19, .41) * ridge(lip, .142), (66, 29, 23))
    tint(.81 * ellipse(2.71, 163.98, .32, .24), (68, 32, 23))
    rough -= .18 * lips
    z += .022 * lips * noise(.094, .37)

    # A few days' stubble. Leave rubbed bald spots and a clean lower lip.
    edge = 162.67 + .154 * u * u - 1.15 * ridge(u - 3.1, 1.) + .14 * warm
    beard = smooth(y, edge + 1.03, edge - 1.23) * smooth(y, 156.85, 159.81)
    beard = clip(beard + .83 * ellipse(1.3, 165.16, 1.28, .49), 0., 1.) * (1. - lips)
    whisker = smooth(noise(.047, .098), .35, 1.46)
    tint(beard * (.19 + .035 * blotch + .43 * whisker), (54, 36, 30))
    z += .026 * whisker * beard
    rough += .12 * beard
    # The temples are cropped close and the edge of the swept fringe
    # casts an uneven shadow over the right side of the forehead.
    hairline = 177.14 - .092 * (x + 1.1) ** 2 + .12 * warm
    shade = smooth(y, hairline - .22, hairline + 2.03)
    shade *= smooth(u, 9.46, 7.88) * smooth(y, 173.65, 175.33)
    tint(.72 * shade, (62, 37, 26))
    tint(.28 * smooth(y, 177., 181.), (61, 41, 30))
    # A paler edge on the stretched lower lid and soft pink inside the ear.
    tint(.34 * ridge(lid + .585 * bell, .084) * eye, (198, 116, 88))
    tint(.47 * ellipse(9.45, 169.95, .91, 1.43), (126, 58, 44))
    return rgb, z, rough


def main():
    rgb, z, rough = paint()
    dy, dx = np.gradient(z, HEIGHT / (H * SS), WIDTH / (W * SS))
    length = sqrt(1 + dx * dx + dy * dy)
    data = np.stack((.5 - .5 * dx / length, .5 - .5 * dy / length, clip(rough, .28, .94)), axis=2)
    OUT.mkdir(parents=True, exist_ok=True)
    for kind, a in [('color', rgb), ('shape', data * 255)]:
        small = a.reshape(H, SS, W, SS, 3).mean(axis=(1, 3))
        path = OUT / f"portrait-{kind}.webp"
        Image.fromarray(clip(np.rint(small), 0, 255).astype('uint8')).save(path, quality=92, method=6)
        print(path.name, path.stat().st_size, 'bytes')


if __name__ == "__main__":
    main()
