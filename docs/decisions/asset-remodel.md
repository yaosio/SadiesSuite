# Storybook catalog remake

**Goal.** A coherent, soft and cuddly, delicious-looking collection for Little Town and eventually Clubhouse. The catalog currently has 92 entries. Work in small review batches; do not replace accepted production assets until the art, placement semantics and physical A36 performance are reviewed. No end-user modeling interface is required. The original Clubhouse repository is out of scope.

## Current review

- Batch 01, cozy interiors: sofa, coffee table, lamp, bookcase, cushion, book. Source `content/storybook-assets/make-furniture.py`, shared authoring `sculta_components.py`; six separately importable GLB masters. `batch-01.json` records semantic attachment spots matching the existing catalog. Review before advancing to another batch.
- Existing storybook exterior hero art is approved aesthetically, but must be matched to catalog footprints and dynamic shell constraints before replacing runtime assets. Botanical art already has high-detail portable source: review the style/size/LOD rather than blindly remaking approved quality.
- Later batches: bedroom and playroom; kitchen and counters; bathroom; dining/cafe/classroom; small props; paths and streets; nature and outdoor props; race and civic decorations. This covers the remaining catalog; prioritize items the room generator actually uses.

## Asset contract

Master is a named, portable, watertight Sculta GLB, meters, Y up (Sculta Z up transformed at export), floor at zero, front +Z. Keep old catalog footprint, height limit, attachment positions and allowed prop types. Do not embed books/cups into furniture merely to decorate it; the arrangement contains separately reusable assets. Where the old asset is awkward, propose semantic changes separately rather than quietly shifting floor area or overlaps.

Build each hero from reusable parts. Common `Scene`, `round_box`, `pillow`, `rounded_rect`, turned foot, piped cream and book components are in `content/storybook-assets/sculta_components.py`. The existing hero generator uses the same primitive authoring API; its recipes reproduce byte-for-byte. Future batches should extend these shared component functions only when a genuine new shape is needed. Material/geometry data are separate from placements, and exact shared meshes deduplicate in the hierarchy compiler. Repeated stock parts use explicit Sculta local prototypes and instanced poses, not baked world vertices. The bun foot is byte-identical across both sofa and bookcase GLBs and independently tested.

Every batch gets silhouette, close-up and rear review, strict solid export, independent Blender import, actual geometry bounds/spot tests, and an A36 stress fixture. Budget for measured screen-space quality, not a fixed polygon count alone. Batch 01 masters each <4,000 triangles; the room fixture contains 9 independent objects (6 types), 15,280 exact triangles per room and 1,706 root proxy triangles. The wide conceptual 169-room view contains 1,521 objects; 2,582,320 exact vs 288,314 root-proxy triangles before frustum culling. The A36 measured the original batch at ~120 Hz median display cadence in all six adaptive stages: wide 4→1 ms CPU, 45 m 8→1 ms, close 2→2 ms (full detail). The revised cream trim adds 1,004 triangles per room; retest the revision independently. This is a repeated furnished room fixture, not an independent arbitrary world renderer.

Gallery: `apps/workshop/greenhouse-lab.html?asset=cozy-room` with individual asset picker and room-scale/close inspection. Benchmark: `apps/workshop/hierarchy-lab.html?room=1`; download matched adaptive/full report. Both are independent visual review experiments, not changes to production Little Town saves/room generation.

Rebuild with Sculta 0.6.0:
```sh
python3 content/storybook-assets/make-furniture.py /tmp/furniture
for f in /tmp/furniture/*.sculta; do
  npx --yes sculta-3d@0.6.0 eval --scene --out "content/storybook-assets/masters/$(basename "$f" .sculta).glb" "$f"
done
node tools/build-geometry-hierarchy.mjs --room
node --test tests/storybook-furniture.test.mjs
```
