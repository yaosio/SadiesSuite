# Sadie's Suite

A playful, browser-based creative toolkit for a child and AI, sharing validated reusable 3D objects. The current priority is a toy that grows an intentional little town from a single gesture.

**[Play Little Town](https://yaosio.github.io/SadiesSuite/apps/workshop/toy.html)** · v0.17.6

Use five brushes: **Building, Path, Garden, Sculpt and Erase**. Tap to place a building piece or add a supported floor on a roof. Draw paths and gardens directly under your finger. Buildings connect their actual doors to nearby paths, with stable roofs and architectural details.

**Sculpt** lets you pull and push exposed edges to grow or retract rooms, bend connected buildings, or pull a roof upward to add storeys. A short hold arms bending explicitly. Unlinked buildings can move; a linked doorstep stays anchored until you deliberately tap Unlink, keeping the path. Grab an unlinked door to move and pin it. Erase removes pieces top-first, and Undo reverses the whole gesture.

Zoom in on exterior details, or enable **See inside** to reveal real furnished interiors with a continuous cutaway lens. Use the optional floor arrows for a fixed floor, and zoom far out for a readable atlas of the actual town. Large interiors assemble in visible waves. The continuous world is 512 units across. Town files lets you save a portable JSON backup and reopen a checked town, with Undo restoring the previous creation. Browser autosave is convenient but not a backup. Saved direct towns migrate in place, and the [editable example](https://yaosio.github.io/SadiesSuite/apps/workshop/toy.html?example=little-town) is separate from your ordinary town. The [automatic device benchmark](https://yaosio.github.io/SadiesSuite/apps/workshop/benchmark.html) runs 19 fixed tests on a large synthetic town and downloads a private JSON report without reading your creations. The [local profiler](https://yaosio.github.io/SadiesSuite/apps/workshop/toy.html?profile=1) records performance without uploading the town.

Explore the six new reusable garden ornaments in the [editable Garden Walk](https://yaosio.github.io/SadiesSuite/apps/workshop/toy.html?example=garden-walk), or discover them with the Garden brush. The [editable Village Fair](https://yaosio.github.io/SadiesSuite/apps/workshop/toy.html?example=village-fair) showcases twelve reusable town, market and racetrack props in a separate save; its loop is a static example, not a running race. The [GPU bending lab](https://yaosio.github.io/SadiesSuite/apps/workshop/toy.html?gpu=1&profile=1) is an opt-in display experiment; it preserves the ordinary Sculpt solver and saved town.

Try the [connected Sculpt preview](https://yaosio.github.io/SadiesSuite/apps/workshop/toy.html?clay=1&profile=1): the new corner mesh drives detailed buildings and furnished cutaways, with GPU deformation and separate autosave. It starts with a copy of your ordinary town unless you already have a mesh town. The default town retains the established solver. [Experimental depth tiles](https://yaosio.github.io/SadiesSuite/apps/workshop/toy.html?clay=1&tiles=1&profile=1) compose cached static color/depth with live objects. Desktop mesh preview uses bounded real shadows; ?proxyShadow=1 selects the cheaper proxy. [Task index](docs/index.md).

Watch six colorful cars circulate a closed course in the [Race Day experiment](https://yaosio.github.io/SadiesSuite/apps/workshop/race-lab.html?v=1), with cat spectators, grandstands, a little market and ordinary reusable town props. It is a separate living diorama, not a competitive race or a town-save change.

Inspect fifteen new detailed reusable objects in the [Botanical garden art study](https://yaosio.github.io/SadiesSuite/apps/workshop/garden-art.html): sculpted apple trees, cypresses, daisies, cosmos, lavender, hydrangeas, hedges, stone walls, rose trellises, a lily pond, birdhouse, fern, groundcover and stepping stones. Choose an object to load its full-detail mesh. Garden overview uses compact static meshes; the original town and Nature discovery experiment are untouched. [Asset format and export](docs/decisions/botanical-assets.md).

Try the isolated [Apartment Discovery experiment](https://yaosio.github.io/SadiesSuite/apps/workshop/apartment-lab.html?v=1): grow towers close together to watch a reversible facade wave, retaining the original shapes and colors. Compare the original facades without undoing the building. This is a design experiment, not automatic transformation in normal Little Town.

**[Nature & Paths discovery experiment](https://yaosio.github.io/SadiesSuite/apps/workshop/nature-town.html)** uses the normal five brushes and a separate save. Nature grows into context-sensitive woodland, meadow, front gardens and park details; paths join and retrace their actual centerlines. In [Garden Walk](https://yaosio.github.io/SadiesSuite/apps/workshop/nature-town.html?example=nature-walk), close the small gap in the path to see an enclosed park take shape. In [Discovery Circuit](https://yaosio.github.io/SadiesSuite/apps/workshop/nature-town.html?example=nature-race), close the loop beside the long low house to see a living race emerge; paint Nature inside twice to change it toward a little park. These are reversible contextual representations, not changes to the ordinary town.

Try the [Building Clay Lab](https://yaosio.github.io/SadiesSuite/apps/workshop/graph-lab.html?v=0.17.5) to pull a general connected physical cage, including branches, courtyards and wide footprints. It is independent of the normal town, has simplified walls and roofs, and can load a private copy of the biggest house from your local town or a file. Nothing is written back.

Separate previous saves remain available in [storybook discovery](https://yaosio.github.io/SadiesSuite/apps/workshop/toy.html?layout=story) and [free-growth streets](https://yaosio.github.io/SadiesSuite/apps/workshop/toy.html?layout=free).

**[Advanced Workshop](https://yaosio.github.io/SadiesSuite/apps/workshop/)** · precise reusable 3D object authoring (AI or adult), independent of the toy.

- [Previous town prototype](https://yaosio.github.io/SadiesSuite/apps/workshop/toy-legacy.html): the former tap-to-place and furnished-interior experiment, separate local save.
- [Storybook example](https://yaosio.github.io/SadiesSuite/apps/workshop/toy.html?example=storybook) and [stress-test town](https://yaosio.github.io/SadiesSuite/apps/workshop/toy.html?test=1): old 71-plot example and 188-plot/3,000-piece phone profiler remain available, not benchmarks of Little Town.

## How it works

- Workshop model operations validate primitive geometry, overlap, grouping, painting, save/import and snapping. There are eight shared primitives, ten material types and 53 individually editable [household asset descriptors](content/household/). Each asset uses ordinary model operations; typed support surfaces allow composition without bespoke variants.
- Little Town keeps a versioned continuous plan of streets and independent placements. A small neighborhood search chooses viable growth using frontage, clearance, neighborhood variety and connection rules. Reusable Workshop house/garden documents are instanced at arbitrary yaw and scale; geometry, paint and roof/door details remain shared.
- Existing advanced project files and optional parent-configured Firebase cloud saving remain separate. Little Town does not automatically export a rotated world into the old quarter-turn-only Workshop format.

## Design and development

- [Current design](docs/workshop.md), [architecture and checks](docs/architecture.md), [direct-model specification](docs/decisions/direct-brush.md), [model contracts](docs/model.md), [reference modes](docs/legacy.md), [art style](docs/art-style.md), [idea box](docs/idea-box.md).
- [Performance](docs/performance.md) distinguishes local CPU/renderer measurements from device evidence. [Saving and portability](docs/saving.md) explains local and optional advanced cloud saving.
- `npm run check:direct-town`: actual default building/path/garden brushes, animated growth, roof stacks, erase, gradual zoom interiors, touch navigation, undo and reload. `npm run check:direct-shape`: actual phone-sized combined elastic end pull/bend, move, curved interior and undo. `npm run check:direct-furnishing`: actual furnished six-room reveal, unchanged save. `npm run check:direct-atlas`: actual extreme map and chosen distant connections. `node tools/direct-midzoom-browser.mjs`: compares exact live batches and cached far panning. `npm run check:direct-scale`: larger world, portrait fit, cache and chunk-local updates. `npm run check:direct-interaction-perf` and `node tools/benchmark-direct-network.mjs`: actual edit and matched network performance.
- `npm run check:story-growth`: preserved storybook brush, repaint, interiors and touch interaction.
- `npm ci && npm run check`: fast checked model, asset catalog and architecture.
- `npm run serve`: local static server at port 8000. Three.js is bundled locally.
- `npm run check:growth`: preserved free-growth desktop/touch regression; `npm run check:growth-scale`: isolated large-town portrait fit and render diagnostics; `npm run check:growth-overview`: direct/cache navigation, visual comparison and edit invalidation; `npm run check:growth-coarse`: live batching equivalence and append/undo. `npm run check:browser`: legacy and advanced browser checks. Set CHROMIUM_PATH to an installed Chromium or use `npx playwright-core install chromium`.
- `npm run example:direct-town`: regenerates the direct world from recorded brush gestures. `npm run example:story-growth`: historical storybook fixture.
- `npm run assets:build` after editing independent catalog JSON. CI rejects stale generated data.

No Map Editor, Activity Editor or Clubhouse game has been started in this repository. The original Sadie's Clubhouse repository is untouched.
