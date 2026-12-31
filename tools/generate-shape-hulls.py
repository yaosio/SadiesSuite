#!/usr/bin/env python3
"""Maintainer-only canonical hull generation (numpy, scipy; no runtime dependency)."""
import json
import sys
from pathlib import Path

import numpy as np
from scipy.spatial import ConvexHull

shapes = json.load(sys.stdin)
out = {}
for name, points in shapes.items():
    # Seven decimals merge duplicates at UV seams. Recalculate from float32
    # coordinates, matching the renderer's actual vertex attribute precision.
    p = np.unique(np.round(np.array(points), 7), axis=0)
    hull = ConvexHull(p)
    verts = p[hull.vertices].astype(np.float32).astype(float)
    hull = ConvexHull(verts)
    planes = []
    keys = set()
    for equation in hull.equations:
        normal, distance = equation[:3], -equation[3]
        key = tuple(np.round([*normal, distance], 6))
        if key not in keys:
            keys.add(key)
            planes.append([*normal, distance])
    triangles = []
    if name in ("sphere", "wedge", "pyramid", "panel") or name.startswith("block"):
        # Orient every hull triangle outward. These shapes have tiny inward
        # triangulation dents in the source recipe, so use convex hull faces
        # in the renderer itself, not only in the model.
        for tri, equation in zip(hull.simplices, hull.equations):
            a, b, c = verts[tri]
            if np.dot(np.cross(b - a, c - a), equation[:3]) < 0:
                tri = tri[[0, 2, 1]]
            triangles.extend(map(int, tri))
    out[name] = {
        "vertices": np.round(verts, 8).tolist(),
        "planes": np.round(planes, 8).tolist(),
    }
    if triangles:
        out[name]["triangles"] = triangles
    print(name, len(verts), len(planes), len(triangles) // 3)

path = Path(__file__).resolve().parents[1] / "packages" / "model" / "shape-hulls.js"
with path.open("w") as f:
    f.write("// Canonical convex boundary generated from the actual normalized primitive vertices.\n")
    f.write("// Verified against renderer triangles and surface planes by tests/shape-containment.test.mjs.\n")
    f.write("// Regenerate: node tools/generate-shape-hulls.mjs (optional Python numpy/scipy).\n")
    f.write("export const SHAPE_HULLS = Object.freeze({\n")
    for name, shape in out.items():
        f.write(" " + name + ":{\n")
        for key, value in shape.items():
            f.write("  " + key + ":[")
            if key == "triangles":
                f.write(",".join(map(str, value)))
            else:
                f.write("\n   " + ",\n   ".join(json.dumps(row, separators=(",", ":")) for row in value) + "\n  ")
            f.write("],\n")
        f.write(" },\n")
    f.write("});\n")
    f.write("\n// Shared geometry cannot be mutated by editors or renderer adapters.\n")
    f.write("for(const shape of Object.values(SHAPE_HULLS)){\n")
    f.write(" for(const key of ['vertices','planes']){for(const row of shape[key])Object.freeze(row);Object.freeze(shape[key]);}\n")
    f.write(" if(shape.triangles)Object.freeze(shape.triangles);Object.freeze(shape);\n")
    f.write("}\n")
