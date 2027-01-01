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
