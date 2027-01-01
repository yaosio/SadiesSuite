# Experimental persistent object cover

The original district hierarchy is still the default. Its global resident cut can visibly reduce a previously loaded object's geometry when unrelated newly visible leaves are missing. Mathematical per-node object coverage (at least one source triangle) is not a recognizable silhouette guarantee. An independent per-owner hierarchy-cut experiment did not improve actual transition pixels, so it was discarded.

## Experiment

- `hierarchy-lab.html?room=orchard-pond&object-cover=1&fixed=1` uses independent per-object LODs. Add `&object-mask=1` for masked coarse-cover batching. Other fixtures/default rendering are unchanged. The original full district remains mounted only as a far proxy and static shadow caster, not as a near fallback.
- `tools/build-object-cover.mjs --scene=orchard-pond` compiles each of the 92 authored local masters once into low, medium and exact attributed geometry. No simplification can substitute or erase an entire different object. Repeated placements preserve the same asset ID and authored transform. The coarse cover is persistent: 531,690 bytes decoded, 311,018 compressed, 28,775 distinct-source triangles. Shared exact meshes are 4,752,054 bytes / 287,357 triangles; 29 gzip pages in all, keyed by source digest. `--check` reproduces and compares every byte. No new art.
- Each object uses its own projected error and hysteresis, independent of the number of newly visible districts. Visible target pages are bounded to six active requests; obsolete work cancels. Before an exact or medium replacement arrives, that same object has a complete lower representation (or its still-resident finer one when coarsening). Every visible object appears exactly once. Inactive detail uses the existing 768 KiB warm allowance, compressed cache ≤1 MiB, adaptive source budget 4 MiB + warm; explicit full detail can exceed the adaptive budget. Near objects are independently frustum culled. At map distance the existing far proxy is rendered instead; the persistent cover remains available for immediate return.
- Masked mode assembles immutable spatial shards of each independently simplified low mesh, preserving quantized attributes and placement identity; it releases individual low mesh copies. Each vertex refers to its placement-pose texels, and a per-district/placement R8 mask hides the low representation precisely when the corresponding object is culled or replaced. District instances share the shards. No geometry reconstruction during zoom. Medium/exact still use individual shared asset instance batches. The mask reduces draw overhead but submits some clipped low triangles; both logical and actual submitted triangle counters are reported.

## Measured evidence (local software Chromium, portrait 378×673 CSS, not A36)

Cold close then rapid 5/8/12/17/25 m outward zoom, 300 ms synthetic per-detail response delay. Actual nonblank first-frame RGB error relative to each renderer's own matched settled view, mean absolute channel difference:

| | District hierarchy | Object cover | Masked object cover |
|---|---:|---:|---:|
| Edge | 2.738 | .430 | .335 |
| Center | 2.850 | .285 | .218 |
| Edge pixels with any RGB delta >32 | 4.38% | .615% | .493% |
| Center pixels with any RGB delta >32 | 3.92% | .256% | .203% |
| Peak decoded source in replay | 4.13 MB | 2.02 MB | 2.34 MB |

Asynchronous packet timing differs; this measures visual discontinuity, not frame rate or identical settled proxy geometry between approaches. Draw count object cover → masked at 5/8/12/17/25 m was 33/56/80/94/94 → 21/27/33/27/23 including one then-empty static caster submission. Mean software renderer submission 15.44→3.10 ms in that replay; selection 8.20→13.16 ms (two early masked frames 27.9–31.8 ms). Since fixed same-pose mask parity and orbit test have identical logical triangle counts and visible-object IDs, the draw/work tradeoff is attributable to batching: 17 m 90,045→105,644 submitted triangles and 94→26 calls; 25 m 156,057→186,797 and 94→23 calls. 8 m 49,843→66,624 / 56→30. Steady software submit median at 17 m 1.9→1.6 ms and 25 m 2→.8 ms, but 8 m regressed 1.2→5.3 in that sequential run; 8/17 total CPU also regressed. Do not claim universal speedup. Physical A36 A/B is required before considering a default change.

The same-pose masked versus separate-object raster is pixel-identical at 3, 8 and 130 m; at 17 m only 10 and 25 m only 57 of 463,080 pixels differed (mean channel delta <.0002). The exact source oracle independently reconstructs every original GLB's attributed oriented triangles and compares packed positions, normals, colors and indices. Both renderers retain the same object-level LOD and placement, not merely matching triangle counts. 

Verification:
- `node --test tests/object-cover.test.mjs` (every exact original GLB triangle, all levels' nondegenerate geometry and source ranges, 92 types and 145 placements).
- `node tools/build-object-cover.mjs --scene=orchard-pond --check`.
- `node tools/object-cover-browser.mjs --scene=orchard-pond --object-mask` (real rapid first/transient frame captures, edge/center error, visible object counts, bounded warm/packed).
- `node tools/object-cover-mask-browser.mjs` (actual same-pose pixel parity and orbit CPU, logical vs submitted triangles).
- The hierarchy lab benchmark downloads the object-cover flag, object level populations, mask draw/geometry counts and actual submitted triangles for phone comparison. This remains an experimental entire renderer, not a promise that the production town or A36 is faster.
