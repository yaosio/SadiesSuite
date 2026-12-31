# Sadie's Suite

A playful, browser-based creative toolkit for a child and AI, sharing validated reusable 3D objects. The current priority is a toy that grows an intentional little town from a single gesture.

**[Play Little Town](https://yaosio.github.io/SadiesSuite/apps/workshop/toy.html)** · v0.16.1

Choose one of five brushes (Building, Path, Garden, Shape, Erase). Tap to place a building piece; connected houses can bend along the angle of a street, and deliberately dragging from a house extends its local frame. Shape lets you grab the house itself: pull or push an exposed edge to grow or shrink real room modules; sideways drag at a terminal end bends it, and both motions can happen in the same gesture. Grab the roof or floor body to move the whole building. Pull one exposed room edge to grow a local wing; the snap has a little elastic resistance. Grab a visible door or its step with Shape to move and pin its entrance. Unconnected large houses can choose an exposed door near a drawn street without turning the entire footprint. Tap a roof to add a floor. Paint continuous paths and gardens directly under your finger. New and reoriented objects spring into place. Pinch toward a house to fade its roof and front walls at an even wider zoom, including while shaping, revealing the real rooms in the same world. Furniture now follows room purpose, walls, clear doorways and connected circulation instead of arbitrary item placement. Use the contextual floor arrows when looking inside a multi-storey house. Erase removes individual building pieces (top first), paths and garden objects. Undo reverses the whole gesture. Previous direct towns migrate in place (including v2→v3); all changes are undoable. Try the [editable, brush-built example](https://yaosio.github.io/SadiesSuite/apps/workshop/toy.html?example=little-town). At extreme zoom the town becomes a readable atlas of actual buildings and streets. Draw paths between visible places to organize them, or leave them scattered. The continuous world is 512 units across. Separate previous saves remain available at [storybook discovery](https://yaosio.github.io/SadiesSuite/apps/workshop/toy.html?layout=story) and [free-growth streets](https://yaosio.github.io/SadiesSuite/apps/workshop/toy.html?layout=free).

**[Advanced Workshop](https://yaosio.github.io/SadiesSuite/apps/workshop/)** · precise reusable 3D object authoring (AI or adult), independent of the toy.

- [Previous town prototype](https://yaosio.github.io/SadiesSuite/apps/workshop/toy-legacy.html): the former tap-to-place and furnished-interior experiment, separate local save.
- [Storybook example](https://yaosio.github.io/SadiesSuite/apps/workshop/toy.html?example=storybook) and [stress-test town](https://yaosio.github.io/SadiesSuite/apps/workshop/toy.html?test=1): old 71-plot example and 188-plot/3,000-piece phone profiler remain available, not benchmarks of Little Town.

## How it works

- Workshop model operations validate primitive geometry, overlap, grouping, painting, save/import and snapping. There are eight shared primitives, ten material types and 47 individually editable [household asset descriptors](content/household/). Each asset uses ordinary model operations; typed support surfaces allow composition without bespoke variants.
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
