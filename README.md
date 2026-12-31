# Sadie's Suite

A playful, browser-based creative toolkit for a child and AI, sharing validated reusable 3D objects. The current priority is a toy that grows an intentional little town from a single gesture.

**[Play Little Town](https://yaosio.github.io/SadiesSuite/apps/workshop/toy.html)** · v0.10.5
Drag a finger or mouse across the grass to grow a town. The builder decides where streets, street-facing homes and gardens fit, using continuous coordinates rather than world tiles. Two fingers pan/pinch; on a mouse use right-drag or Shift-drag and the wheel. Turn changes the isometric viewing angle; Home fits the town; Undo reverses one complete swipe. The browser saves this experiment locally. The first slice is outdoor growth only, not a complete city simulator. Try the [editable Little Town showcase](https://yaosio.github.io/SadiesSuite/apps/workshop/toy.html?example=little-town), produced by six recorded growth swipes in an independent save.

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
- `npm ci && npm run check`: fast checked model, asset catalog and architecture.
- `npm run serve`: local static server at port 8000. Three.js is bundled locally.
- `npm run check:growth`: actual desktop and touch interaction test; `npm run check:growth-scale`: isolated large-town portrait fit and render diagnostics; `npm run check:growth-overview`: direct/cache navigation, visual comparison and edit invalidation; `npm run check:growth-coarse`: live batching equivalence and append/undo. `npm run check:browser`: legacy and advanced browser checks. Set CHROMIUM_PATH to an installed Chromium or use `npx playwright-core install chromium`.
- `npm run assets:build` after editing independent catalog JSON. CI rejects stale generated data.

No Map Editor, Activity Editor or Clubhouse game has been started in this repository. The original Sadie's Clubhouse repository is untouched.
