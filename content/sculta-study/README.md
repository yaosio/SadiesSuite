# Victorian glasshouse — Sculta 0.6.0 experiment

A self-contained hero asset, separate from Little Town town saves and the Nature brush. Sculta created all geometry and materials; the lab only loads the generated GLB and instances matching meshes, leaving transparent glass individually sortable. Blender independently imported all 693 parts and produced a studio render. Four design passes refined basic greenhouse, ironwork/finials and exterior flower pots, trim and the potting bench, then the rear fern. A fifth clearance pass expanded the terrace; Sculta asserts both porch pots have positive wall clearance and grounded bases (measured 0.2541 m clearance). Every Sculta part passed its strict manifold check; separate intentional overlaps between structural parts are not a single watertight solid.

- 693 scene nodes, 97 shared mesh definitions, 51,304 triangles across placed nodes; original GLB 680,832 bytes.
- 103 visible mesh batches in this lab (97 shared geometry definitions plus separate glass panes); no game changes.
- Source generator uses standard Python 3 to emit the Sculta recipe, then Sculta does all 3D construction. The named stock components are independently inspectable. For actual game integration, factor common pots, foliage and architectural details into shared asset recipe definitions and build distance tiers.
- Reproduce locally: run `python3 make-greenhouse.py 4` then `npx --yes sculta-3d@0.6.0 eval greenhouse-4.sculta --scene --out greenhouse.glb`. The optional `--render greenhouse.png --view iso --size 1200` creates Sculta's own diagnostic preview.
- The benchmark is a single local evaluation (~468 ms, 693 parts); not a head-to-head Blender quality or total creation-time benchmark.
