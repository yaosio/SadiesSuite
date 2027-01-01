# Storybook catalog remake

**Goal.** A coherent, soft and cuddly, delicious-looking collection for Little Town and eventually Clubhouse. The catalog currently has 92 entries. Work in small review batches; do not replace accepted production assets until the art, placement semantics and physical A36 performance are reviewed. No end-user modeling interface is required. The original Clubhouse repository is out of scope.

## Current review

- Approved batch 01, cozy interiors: sofa, coffee table, lamp, bookcase, cushion, book. Source `content/storybook-assets/make-furniture.py`, shared authoring `sculta_components.py`; six separately importable GLB masters. `batch-01.json` records semantic attachment spots matching the existing catalog. Reviewed by owner; physical A36 performance verified for original geometry.
- Approved batch 02, bedroom and playroom: bed, nightstand, toy chest, play mat, stacking toy, rocket. Source `make-bedroom.py`, six new portable masters and `batch-02.json` catalog spots; room composition reuses lamp and book. `review-scenes.json` declares gallery groups and benchmark fixtures. Owner approved; actual A36 tested all six stages at ~120 Hz adaptive median display cadence.
- Batch 03, kitchen: cabinet, fridge, basin, faucet, cooktop, toaster. Source `make-kitchen.py`, six portable masters and `batch-03.json`. Real hollow basin and toaster slots; actual GLB ray intersections verify cavity depth and faucet fit. `kitchen.json` demonstrates existing countertop placement and reuses a book. Review before advancing.
- Existing storybook exterior hero art is approved aesthetically, but must be matched to catalog footprints and dynamic shell constraints before replacing runtime assets. Botanical art already has high-detail portable source: review the style/size/LOD rather than blindly remaking approved quality.
- Later batches: remaining kitchen props (sink, tap, compact sink, stool and crockery); bathroom; dining/cafe/classroom; small props; paths and streets; nature and outdoor props; race and civic decorations. This covers the remaining catalog; prioritize items the room generator actually uses.

## Asset contract

Master is a named, portable, watertight Sculta GLB, meters, Y up (Sculta Z up transformed at export), floor at zero, front +Z. Keep old catalog footprint, height limit, attachment positions and allowed prop types. Do not embed books/cups into furniture merely to decorate it; the arrangement contains separately reusable assets. Where the old asset is awkward, propose semantic changes separately rather than quietly shifting floor area or overlaps.

Build each hero from reusable parts. Common `Scene`, `round_box`, `pillow`, `rounded_rect`, turned foot, piped cream, bookbinding, arch, appliqué, ring, rounded ceramic loft and raised handle components are in `content/storybook-assets/sculta_components.py`. The existing hero generator uses the same primitive authoring API; its recipes reproduce byte-for-byte. Future batches should extend these shared component functions only when a genuine new shape is needed. Material/geometry data are separate from placements, and exact shared meshes deduplicate in the hierarchy compiler. Repeated stock parts use explicit Sculta local prototypes and instanced poses, not baked world vertices. The bun foot is byte-identical across sofa, bookcase, bed, nightstand, toy chest and kitchen cabinet; three rocket fins share one local source.

Every batch gets silhouette, close-up and rear review, strict solid export, independent Blender import, actual geometry bounds/spot tests, and an A36 stress fixture. Budget for measured screen-space quality, not a fixed polygon count alone. Batch 01 masters each <4,000 triangles; the room fixture contains 9 independent objects (6 types), 15,280 exact triangles per room and 1,706 root proxy triangles. The wide conceptual 169-room view contains 1,521 objects; 2,582,320 exact vs 288,314 root-proxy triangles before frustum culling. The A36 measured the original batch at ~120 Hz median display cadence in all six adaptive stages: wide 4→1 ms CPU, 45 m 8→1 ms, close 2→2 ms (full detail). Batch 02 comparison combines living and bedroom fixtures: 121 suites × 17 independently placed objects = 2,057 objects of 12 distinct master types, 33,484 exact vs 3,072 root-proxy triangles per suite (4,051,564 vs 371,712 for 121). A36: adaptive median cadence 8.34 ms at every stage; 130 m full 66.62 ms vs adaptive 8.34 ms; tracked geometry 512,682→52,056 bytes. Batch 03 combines all three fixtures: 81 × 25 objects = 2,025 placements of 18 distinct master types, 45,228 exact vs 3,018 root-proxy triangles per home (3,663,468 vs 244,458 at all 81). Actual A36 revision timing pending. These are repeated furnished fixtures, not an independent arbitrary world renderer.

Gallery: `apps/workshop/greenhouse-lab.html?asset=cozy-room` `?asset=cozy-bedroom`, and `?asset=cozy-kitchen`, with individual asset picker and room-scale/close inspection. Benchmark: `apps/workshop/hierarchy-lab.html?room=1` (living) `?room=bedroom` (two rooms), and `?room=kitchen` (three rooms); download matched adaptive/full report. Both are independent visual review experiments, not changes to production Little Town saves/room generation.

Rebuild with Sculta 0.6.0:
```sh
python3 content/storybook-assets/make-furniture.py /tmp/furniture
for f in /tmp/furniture/*.sculta; do
  npx --yes sculta-3d@0.6.0 eval --scene --out "content/storybook-assets/masters/$(basename "$f" .sculta).glb" "$f"
done
node tools/build-geometry-hierarchy.mjs --room
python3 content/storybook-assets/make-bedroom.py /tmp/bedroom
for f in /tmp/bedroom/*.sculta; do
  npx --yes sculta-3d@0.6.0 eval --scene --out "content/storybook-assets/masters/$(basename "$f" .sculta).glb" "$f"
done
node tools/build-geometry-hierarchy.mjs --room=bedroom
python3 content/storybook-assets/make-kitchen.py /tmp/kitchen
for f in /tmp/kitchen/*.sculta; do
  npx --yes sculta-3d@0.6.0 eval --scene --out "content/storybook-assets/masters/$(basename "$f" .sculta).glb" "$f"
done
node tools/build-geometry-hierarchy.mjs --room=kitchen
node --test tests/storybook-furniture.test.mjs
```
