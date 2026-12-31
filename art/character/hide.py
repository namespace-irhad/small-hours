"""A tile of uncoloured, rubbed hide. Dye and dirt go on at the last."""
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import map_coordinates
from PIL import Image
from linen import ridge, smooth

ROOT = Path(__file__).resolve().parents[2] / "assets" / "character"
RES, SS, SIZE = 256, 4, 23.
N = RES * SS


def main():
    y, x = np.mgrid[:N, :N].astype("f") / N
    rng = np.random.default_rng(474)

    def noise(n, m=None):
        m = m or n
        g = rng.standard_normal((m, n), dtype="f")
        return map_coordinates(g, (y*m, x*n), order=1, mode="grid-wrap")

    # Press an irregular grain into the hide. The worn plates are smoother
    # and a little paler than the valleys between them.
    at = np.stack((x + .004 * noise(21), y + .003 * noise(17)), axis=2)
    plate = cKDTree(rng.random((2000, 2)), boxsize=1.)
    d = plate.query(at, 2)[0].astype('f')
    groove = ridge(d[:, :, 1] - d[:, :, 0], .0039)
    dent = ridge(d[:, :, 0], .0022)
    bend = ridge(noise(3, 21) + noise(55) * .019, .097) * smooth(noise(6), -.3, .8)
    fine = noise(321)
    mottled = noise(8)
    scuff = smooth(noise(14, 141), 1.26, 2.17)
    z = .019 * noise(37) + .006 * fine + .033 * mottled - .017 * groove - .042 * dent - .066 * bend
    intensity = 215 + 12 * mottled - 22 * groove + 12 * fine - 43 * dent - 32 * bend + 37 * scuff
    pigment = intensity[:, :, None] * np.array([1., .982, .956], dtype='f')
    r = .61 + .08 * groove + .096 * bend + .17 * dent + .042 * fine + .17 * scuff + .068 * noise(4)
    step = SIZE / N
    dx = (np.roll(z, -1, axis=1) - np.roll(z, 1, axis=1)) / (2 * step)
    dy = (np.roll(z, -1, axis=0) - np.roll(z, 1, axis=0)) / (2 * step)
    n = np.sqrt(1. + dx * dx + dy * dy)
    surface = np.stack((.5 - .5 * dx / n, .5 - .5 * dy / n, r), axis=2) * 255
    ROOT.mkdir(exist_ok=True, parents=True)
    for kind, a in [("color", pigment), ("shape", surface)]:
        baked = a.reshape(RES, SS, RES, SS, 3).mean(axis=(1, 3))
        path = ROOT / f"hide-{kind}.webp"
        Image.fromarray(np.clip(np.rint(baked), 0, 255).astype('uint8')).save(path, quality=88, method=6)
        print(path.name, path.stat().st_size, 'bytes')


if __name__ == "__main__":
    main()
