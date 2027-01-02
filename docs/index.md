# Task index (AI entry point)

Read only relevant rows. The checked source and tests are authoritative; the documentation describes current contracts. Historical experiments remain in Git history.

| Task | Source | Focused verification |
|---|---|---|
| Scene interaction, gestures, tools | `apps/workshop/direct.js`, `touch-action.js`; [workshop](workshop.md) | `npm run check:direct-town`, `check:direct-cage` |
| Plan, occupancy, growth, entries, undo, cage transport | `packages/model/direct-plan.js`, `direct-save.js`, `direct-limits.js`; [direct model](decisions/direct-brush.md) | `tests/direct-town.test.mjs`, `direct-save.test.mjs`, `direct-door.test.mjs`, `direct-cage.test.mjs` |
| Connected Sculpt solver, collision, facade map | `packages/model/direct-graph-lab.js`, `direct-cage.js`, `continuous-space.js` | `tests/direct-graph-lab.test.mjs`, `direct-cage.test.mjs`; `check:graph-lab` |
| Legacy ordinary Sculpt | `packages/model/direct-joints.js`, `direct-flex.js`, `direct-string.js` | `tests/direct-joints.test.mjs`, `direct-string-anchor.test.mjs`; `check:direct-shape` |
| Room programs and derived shell | `packages/model/direct-room-layout.js`, `toy-town.js`, `direct-furnishing.js`, `floor-space.js`, `direct-recipe-budget.js`, public model entry | `tests/direct-room-planning.test.mjs`, `direct-furnishing.test.mjs`, `direct-generated-decoration.test.mjs`; `check:direct-height-budget` |
| Reusable assets, primitives, paint, Workshop | `content/household/`, `packages/model/household-objects.js`, `packages/view3d/pieces.js`, `surface-paint.js`; [model](model.md), [art](art-style.md) | catalog check, `tests/paint-atlas.test.mjs`, `check:primitives` |
| GPU/CPU deformation, mesh ownership, render representation | `packages/view3d/direct-warp.js`, `direct-gpu-warp.js`, `direct-render-parts.js`, `direct-view.js`; [architecture](architecture.md) | `check:direct-cage-topology`, `check:direct-facade`, `tests/direct-cage.test.mjs` |
| Camera, zoom, interiors, shadows, static cache, tiles | `packages/camera/index.js`, `packages/view3d/direct-view.js`, `depth-tile-cache.js; depth-impostor.js`, `overview-cache.js`, `direct-interior-worker.js` | `check:direct-tower-depth`, `check:direct-large-interior`, `check:depth-tiles, check:direct-depth-tiles, check:depth-impostor` |
| Building and path art experiments | [building/path plan](decisions/building-path-art.md) | facade, cage, road join coverage and matched phone stress |
| Nature and paths discovery / recipe engine | `packages/model/recipe-matcher.js`, `nature-recipes.js`, `nature-context.js`, `road-loop-facts.js`, `apps/workshop/nature-town.html`, `packages/view3d/direct-ambient.js`; [design contract](decisions/discovery-recipes.md) | `tests/nature-recipes.test.mjs`, `check:nature-town`, `check:nature-race` |
| Context transformations / Decorate experiment | [context discovery](decisions/context-discovery.md), [contextual race requirements](decisions/race-hint-presentation.md), `discovery-regions.js`, `road-planar-regions.js`, `discovery-recipes.js` | `tests/discovery-context.test.mjs`, `npm run check:discovery-context` |
| Gridless connected ribbon paths (opt-in) | [ribbon contract](decisions/ribbon-path.md), `ribbon-path.js`, direct editor/render joins | `tests/ribbon-path.test.mjs`, `tools/ribbon-path-browser.mjs` |
| Anchored elastic path spans (opt-in) | [path-pull contract](decisions/path-pull.md), `path-pull.js`, direct editor | `tests/path-pull.test.mjs`, `npm run check:path-pull` |
| Curious personality paths, additive gifts (opt-in) | [curious paths](decisions/curious-paths.md), `scenic-path.js`, `direct-plan.js` | `tests/scenic-path.test.mjs`, `npm run check:scenic-path` |
| Patient paths (event-driven autonomous growth experiment) | [wish memory](decisions/patient-wishes.md), `patient-path-growth.js`, `nature-context.js`, `direct-plan.js` | `tests/patient-wishes.test.mjs`, `tests/patient-path-growth.test.mjs`, `tools/patient-path-browser.mjs` |
| Illustrated residents / ambient path following | [sprite contract](decisions/ambient-sprites.md), `direct-walkers.js`, `direct-sprites.js`, `actor-frame-cache.js` | `tests/direct-walkers.test.mjs`, `check:direct-sprites`, `check:actor-frame-cache` |
| Door-origin ambient residents (opt-in) | [door residents](decisions/door-residents.md), `direct-residents.js`, `direct-sprites.js` | `tests/direct-residents.test.mjs`, `npm run check:direct-residents` |
| Sound Director, procedural SFX and one composite herd | [sound contract](decisions/sound-director.md), packages/model/sound-director.js, packages/audio/index.js, herd-controller.js, herd-sprite.js | tests/sound-director.test.mjs, tests/herd-controller.test.mjs, npm run check:sound-director |
| Original procedural music (Clubhouse theme, opt-in) | [music contract](decisions/procedural-music.md), packages/model/music-director.js, packages/audio/music-player.js | tests/clubhouse-music.test.mjs, npm run check:town-music |
| Botanical detail asset pack and GLB export | `content/nature-meshes/`, `tools/build-botanical-meshes.mjs`, `packages/view3d/botanical-meshes.js`; [contract](decisions/botanical-assets.md) | `tests/botanical-mesh.test.mjs`, `check:garden-art` |
| Storybook catalog remake, review batches | [asset remake contract](decisions/asset-remodel.md), `content/storybook-assets/`, shared Sculta components | `tests/storybook-furniture.test.mjs`, `hierarchy-lab.html?room=1` |
| Storybook masters in editable town | [runtime integration](decisions/storybook-runtime.md), `direct-storybook-furniture.js`, `directStorybookPlacements` | `tests/direct-storybook-furniture.test.mjs`,  `direct-storybook-default-browser.mjs`, `direct-storybook-progressive-browser.mjs` |
| Storybook Nature in editable town | [nature runtime](decisions/storybook-nature-runtime.md), `direct-storybook-nature.js` | `tests/direct-storybook-nature.test.mjs`, `direct-storybook-nature-browser.mjs`, `direct-botanical-variants-browser.mjs` |
| Sculta hero asset / hierarchical geometry experiment | [Sculta source](../content/sculta-study/README.md), [contract](decisions/geometry-hierarchy.md), `tools/build-geometry-hierarchy.mjs`, `packages/view3d/geometry-hierarchy-{cut,view}.js` | `tests/geometry-hierarchy-cut.test.mjs`, `check:hierarchy-lab`, `benchmark:hierarchy-pan` |
| Persistent object cover renderer experiment | [object cover](decisions/object-cover.md), `object-cover-view.js`, `object-cover-mask.js` | `tests/object-cover.test.mjs`, `check:object-cover`, `check:object-cover-mask` |
| Fuzzy apartment discovery experiment | `packages/model/apartment-recipe.js`, `apps/workshop/apartment-lab.js`, `packages/view3d/apartment-lab-view.js` | `tests/apartment-recipe.test.mjs`, `check:apartment-lab` |
| Living attraction experiment (Race Day) | `apps/workshop/race-lab.html`, `race-lab.js`, `packages/model/race-loop.js`, `packages/view3d/race-lab-view.js` | `tests/race-loop.test.mjs`, `check:race-lab` |
| Animated Sadie, reusable feline rig | [character contract](../content/character-lab/README.md), `packages/view3d/sadie-animation-view.js` | `tests/sadie-animation.test.mjs`, `check:sadie-animation` |
| Automatic device benchmark | `apps/workshop/benchmark.html`, `benchmark.js`, `benchmark-fixture.js` | `npm run check:direct-benchmark`, `benchmark:direct-navigation` |
| Whole-system review, future optimization and asset integration | [sanity review](decisions/system-review.md) | `check:asset-packs`, matched production and hierarchy tests |
| Optimization literature and measured experiment gates | [graphics research](decisions/graphics-research.md) | Matched hierarchy and direct-town benchmarks; physical A36 |
| Timings, memory, profiling | `apps/workshop/direct-profile.js`, `packages/view3d/direct-gpu-profile.js`, `direct-view.js:memoryStats`; [performance](performance.md) | `check:direct-profile`, `check:direct-facade`, `benchmark:direct-memory` |
| Save/open, cloud adapter | [saving](saving.md), `apps/workshop/project-files.js`, `cloud-controller.js` | `check:direct-save`, `tests/direct-save.test.mjs` |
| Canonical module URLs / bounded caches | `runtime-version.json`, `tools/stamp-runtime.mjs`, `packages/model/index.js` | `check:runtime-imports`, `benchmark:world-replay` |
| Test design and speed | [verification contract](decisions/verification.md) | `npm run check`; focused tests via relevant rows, not every browser experiment |
| Release, boundary enforcement | `architecture/rules.json`, `tools/check-architecture.mjs`, `.github/workflows/verify.yml` | `npm run check`, actual relevant browser regression, protected exact PR and deployed byte verification |

Do not edit the original Clubhouse repo. Browser experiments require separate keys or explicit URL flags. No private user town or profile data in public source. New ideas belong in [idea box](idea-box.md), not an unbounded changelog.

Geometry packs: [shared immutable pages](decisions/content-pack-store.md).

Progressive size benchmark and scale optimizations: [scale stress contract](decisions/scale-stress.md).

Guarded exact dense batching: [trade-offs and test](decisions/dense-batches.md).

Opt-in distant projected overview and raster-map windows: [overview contract](decisions/adaptive-wide-overview.md), [map stress](decisions/scale-stress.md).
Next large-town experiments, primary-source research and acceptance gates: [large-town queue](decisions/large-town-next.md).

AI context/relay and efficient diagnostic handoffs: [relay contract](decisions/context-relay.md).

Static pigment batching experiment and exact parent-cache optimization: [contract](decisions/pigment-batches.md).

Concurrent visual path growth: apps/workshop/path-growth-visual.js, tests/path-growth-visual.test.mjs. Venue-compatible decoration and bounded larger roadside gifts: [contract](decisions/venue-gifts.md).
