# Little Town reusable hero assets

Six Sculta 0.6.0 authored assets: park gazebo, tiered garden fountain, flower stall, cottage, flower shop, garden bench. Inspect with the `greenhouse-lab.html?asset=storybook-shop` asset picker. Individual GLBs remain directly importable; no game-specific runtime or editor required. The two building models are **appearance reference/asset components**, not replacements for the deformable Little Town building shell or interior generator yet.

`make-heroes.py` emits Sculta recipes using one palette and reusable component functions (window, door, post, planter/flower, bench, building facade). The window component rotates to any wall without remodeling; shop and cottage share its geometry, door geometry, roof/eaves/cornice/chimney parts, pots and foliage. The gazebo and stall share post fittings. Sculta strict manifold checks verify all individual solid parts; assembly components intentionally touch/overlap in structural joins. Fountain water is geometry, not a fluid simulation. Models are static authored hero assets; the temporary mixed layout is a rendering stress fixture, not a gameplay proposal.

Reproduce:
```sh
python3 content/hero-assets/make-heroes.py /tmp/hero-recipes
for f in /tmp/hero-recipes/*.sculta; do
  npx --yes sculta-3d@0.6.0 eval --scene --out "content/hero-assets/$(basename "$f" .sculta).glb" "$f"
done
node tools/build-geometry-hierarchy.mjs --mixed
```

`district.json` defines a reusable heterogeneous 10-object block; the mixed hierarchy lab places 25 blocks (250 objects, seven asset types including the greenhouse). The compiler deduplicates exactly matching position, normal, index and material arrays across the individual GLB files and placements: 357 source mesh definitions across the block -> 220 unique definitions including glass (216 opaque). The runtime renders a shared hierarchy of the block, not one separate GLB or renderer per object. This is **still a repeated block fixture**, not evidence of independent arbitrary asset/freeform world scaling. A future world renderer should index separately authored asset definitions and placements, then apply the same streaming/visibility rules per shared asset and build chunk-level boundaries for melded structures.

## Art direction studies

The gallery's **Storybook** finish is a separately authored redesign, not a lower-detail rendering setting. Select it with `greenhouse-lab.html?asset=storybook-cottage&finish=soft`. **Original** preserves the previous assets and mixed benchmark. **Simpler** is available for the cottage and bench, with fewer deliberate accents (not a decimated mesh). The **Storybook square** composes the same asset files without baking bespoke duplicates. **Town scale** uses a fixed 28 m orthographic span, so objects can be judged at equal distance rather than individually enlarged; close inspection restores the fitted view.

Redesigns: cottage with crooked sweeping roof, asymmetrical arched facade and planted window box; actual flower shop with broad display window, scalloped awning and flower counter; layered strawberry-petit-four pavilion with continuous fluted strawberry and ivory icing lofts, cherry finial, fluted columns and interior bench; rounded ceramic fountain with flower crown, two-stage water arcs, relief band and splash rings; curved bench supports and frosting-like cushion; wider scalloped stall canopy and rear storage doors. Cottage and florist have functional, decorated rear entrances and rear windows; front forms remain unchanged. The fountain generator tests the actual tube centerline chords against ceramic lathe sections, and the GLB test checks exported mesh vertices, edge midpoints and centers for ceramic penetration. Share stock arch shapes, window ring, pot/flower, bench, box and roof profiles. No normal town, save data or hierarchy benchmark changes. Sculta performs every mesh construction, and Blender independently imports each exported asset.

Reproduce variants (same pinned Sculta tool as above):
```sh
python3 content/hero-assets/make-heroes.py /tmp/hero-soft --soft
python3 content/hero-assets/make-heroes.py /tmp/hero-simple --simple
for f in /tmp/hero-soft/*.sculta; do
  npx --yes sculta-3d@0.6.0 eval --scene --out "content/hero-assets/soft/$(basename "$f" .sculta).glb" "$f"
done
for id in storybook-cottage garden-bench; do
  npx --yes sculta-3d@0.6.0 eval --scene --out "content/hero-assets/simple/$id.glb" "/tmp/hero-simple/$id.sculta"
done
```
