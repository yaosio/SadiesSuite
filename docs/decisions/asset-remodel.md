# Storybook catalog remake

**Goal.** A coherent, soft and cuddly, delicious-looking collection for Little Town and eventually Clubhouse. The catalog currently has 92 entries. Work in small review batches; do not replace accepted production assets until the art, placement semantics and physical A36 performance are reviewed. No end-user modeling interface is required. The original Clubhouse repository is out of scope.

## Current review

- Approved batch 01, cozy interiors: sofa, coffee table, lamp, bookcase, cushion, book. Source `content/storybook-assets/make-furniture.py`, shared authoring `sculta_components.py`; six separately importable GLB masters. `batch-01.json` records semantic attachment spots matching the existing catalog. Reviewed by owner; physical A36 performance verified for original geometry.
- Approved batch 02, bedroom and playroom: bed, nightstand, toy chest, play mat, stacking toy, rocket. Source `make-bedroom.py`, six new portable masters and `batch-02.json` catalog spots; room composition reuses lamp and book. `review-scenes.json` declares gallery groups and benchmark fixtures. Owner approved; actual A36 tested all six stages at ~120 Hz adaptive median display cadence.
- Approved batch 03, kitchen: cabinet, fridge, basin, faucet, cooktop, toaster. Source `make-kitchen.py`, six portable masters and `batch-03.json`. Real hollow basin and toaster slots; actual GLB ray intersections verify cavity depth and faucet fit. `kitchen.json` demonstrates existing countertop placement and reuses a book. Owner approved and A36 measured 120 Hz adaptive in four wide views, 60 Hz in two closer views.
- Batch 04, tableware and treats: cup, bowl, dish, serving plate, apple, preserve jar. Source `make-crockery.py`; actual concave vessels, open mug handle, curved label and fluted jar bonnet. `batch-04.json` preserves original serving spot, and `crockery.json` places a separate apple on the platter. Owner authorized advancing after the research experiments.
- Approved batch 05, marshmallow bathroom: bathtub, toilet, bath vanity, bath mat, standing mirror, compact sink. Source `make-bathroom.py`; actual hollow basins and bowl, shared curved mixer and drain recipes, reusable daisy-petal relief, complete back panels. `batch-05.json` and `bathroom.json` preserve catalog envelopes, independent placement and unobstructed arrangement. Owner approved and requested matching toilet lid; revision 5.1 includes a separate closed lid over the actual bowl.
- Batch 06, shortbread tea room: dining table, chair, dining stool, kitchen stool, dining rug, plant. Source `make-dining.py`; shared turned leg, softly lofted backing, rosette leaf and flower recipes. Real flat tabletop and independent crockery, chair feet supported by the rug; finished chair backs with embossed blossoms. Six masters 1,456–3,776 triangles; actual A36 comparison pending.
- Existing storybook exterior hero art is approved aesthetically, but must be matched to catalog footprints and dynamic shell constraints before replacing runtime assets. Botanical art already has high-detail portable source: review the style/size/LOD rather than blindly remaking approved quality.
- Later batches: remaining kitchen fixtures (sink, tap, stool); classroom and cafe props; small props; paths and streets; nature and outdoor props; race and civic decorations. This covers the remaining catalog; prioritize items the room generator actually uses.

## Asset contract

Master is a named, portable, watertight Sculta GLB, meters, Y up (Sculta Z up transformed at export), floor at zero, front +Z. Keep old catalog footprint, height limit, attachment positions and allowed prop types. Do not embed books/cups into furniture merely to decorate it; the arrangement contains separately reusable assets. Where the old asset is awkward, propose semantic changes separately rather than quietly shifting floor area or overlaps.

Build each hero from reusable parts. Common `Scene`, `round_box`, `pillow`, `rounded_rect`, turned foot, piped cream, bookbinding, arch, appliqué, ring, rounded ceramic loft, lathed vessel profiles, curved label and raised handle components are in `content/storybook-assets/sculta_components.py`. The existing hero generator uses the same primitive authoring API; its recipes reproduce byte-for-byte. Future batches should extend these shared component functions only when a genuine new shape is needed. Material/geometry data are separate from placements, and exact shared meshes deduplicate in the hierarchy compiler. Repeated stock parts use explicit Sculta local prototypes and instanced poses, not baked world vertices. The bun foot is byte-identical across sofa, bookcase, bed, nightstand, toy chest and kitchen cabinet; three rocket fins share one local source.

Every batch gets silhouette, close-up and rear review, strict solid export, independent Blender import, actual geometry bounds/spot tests, and an A36 stress fixture. Budget for measured screen-space quality, not a fixed polygon count alone. Batch 01 masters each <4,000 triangles; the room fixture contains 9 independent objects (6 types), 15,280 exact triangles per room and 1,706 root proxy triangles. The wide conceptual 169-room view contains 1,521 objects; 2,582,320 exact vs 288,314 root-proxy triangles before frustum culling. The A36 measured the original batch at ~120 Hz median display cadence in all six adaptive stages: wide 4→1 ms CPU, 45 m 8→1 ms, close 2→2 ms (full detail). Batch 02 comparison combines living and bedroom fixtures: 121 suites × 17 independently placed objects = 2,057 objects of 12 distinct master types, 33,484 exact vs 3,072 root-proxy triangles per suite (4,051,564 vs 371,712 for 121). A36: adaptive median cadence 8.34 ms at every stage; 130 m full 66.62 ms vs adaptive 8.34 ms; tracked geometry 512,682→52,056 bytes. Batch 03 combines all three fixtures: 81 × 25 objects = 2,025 placements of 18 distinct master types, 45,228 exact vs 3,018 root-proxy triangles per home (3,663,468 vs 244,458 at all 81). A36 measured 130 m full 58.92 ms vs adaptive 8.34 ms median display interval; close 3 m identical triangles at 60 Hz. Batch 04 combines 81 × 33 = 2,673 placements and 24 types, 57,880 exact vs 3,086 root-proxy triangles per home (4,688,280 vs 249,966). Its experimental exact leaf mode bakes static local poses into multi-color full-resolution leaf meshes; the reusable-parts baseline is `?room=crockery&parts=1`. A triangle-by-triangle independent test verifies every quantized position, normal and color. This can trade memory for draw-call reduction; only current fixture enables the experiment, and device timings for the new combined research mode are pending. The optional multi-draw/codec/spatial/single-shadow mode is documented in [graphics research](graphics-research.md); the bathroom and crockery fixtures have codec variants. These are repeated furnished fixtures, not an independent arbitrary world renderer.

Gallery: `apps/workshop/greenhouse-lab.html?asset=cozy-room` `?asset=cozy-bedroom`, and `?asset=cozy-kitchen`, `?asset=tea-party`, `?asset=marshmallow-bathroom`, and `?asset=shortbread-tea-room`, with individual asset picker and room-scale/close inspection. Benchmark: `apps/workshop/hierarchy-lab.html?room=1` (living) `?room=bedroom` (two rooms), and `?room=kitchen` (three rooms), `?room=crockery` (four batches), `?room=bathroom` (3159 objects / 30 types), and `?room=dining&codec=1&spatial=1&single-shadow=1` (4,131 objects / 36 types); download matched adaptive/full report. Both are independent visual review experiments, not changes to production Little Town saves/room generation.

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
python3 content/storybook-assets/make-crockery.py /tmp/crockery
for f in /tmp/crockery/*.sculta; do
  npx --yes sculta-3d@0.6.0 eval --scene --out "content/storybook-assets/masters/$(basename "$f" .sculta).glb" "$f"
done
node tools/build-geometry-hierarchy.mjs --room=crockery
node --test tests/storybook-furniture.test.mjs
```

Batch 05: `python3 content/storybook-assets/make-bathroom.py /tmp/bathroom`, export six GLBs with Sculta 0.6.0 `--scene --strict --smooth 45`, `node tools/build-geometry-hierarchy.mjs --room=bathroom`, then `node tools/build-hierarchy-codec.mjs content/storybook-assets/bathroom-hierarchy/bathroom-hierarchy.json`. Browser: `npm run check:bathroom-art`.

Batch 05 local portrait comparison (same 113,416 triangles at close view): reusable parts 192 submissions / 816 KB tracked buffers; exact leaves 15 / 1,257 KB; combined research variant 2 / 818 KB, 323 KB compressed geometry streamed cold versus 416 KB reusable-parts original, before 18.5 KB codec overlay and ~32 KB decoder. All are CPU-side geometry counts and software Chromium observations, not GPU utilization or A36 FPS. Wide adaptive view 273,294 triangles / two calls across 3,159 objects; Thirty masters imported independently in Blender. Physical A36 revision 5: multi-draw unavailable, exact-leaf fallback and codec verified; adaptive 6/6 zoom stages ~8.34 ms display cadence, 1–3 ms median CPU time. At 130 m, 273,294 vs 6,015,060 full triangles, 52,980 vs 1,370,350 tracked bytes. Revision 5.1 adds a separate lid and hinges; the earlier measurements describe revision 5.

Batch 06: `python3 content/storybook-assets/make-dining.py /tmp/dining`, same strict Sculta GLB export, `node tools/build-geometry-hierarchy.mjs --room=dining`, `node tools/build-hierarchy-codec.mjs content/storybook-assets/dining-hierarchy/dining-hierarchy.json`. Actual six GLBs imported in Blender, source recipes reproduce, support and clearance checks use GLB geometry. `npm run check:dining-art` exercises the gallery front/back, every individual master, full/LOD paths with codec and spatial selection. Combined fixture 81 × 51 = 4,131 placements; 8,238,672 full triangles vs 244,620 adaptive at 130 m (97% fewer), two draw calls, 48,204 tracked bytes; 3 m exact 20 calls vs reusable parts 178 at identical 98,236 triangles, memory tradeoff 1.13 MB vs 0.80 MB. These are software browser counts, not physical GPU timing. Keep previous exact fallback on A36 pending new measurements.
