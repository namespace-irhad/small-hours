"""Anatomical palm and fingertip sculpt on the original UV islands.

Run 'python3 art/character/palms.py' after npm ci. An optional
'--sculpt /tmp/finger-study.ply' emits the right hand in metres. The left
hand uses the mirrored islands with its own bake. Give '--other path.ply'
to write that sculpt too. The UV frames stay square in the shader.

Work in millimetres. The main axes are along the palm, towards the thumb
and out through the back of the hand. Each phalanx gets a local frame.
The two hand meshes and their contact weights come from the original
MakeHuman-derived hands.glb.gz, see CREDITS.md. No new scan or photo.
"""
import argparse
import json
from pathlib import Path
from subprocess import check_output

import numpy as np
from numpy import abs, clip, exp, pi, sin, cos, sqrt
from scipy.ndimage import distance_transform_edt, map_coordinates
from PIL import Image

from linen import OUT, mix, smooth, ridge


def unit(d):
    return d / np.linalg.norm(d, axis=-1, keepdims=True).clip(1e-9)


def dot(x, y):
    return np.einsum('...i,...i->...', x, y)


def cast(points, uv, triangles, size):
    """Cast texel centres onto the high resolution surface, preserving seams."""
    tri = np.full((size, size), -1, 'i')
    st = np.zeros((size, size, 2), 'f')
    inverse = np.zeros(len(triangles), 'f')
    uv = uv * size - .5
    p, q, r = points[triangles].transpose(1, 0, 2)
    a, b, c = uv[triangles].transpose(1, 0, 2)
    du, dv = b - a, c - a
    det = du[:, 0] * dv[:, 1] - du[:, 1] * dv[:, 0]
    # Three obtains a cotangent frame by screen space derivatives. Both
    # cotangents are divided by their maximum length there. Restore this
    # common factor in the tangent slopes to give a mm-correct bake.
    hu = (q - p) * dv[:, 1:2] - (r - p) * du[:, 1:2]
    hv = (r - p) * du[:, :1] - (q - p) * dv[:, :1]
    area = np.linalg.norm(np.cross(q - p, r - p), axis=1)
    inverse[:] = np.maximum(np.linalg.norm(hu, axis=1), np.linalg.norm(hv, axis=1)) / area.clip(1e-9)
    box = np.stack([a, b, c])
    lo = np.ceil(box.min(0)).astype(int).clip(0, size)
    hi = (np.floor(box.max(0)).astype(int) + 1).clip(0, size)
    for i in np.where((p[:, 0] > 0) & (abs(det) > 1e-6))[0]:
        x0, y0 = lo[i]
        x1, y1 = hi[i]
        x = np.arange(x0, x1, dtype='f') - a[i, 0]
        y = np.arange(y0, y1, dtype='f')[:, None] - a[i, 1]
        s = (x * dv[i, 1] - y * dv[i, 0]) / det[i]
        t = (y * du[i, 0] - x * du[i, 1]) / det[i]
        inside = (s >= -1e-5) & (t >= -1e-5) & (s+t <= 1.00001)
        tri[y0:y1, x0:x1][inside] = i
        coord = st[y0:y1, x0:x1]
        coord[..., 0][inside] = s[inside]
        coord[..., 1][inside] = t[inside]
    mask = tri >= 0
    s, t = st[mask].T
    ids = triangles[tri[mask]]

    def interpolate(attr):
        return np.einsum('vi,vij->vj', np.stack((1-s-t, s, t), axis=1), attr[ids])

    return mask, interpolate, inverse[tri[mask]]


class Palm:
    def __init__(self, width, samples):
        self.width, self.samples = width, samples
        source = Path(__file__).with_name('hand-source.mjs')
        data = json.loads(check_output(['node', source]))
        to_array = lambda name: np.asarray(data[name], 'f')
        self.hand = data['hand']
        self.bones = {n: np.asarray(p, 'f')*1000 for n, p in data['bones']}
        points = to_array('position') * 1000
        triangles = np.array(data['index'], 'i').reshape(-1, 3)
        self.mask, sample, self.inverse = cast(points, to_array('uv'), triangles, width*samples)
        self.p = sample(points)
        self.n = unit(sample(to_array('normal')))
        ids = np.array(data["skinIndex"], "i")
        groups = np.array([int(name[1]) if name.startswith("f") and name[1].isdigit() else 0
                           for name, _ in data["bones"]])
        weights = np.eye(6, dtype="f")[groups[ids]]
        self.weights = sample(np.einsum("vij,vi->vj", weights, to_array("skinWeight")))
        self.left = False
        self.xyz = np.stack([np.asarray(self.hand[a], 'f') for a in ['side', 'forward', 'down']])
        self.xyz[2] *= -1
        self.X, self.Y, self.Z = self.local(self.p).T
        self.top = dot(self.n, self.xyz[2])

    def local(self, p):
        return np.einsum('...i,ji->...j', p - self.bones['hand_R'], self.xyz)

    def weather(self, pitch, stretch=1):
        # Object-space pores cross UV cuts. Repeat only the noise field.
        w = 49
        grid = self.rng.standard_normal((w, w, w), dtype='f')
        return map_coordinates(grid, (self.X/pitch, self.Y/(pitch*stretch), self.Z/pitch),
                               order=1, mode='grid-wrap')

    def tint(self, amount, rgb, sel=None):
        a = clip(amount, 0, 1)
        if sel is None:
            self.paint += (np.array(rgb, 'f') + self.grain[:, None] - self.paint) * a[:, None]
        else:
            self.paint[sel] += (np.array(rgb, 'f') + self.grain[sel, None] - self.paint[sel]) * a[:, None]

    def base(self):
        x, y, z = self.X, self.Y, self.Z
        self.mole = self.weather(.116)
        self.speck = self.weather(.064)
        self.stain = self.weather(.69)
        self.blot = self.weather(2.6)
        self.grain = (2.3 * self.mole + 2.2 * self.speck + 4.4 * self.stain +
                      6.8 * self.blot + 3.7 * self.weather(.24))
        self.paint = np.asarray([180, 116, 84], 'f') + self.grain[:, None]
        self.h = .006 * self.speck + .007 * self.stain - .015 * clip(self.mole-.19, 0, 2)
        self.rough = .661 + .025 * self.speck + .033 * self.stain
        self.thin = .13 + .37 * smooth(y, 8, 21)
        self.tint(.65 * smooth(self.top, .03, -.6), (209, 140, 103))
        self.tint(.27 * smooth(z, 1.5, -.68) * smooth(y, -2, -8), (136, 85, 63))
        self.tint(.69 * smooth(y, 13, -3) * smooth(self.top, -.2, .8), (167, 107, 78))
        # A worn spot, sun mottling and the cool side of the wrist.
        self.tint(.25 * smooth(x, -2, -6), (128, 89, 70))
        self.tint(.60 * smooth(self.mole + .29*self.stain, 1.27, 1.78), (92, 53, 33))
        self.tint(.49 * smooth(self.speck - self.blot * .49, 1.36, 2), (213, 159, 103))
        self.tint(.46 * ridge(y + 1.8 + .19*x, .79), (212, 165, 127))

    def palm(self):
        x, y = self.X, self.Y
        back = smooth(self.top, -.02, .58)
        palm = smooth(-self.top, -.02, .55)
        t = smooth(y, -1.7, 14)
        # Extensor tendons run in shallow channels into the MCP knuckles.
        for d in range(2, 6):
            cx, cy, _ = self.local(self.bones[f'f{d}1_R'])
            edge = x - mix(.48 * cx + .46, cx, t) + .14 * sin(y*.44 + d)
            # A pair of adjacent extensor tendons run close at the wrist.
            # Let them disappear below it and merge into the higher knuckle.
            along = smooth(y, -1.2 + .66*sin(d), 3.8) * smooth(y, cy+.32, cy-2)
            broad = back * ridge(edge, .73) * along
            deep = back * ridge(abs(edge) - .92, .48) * along
            self.h += .076*broad - .019*deep
            self.tint(.175*broad, (201, 140, 102))
            self.tint(.125*deep, (122, 77, 59))
            knuckle = back * ridge(y-cy, 1.49) * ridge(x-cx, 1.43)
            self.tint(.64*knuckle, (181, 73, 52))
            self.tint(.43*knuckle*ridge(y-cy-.26, .71), (230, 152, 109))
            self.h += .117 * knuckle
            self.rough -= .068 * knuckle
        # Interrupted shallow veins, below the surface as they approach
        # the metacarpals. Two different patterns for the two hands.
        network = [(-1.41, -.04, -14, 6.8), (-1.97, -.37, 3, 10), (1.6, .09, -8, 11)]
        if self.left:
            network = [(1.1, -.05, -10, 5.8), (2, .23, -7, 11), (-1.1, .24, -5, 8)]
        for a, b, u, v in network:
            d = x - a - b*y - .52*sin(y*.54+a) - .13*sin(y*1.4-a) - .045*self.stain
            mask = back * smooth(y, u, u+3) * smooth(y, v, v-4)
            mask *= .74 + .26 * sin(y*.71 + a)
            self.h += .044 * ridge(d, .37) * mask
            self.tint(.22*ridge(d, .49)*mask, (62, 96, 86))
            self.tint(.114*ridge(d+.23, .22)*mask, (185, 141, 102))
        # Distal and proximal palmar lines, thenar fold and wrist creases.
        for c, line, width in [
            (palm, y-11.3 - .41*x + .035*x*x, .123),
            (palm, y-8.8 - .54*x - .017*x*x, .117),
            (palm*smooth(y, -1, 2)*smooth(y, 12, 8), x-1.1-.105*(y-4.3)**2, .14),
            (.36 + .62*palm, y-.22+.078*x+.052*x*x, .19),
            (.33 + .61*palm, y+1.22-.12*x+.031*x*x, .13),
            (.26 + .46*palm, y+2.57-.19*x+.036*x*x, .157),
        ]:
            w = line + .048*self.stain
            cut = ridge(w, width) * c
            rise = ridge(w-.23, width) * c
            self.h += .048 * rise - .092*cut
            self.tint(.63*cut, (92, 47, 35))
            self.tint(.43*rise, (230, 170, 119))
        # The thickened skin on the heel of the left hand comes from
        # steadying the strap. On the other hand an old healed cut and
        # a dusting of flour sit behind the second knuckle.
        if self.left:
            sore = ridge(x-1.9, 2.7) * ridge(y-4.2, 3.1) * palm
            self.tint(.77*sore, (205, 146, 89))
            self.rough -= .139*sore
            line = y - 6.1 + .41*x + .18*sin(2*x)
            strap = ridge(line+.12*self.stain, 1.4)*palm
            self.tint(.52*strap, (155, 80, 53))
            self.h += .067*strap - .041*ridge(line+.02*self.speck, .13)*palm
            spot = sqrt((x+.47)**2 + (y-7.7)**2*.58) + .071*self.stain
            self.tint(.55*ridge(spot-1.1, .28)*back, (138, 75, 52))
            self.tint(.53*ridge(spot, .96)*back, (213, 145, 96))
            self.rough += .064*ridge(spot, 1.35)*back
        else:
            line = y - 8.34 + .57*x + .16*sin(2*x) + .044*self.stain
            scar = ridge(x+2.1, 2.08) * back
            self.tint(.46 * scar * ridge(line, .41), (129, 51, 40))
            self.tint(.9 * scar * ridge(line, .146), (228, 175, 139))
            self.h += .052 * scar * ridge(line, .169)
            self.rough -= .14 * scar * ridge(line, .16)
            dust = ridge(x-3.6-.43*self.blot, 1.47)*ridge(y-9+.28*self.blot, 3.15)*back
            flour = smooth(self.mole + .64*self.stain, .08, .63) * dust
            self.tint(.53*flour, (219, 201, 165))
            self.rough += .146*flour

    def finger(self, d):
        r = self.hand['curl'][str(d)]
        bones = [self.bones[f'f{d}{j}_R'] for j in (1, 2, 3)]
        tip = np.asarray(r['tip'], 'f')*1000
        axis = np.asarray(r['axis'], 'f')
        sel = np.flatnonzero(self.weights[:, d] > .004)
        weight = smooth(self.weights[sel, d], .004, .84)
        points = self.p[sel]
        grit, blot = self.mole[sel], self.stain[sel]
        grain = self.speck[sel]

        def tint(alpha, rgb):
            self.tint(weight * alpha, rgb, sel)

        along = unit(tip - bones[0])
        u = dot(points - bones[0], along)
        distance = dot(tip - bones[0], along)
        worn = smooth(u, .32*distance, distance)
        tint(.58 * worn, (137, 77, 51))
        self.thin[sel] = mix(self.thin[sel], .42 + .36*worn, weight)
        # The flexing skin bunches on the inside. Across each dorsal joint
        # two fine wrinkles bow over the raised knuckle.
        for j, bone in enumerate(bones):
            toward = unit((tip if j == 2 else bones[j+1]) - bone)
            out = unit(-np.cross(axis, toward))
            radial = np.cross(out, toward)
            x, y = dot(points-bone, radial), dot(points-bone, toward)
            top = dot(self.n[sel], out)
            back = smooth(top, -.04, .64)
            pad = smooth(-top, .08, .77)
            rim = (1-back)*(1-pad)
            size = [1.46, 1.16, .93][j] * (1.17 if d == 1 else .88 if d == 5 else 1)
            roundel = ridge(y, size)
            tint(.60 * roundel * back, (182, 84, 57))
            tint(.32 * roundel * rim, (113, 64, 39))
            tint(.55 * pad, (213, 136, 91))
            self.h[sel] += weight * .071 * roundel * back
            self.rough[sel] -= weight * .094 * roundel * back
            w = .042*grit + .071*blot
            for i, yy in enumerate([-.61, -.21, .15, .54]):
                pinch = y + w - yy * size + (.13 - .072*i) * x*x + .045*sin(x*5+d)
                span = [1., .79, .75, .58][i] * size
                crease = ridge(pinch, .082 + .014*(j==1)) * ridge(x, span) * back
                rise = ridge(pinch+.107, .096) * ridge(x, span) * back
                self.h[sel] += weight * (.028*rise - .056*crease)
                tint(.59*crease, (82, 44, 28))
                tint(.41*rise, (221, 146, 96))
            for i in range(2):
                valley = y + .028*grit + .031*blot + .12*x*x + (.54-.37*i) * x - .44*i
                fold = ridge(valley, .109) * pad
                self.h[sel] -= weight * .064*fold
                tint(.67 * fold, (87, 44, 34))

        # Index cutter, middle and ring take the worst of the grime.
        # Small discrepancies follow the chipped shape of each physical tip.
        width, end, length, centre = [
            (1.00, 5.02, 2.68, -.48), (.88, 4.23, 2.22, -.13),
            (.93, 4.39, 2.32, .11), (.88, 4.29, 2.18, -.09),
            (.76, 3.23, 1.87, -.12),
        ][d-1]
        X = (x - centre - (.025*d-.065)*(y-end)) / width
        Y = (y - end) / length
        nail = smooth(top, .04, .42)
        split = .163*ridge(X-.42, .137) if d == 2 and not self.left else .036*cos(6.2*X+d)
        if self.left and d == 1:
            split += .101*ridge(X+.32, .22)
        edge = Y + .116*X**2 + .015*blot + split + (.045*sin(3*d) if self.left else 0)
        root = -Y - 1 + .12*X**2 + .023*blot
        side = abs(X) - .97 + .55*(Y+.59)**2 + .026*blot
        # Round the bottom corners of the nail.
        shape = np.maximum.reduce((root*length, side*width, edge*length))
        corner = sqrt(np.maximum(0, root*length+.27)**2 +
                      np.maximum(0, side*width+.27)**2)-.27
        shape = np.maximum(shape, corner)
        bed = smooth(shape, .044, -.055) * nail
        border = ridge(shape-.036, .125) * nail
        rim = ridge(shape-.164, .103) * nail
        ash = smooth(Y+.078*blot+.042*grit, -1.55, -.4) * (.7+.3*rim)
        tint(.72*ash*(.28+.48*rim+.24*smooth(grit, -.3, .3)), (74, 52, 31))
        tint(.85*border, (85, 43, 27))
        tint(.58*rim, (194, 112, 82))
        tint(.96*bed, (171, 116, 89))
        # Light enters at the root. Have the grime travel up the two
        # sides unevenly and keep it out of the raised centre.
        fleck = smooth(grit - .37*blot, -.75, .94)
        corner = smooth(abs(X)+.058*grit, .63, .94) * smooth(Y, -1.07, -.33)
        tint(.48*corner*(.56+.44*fleck)*bed, (72, 47, 29))
        self.h[sel] += weight * (.084*bed - .104*border + .057*rim)
        self.rough[sel] = mix(self.rough[sel], .377 + .023*grain, bed*weight)
        self.thin[sel] *= 1 - .39*bed*weight
        moon = bed * smooth(-Y-.185*X*X, .61, .77)
        tint(.61*moon, (209, 153, 125))
        tint(.29*ridge(X-.19, .42)*bed, (228, 174, 133))
        self.h[sel] += weight * .011*sin(23*X + .38*blot)*bed
        smear = [.8,1.0,.93,.69,.67][d-1] * (.93 if self.left else 1)
        dirt = bed * smooth(edge+.046*grit, -.34, -.116)
        tip_edge = bed * smooth(edge+.012*grit, -.119, -.063)
        tint(smear*(.71+.29*fleck)*dirt, (63, 43, 31))
        tint(.87*tip_edge, (215, 182, 138))
        # Pads: concentric ridges, flattened by use around the thumb.
        lengthwise = (Y+.59)*3
        arc = sqrt((x-.16)**2 + lengthwise**2)
        loops = sin(arc*39 + 1.5*sin(Y*4.2+d) + .42*grain)
        m = smooth(Y, -1.23, -.66) * pad
        self.h[sel] += weight * m * .0068 * loops
        self.rough[sel] -= weight * m * (.13-.06*loops)
        tint(m*(.23+.14*loops), (150, 87, 54))

    def paint_skin(self, left=False):
        self.left = left
        self.rng = np.random.default_rng(8465 if left else 1271)
        self.base()
        self.palm()
        for d in range(1, 6):
            self.finger(d)

    def sculpt(self, file):
        """Write a welded fine mesh per UV island. Skip empty gutters."""
        points = (self.p + self.h[:, None]*self.n) * .001
        shape = self.mask.shape
        lookup = np.full(shape, -1, 'i')
        lookup[self.mask] = np.arange(len(points), dtype='i')
        a = lookup[:-1, :-1]
        b = lookup[1:, :-1]
        c = lookup[:-1, 1:]
        d = lookup[1:, 1:]
        groups = []
        for triplet in [(a,b,c), (b,d,c)]:
            valid = np.minimum.reduce(triplet) >= 0
            tri = np.stack([k[valid] for k in triplet], axis=1)
            p, q, r = (points[tri[:,j]] for j in range(3))
            area = np.cross(q-p, r-p)
            valid = (np.linalg.norm(q-p, axis=1) < .00068) & (np.linalg.norm(r-p, axis=1) < .00068)
            reverse = dot(area, self.n[tri[:,0]]) < 0
            tri[reverse] = tri[reverse, ::-1]
            groups.append(tri[valid])
        tri = np.concatenate(groups)
        if self.left:
            points[:, 0] *= -1
            tri = tri[:, ::-1]
        print("Sculpt", len(points), "vertices", len(tri), "triangles", file)
        with file.open('wb') as f:
            f.write(('ply\nformat binary_little_endian 1.0\n'
                     f'element vertex {len(points)}\nproperty float x\nproperty float y\nproperty float z\n'
                     'property uchar red\nproperty uchar green\nproperty uchar blue\n'
                     f'element face {len(tri)}\nproperty list uchar int vertex_indices\nend_header\n').encode())
            pos = np.empty(len(points), dtype=[('p','<f4',3), ('rgb','u1',3)])
            pos['p'] = points
            pos['rgb'] = clip(self.paint,0,255).astype('uint8')
            pos.tofile(f)
            fs = np.empty(len(tri), dtype=[('n','u1'), ('idx','<i4',3)])
            fs['n'] = 3
            fs['idx'] = tri
            fs.tofile(f)

    def bake(self):
        """Bake tangent slopes, microscopic roughness and thinness."""
        n = self.width
        ss = self.samples
        nearest = distance_transform_edt(~self.mask, return_distances=False, return_indices=True)
        def field(signal):
            box = np.empty(self.mask.shape, 'f')
            box[self.mask] = signal
            return box[tuple(nearest)]

        def average(y):
            return y.reshape(n, ss, n, ss).mean((1,3))

        gy, gx = np.gradient(field(self.h))
        k = np.minimum(165, field(self.inverse))
        x, y = -gx*k, -gy*k
        inv = 1 / sqrt(1 + x*x + y*y)
        nx, ny, nz = average(x*inv), average(y*inv), average(inv)
        lost = clip(1-sqrt(nx*nx+ny*ny+nz*nz), 0, .42)
        roughness = sqrt(clip(average(field(self.rough**2)) + .51*lost, .112, .975))
        thin = np.round(average(field(self.thin))*31) / 31
        surface = np.stack([.5+.5*nx, .5+.5*ny, roughness, thin], axis=-1)*255
        paint = np.stack([average(field(column)) for column in self.paint.T], axis=-1)
        # Only a narrow bleed is needed for mip filtering.
        mask = average(self.mask) > .01
        distance = distance_transform_edt(~mask)
        paint[distance>14] = [170,110,80]
        surface[distance>14] = [128,128,166,34]
        return paint, surface


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--sculpt', type=Path)
    parser.add_argument('--out', type=Path, default=OUT)
    parser.add_argument('--other', type=Path)
    parser.add_argument('--width', type=int, default=768, help="Width per hand")
    args = parser.parse_args()
    hand = Palm(args.width, 3)
    hand.paint_skin()
    if args.sculpt:
        hand.sculpt(args.sculpt)
    right = hand.bake()
    hand.paint_skin(left=True)
    if args.other:
        hand.sculpt(args.other)
    left = hand.bake()
    for (kind, quality), l, r in zip([('color', 91), ('shape', 95)], left, right):
        data = np.concatenate([l, r], axis=1)
        path = args.out / f'palm-{kind}.webp'
        Image.fromarray(clip(np.rint(data),0,255).astype('uint8')).save(
            path, quality=quality, method=6, exact=True)
        print(path, path.stat().st_size, 'bytes')


if __name__ == '__main__':
    main()
