"""Rebuilds design-system/sign-wordpress.js: the official WordPress W and eight offsets of it.

Usage (from the repo root):
    python3 -m venv /tmp/ds-venv && /tmp/ds-venv/bin/pip install shapely svgpathtools
    /tmp/ds-venv/bin/python design-system/tools/sign-wordpress.py "$(npx -y -p simple-icons node -e "import('simple-icons').then(m=>process.stdout.write(m.siWordpress.path))")"
"""
import json
import math
import sys
from pathlib import Path

from shapely.geometry import Point, Polygon
from shapely.ops import unary_union
from svgpathtools import parse_path

path = parse_path(sys.argv[1])
polys = sorted(
    (Polygon([(p.real, p.imag) for p in (sp.point(i / 400) for i in range(401))]).buffer(0) for sp in path.continuous_subpaths()),
    key=lambda p: p.area,
)
# The logo draws the W as the inner disk (r 10.785) minus the four background pieces
w = Point(12, 12).buffer(10.785, quad_segs=64).difference(unary_union(polys[:-1])).buffer(-0.08).buffer(0.08)
if w.geom_type == 'MultiPolygon':
    w = max(w.geoms, key=lambda p: p.area)

minx, miny, maxx, maxy = w.bounds
cx, cy = (minx + maxx) / 2, (miny + maxy) / 2
k = 28 / max(maxx - minx, maxy - miny)  # the W about 28 px wide in a 64 px sign
rings = []
for j in range(9):
    m = j / 8
    g = w.buffer(0.35 + j * 1.0, quad_segs=16) if j else w
    if g.geom_type == 'MultiPolygon':
        g = max(g.geoms, key=lambda p: p.area)
    amp = 0.002 + m * m * 0.08
    points = []
    for x, y in g.simplify(0.06).exterior.coords:
        dx, dy = (x - cx) * k, (y - cy) * k
        t = math.atan2(dy, dx)
        wobble = 1 + amp * (math.sin(7 * t + 2 + m * 2) * 0.7 + math.sin(13 * t - 4 + m * 3) * 0.3)
        points.append(f'{32 + dx * wobble:.1f} {32 + dy * wobble:.1f}')
    rings.append('M' + 'L'.join(points) + 'Z')

out = Path(__file__).resolve().parent.parent / 'sign-wordpress.js'
out.write_text('// The official WordPress W (simple-icons path) and eight offsets of it, computed with Shapely: the first is the W itself\n'
               f'export const WORDPRESS = {json.dumps(rings)};\n')
print(f'wrote {out}')
