# Sadie's Suite

A playful, browser-based creative toolkit for a child and AI, sharing validated reusable 3D objects. The current priority is a toy that grows an intentional little town from a single gesture.

**[Play Little Town](https://yaosio.github.io/SadiesSuite/apps/workshop/toy.html)** · v0.11.0

Brush the grass to discover a continuous storybook town. A hidden, seeded street-and-lot plan creates a village green, connected blocks, distinctive neighborhoods, real multiroom homes, gardens and orchards as the brush reaches them. Revisit developed places to refine and extend them with their visible neighborhood context. Tap a house to look inside; two fingers pan/pinch; Undo reverses a whole stroke. Try the [editable storybook showcase](https://yaosio.github.io/SadiesSuite/apps/workshop/toy.html?example=little-town), made from normal brush strokes. Old free-street towns and saves are preserved at [Free-growth prototype](https://yaosio.github.io/SadiesSuite/apps/workshop/toy.html?layout=free).

**[Advanced Workshop](https://yaosio.github.io/SadiesSuite/apps/workshop/)** · precise reusable 3D object authoring (AI or adult), independent of the toy.

- [Previous town prototype](https://yaosio.github.io/SadiesSuite/apps/workshop/toy-legacy.html): the former tap-to-place and furnished-interior experiment, separate local save.
- [Storybook example](https://yaosio.github.io/SadiesSuite/apps/workshop/toy.html?example=storybook) and [stress-test town](https://yaosio.github.io/SadiesSuite/apps/workshop/toy.html?test=1): old 71-plot example and 188-plot/3,000-piece phone profiler remain available, not benchmarks of Little Town.

## How it works

- Workshop model operations validate primitive geometry, overlap, grouping, painting, save/import and snapping. There are eight shared primitives, ten material types and 47 individually editable [household asset descriptors](content/household/). Each asset uses ordinary model operations; typed support surfaces allow composition without bespoke variants.
- Little Town keeps a versioned continuous plan of streets and independent placements. A small neighborhood search chooses viable growth using frontage, clearance, neighborhood variety and connection rules. Reusable Workshop house/garden documents are instanced at arbitrary yaw and scale; geometry, paint and roof/door details remain shared.
- Existing advanced project files and optional parent-configured Firebase cloud saving remain separate. Little Town does not automatically export a rotated world into the old quarter-turn-only Workshop format.

## Design and development

- [Current design](docs/workshop.md), [architecture and checks](docs/architecture.md), [growth plan](docs/decisions/continuous-growth.md), [art style](docs/art-style.md), [idea box](docs/idea-box.md).
- [Benchmarks](docs/benchmarks/) (historical and local measurements distinguished). [Cloud saving](docs/decisions/firebase-cloud-save.md) applies to Advanced Workshop.
- `npm run check:story-growth`: actual default brush, repaint, interiors and touch interaction.
- `npm ci && npm run check`: fast checked model, asset catalog and architecture.
- `npm run serve`: local static server at port 8000. Three.js is bundled locally.
- `npm run check:growth`: preserved free-growth desktop/touch regression; `npm run check:growth-scale`: isolated large-town portrait fit and render diagnostics; `npm run check:growth-overview`: direct/cache navigation, visual comparison and edit invalidation; `npm run check:growth-coarse`: live batching equivalence and append/undo. `npm run check:browser`: legacy and advanced browser checks. Set CHROMIUM_PATH to an installed Chromium or use `npx playwright-core install chromium`.
- `npm run example:story-growth`: regenerates the editable storybook fixture from recorded strokes.
- `npm run assets:build` after editing independent catalog JSON. CI rejects stale generated data.

No Map Editor, Activity Editor or Clubhouse game has been started in this repository. The original Sadie's Clubhouse repository is untouched.
