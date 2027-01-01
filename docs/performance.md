# Performance diagnostics (current)

Profiles are session-local, numeric only, no layouts, screenshots or automatic upload. CPU wall time and renderer submission are not GPU utilization. Optional GPU timing/heap depends on browser support. Geometry memory reports distinct retained typed-array buffers, not driver VRAM or total process memory. Category totals can overlap.

## Device procedure

Open [mesh preview profiler](https://yaosio.github.io/SadiesSuite/apps/workshop/toy.html?clay=1&profile=1). Record a specific action (bend, add/retract, floor pull, cutaway, pan), release, wait briefly, stop and copy report. Copy town separately only with explicit player action. For an actual comparison, keep the same town, camera and gestures. Optional `&tiles=1` tests projected static color+depth caching; `&realShadow=1` forces live real shadows and `&proxyShadow=1` selects the cheaper proxy.

Mobile direct game now starts with a 1.35× CSS-pixel cap (was 1×); desktop stays 1.5×. This does not change the mobile shadow-map size. Optional `?pixels=1` restores the earlier cap, `?pixels=2` tries a sharper image; measurements from the fixed direct benchmark retain its previous cap.

For repeatable cross-device measurements use the [automatic device benchmark](https://yaosio.github.io/SadiesSuite/apps/workshop/benchmark.html). It builds 43 houses / 490 rooms / 422 path segments / 84 garden objects in memory, runs 19 stages (render, pick, bend, edge/height topology, cutaway, road/garden, save/load, atlas, tiles) and downloads numerical JSON. No user save is opened, read or modified. Keep the tab visible. Optional `&bootstrap=1` tries one-pass cold capture instead of incremental baking; faster cache completion may come with a longer first frame. Use the same workload and version when comparing; the direct benchmark calls the production model/renderer, while `npm run benchmark:direct-navigation` drives real touch events through the full app.

## Verified evidence

| Workload | Earlier → improved | Evidence type |
|---|---|---|
| Furnished direct buildings, uncached full derivation | 36 rooms 72 → 71 ms; 64 rooms 395 → 202 ms; 96 rooms 604 → 363 ms; 256 rooms 1,677 → 756 ms; 320 rooms 557 → 449 ms | Matched Node, final five alternating runs each, all SHA-256 results identical; baseline batch 9; earlier paired run 64 rooms 470 → 181 ms and 256 rooms 1,391 → 562 ms |
| 2,715-room / 30-house full-world replay | 313.39 → 8.82 ms median across 8 reloads of exact immutable records; 2,316 → 1,416 ms cold two-load fixture | Matched Node; exact plan hash; world collision and link predicates still checked |
| 250 repeated catalog model builds | 95.27 → 7.99 ms; exact model hash | Node, 10 stock assets repeatedly instantiated; immutable cache and existing batch certificate |
| Regular Little Town cold script startup | 82 → 70 script URLs; 7 paths instantiated under multiple cache keys → zero | Actual browser requests; one canonical runtime release stamp, isolated lab views lazy |
| 100 exactly straight connected path segments | 15,600 → 1,344 triangles, same capsule union | Exact submitted geometry; render-only shared endpoint index, forks/turns preserved |
| Botanical garden art study | 318,737 → 108,123 displayed triangles at matched composed view; 35 → 36 calls, 0 full-detail files fetched initially | Actual browser; compact mesh companions and lazy detail, not default town |
| 242-room matched facade render | 3,420,780 → 1,121,168 triangles; 142 calls unchanged; stable modern shell now 570,112 triangles/136 calls | Software Chromium, private stress fixture; last comparison preserves intended style rather than whole-house fallback |
| One isolated path segment | 408 → 156 triangles | Same local render; contiguous path interiors now omit buried caps |
| 60 repeated hard-limit pulls | 20.29 → 0.038 ms median, 120 → 0 validation attempts | Matched local Node, private fixture |
| 140-room furniture support | 49 → 0 escaped footprint corners, 4,776 sampled | Checked geometry, private fixture |
| 242→206 room height retraction | 1 → 4,505 reused sources, 240 → 0 ground-world queries; whole-house restyle removed | Matched local private fixture, style intentionally preserved |
| 490-room benchmark cold neighborhood | ~22.4 → 0.59 MB initial geometry arrays at same visible triangles (giant offscreen) | Local software Chromium, exact per-room visibility |
| 242-room tower retraction near tower | 570,112 → 128,298 submitted triangles at same camera before edit; render submission 538 → 293 ms | Local Chromium, per-spatial/floor GPU bounds; private CPU/GPU pixel replay differed by 1 pixel out of 700,000 |
| Matched 242-room GPU shell, normalized source sharing | 6.27 → 0.60 MB source arrays; 27.71 → 21.65 MB distinct retained arrays; identical 377,754 triangles and 208 calls | Local private-fixture browser replay; GPU/CPU visual comparison unchanged (one pixel out of 700,000) |
| Delayed material loading | Zero placeholder tile captures; 36 final tiles in 10 captures, zero invalidations | Browser intercepts unfinished textures and releases them; fallback remains live until ready |
| Static tile cache | 12 visible tiles in 4 capture passes instead of 12; 36 in 10; quiet partial bake retains the last complete frame; optional one-pass 16-tile bootstrap is pixel-identical | Browser pixel comparison and cold-cache test |
| 242-room, 12 successive tower edits | ~310 → ~140 ms median model validation per edit | Matched private local Node fixture; vertical grid culls other stories, cached spatial detail priorities |
| Generated exterior joins | 161 → 7 ms local model-derived render join work, independent ornament melds omitted | Matched 242-room modern shell |
| 242-room facade | 296 → 0 inverted window samples, 21,276 sampled | Checked geometry, private fixture |
| 242-room retained geometry arrays | 69.6 → 50.2 MB with lazy CPU pose buffers | Matched software Chromium, same display triangles |
| 36 widely spaced caged houses, one near view | 48.4 → 3.4 MB retained arrays, 2.21 s → 0.46 s first draw, same 7,536 triangles/14 calls | Matched software Chromium, remote house pick verified |
| 200 reusable moving impostors | 144,012 → 412 displayed triangles, two draw calls unchanged, 128 KiB target estimate | Synthetic WebGL proof, not yet integrated into default scene |
| Fast test suite | concurrency 1: 39.8 s; 4: 13.8 s; 8: 11.9 s | Same 341 checks; retain Node adaptive parallelism |
| 600-static-object depth tile prototype + live actor | 264,376 → 384 displayed triangles/frame; correct front/behind occlusion | Synthetic actual WebGL test; warm cache only |
| 242-room distant static tiles | 12 cached tiles, 24 display triangles, 12 calls; 6.4 MB target estimate | Actual renderer, warm cache |
| PC shape profiles (different tests) | p95 CPU 44 ms at 145 rooms → 7 ms at 229; not matched | Owner device profiles, not GPU utilization |
| A36 topology sample | 3 ms median navigation; release spike 641 ms with whole-house restyle | Owner report before stable detail budget |
| Real shadow comparison | local CPU p95 proxy 15 ms versus real 15.6 ms; 19 actual shadow updates | Software Chromium, not physical GPU benchmark |

Private inputs are not bundled. Reproducible public synthetic workloads below test the same classes of behavior. No physical-phone FPS claim from software measurements. Reproduce furnished derivation with `BASELINE_ROOT=/path/to/unchanged/checkout npm run benchmark:room-optimization`. The production planner caches immutable floor/rotated furnishing envelopes; navigation uses the same clearance and doorway connectivity tests on a fixed lattice, and rejects generated collisions only after the original prefix guard confirms them.

## Where to look

| Symptom | Measurements / test |
|---|---|
| Camera frame pacing | inputFrameMs, navigation.zoomPickMs, rendererSubmitMs; `benchmark:direct-navigation` |
| Contact or stuck grip | `cageSolverMs`, `cageContacts`, `cageBlocked`, `rejectionReasons`; `tests/direct-cage.test.mjs` |
| Large growth/retraction/floors | validationMs, extentCacheHits, templateRecipe/Sources/Merge, gpuShared, gpuReused, reusedSources; `npm run check:direct-cage-topology` |
| First bend | retargetMs, warmPrepared, CPU render; `npm run check:direct-cage` |
| Rendering inefficiency | triangles, drawCalls, geometryMemory, retained frames; `npm run check:direct-facade`; `SPREAD=1 ALL_CAGED=1 LAZY=1 npm run check:direct-facade` |
| Moving objects with static tiles | tileBakes, tileCapturePasses, tileRetained, tileResident, tileCaptureMs; `npm run check:depth-tiles`, `check:direct-tile-cold` |
| Slow cutaway | focus, interiorRequests, interiorSliceMs, interiorSlicePieces; `npm run check:direct-large-interior` |
| Save/history/memory | `npm run check:direct-save`, `benchmark:direct-memory`, `benchmark:direct-history` |

## Current next opportunities

Generate one coherent exterior shell from exposed cell boundaries; keep needed cell seams for deformation but not hidden/internal surfaces. Compile repeated facade paint into reusable local surface textures where physical relief is not visible. Consider depth-aware repeated asset impostors at coarse screen sizes. Avoid full-screen invalidation from independent animation. Evaluate world-scale residency by actual unique assets and camera needs. Measure before removing the ordinary live fallback.

## Direct production follow-up (matched software Chromium)

- `node tools/direct-residency-pick-browser.mjs` compares the original exact picking path with a conservative ray test against the already cached world owner envelope. 900 houses, 80 rays per pass: median **422.3 → 12.3 ms** across three passes (same hits and misses; actual browser CPU, not GPU or A36 FPS). Also compares rotated, tall, caged, flex, articulated and garden picks and the furnished tower cutaway. Only matching immutable record identities use the fast rejection; projected/edited records retain the original candidate path.
- The same test verifies that quiet eviction does not need an extra rendered frame. From two 20-room templates, 137,824 tracked geometry bytes → zero after 2.7 s, both when panning to empty space and entering the full 2D atlas; no new invalidation, exact canvas image on revisiting. The normal grace and source-sharing guards still apply. `--residency-only` isolates the memory/pixel test.
- Nature road joins now update prior displayed slots immediately during incremental path append. `node --test tests/nature-recipes.test.mjs` compares every endpoint join with a cold recalculation across straight, curved, crossing and forked segments; immutable unrelated slots remain reused. Decorative transformation waves remain independent.

## Test verification efficiency

The protected `npm run check` still executes the full repository architecture scan through `tests/architecture.test.mjs`; remove the identical second CLI invocation, not a test. Standalone duplicate scan was 2.82 s. On this cloud machine, three alternating test-copy runs: immutable GLB summary caching 4.77 → 2.81 s (same 30 tests); exact codec vertex-key reuse 2.91 → 1.53 s (same oriented triangle multisets); exhaustive nearest-point reference distance-before-collision 4.48 → 0.83 s (same 400 independent cases, every Cartesian pair examined). Timing describes isolated tests, not additive whole-suite savings. Preserve all exact checks and rejection cases. Art assertions additionally require named geometry to exist and actual finite sink/mailbox recess hits. Current browser regression imports derive their runtime query from the tested checkout, retaining explicit historical `TEST_VERSION` overrides.

Suggested next verification gate: a separate, modest Chromium job for `check:runtime-imports`, `check:direct-save` and `check:hierarchy-upload` (actual boot, real touch/save/reopen and shared GPU buffer/pixel lifecycle). Include a short production Sculpt/camera scenario and a codec hierarchy transition before integrating those systems widely; larger device benchmarks and screenshots remain focused on changed contracts. Use fresh browser contexts, a pinned browser binary and bounded condition/event waits rather than fixed sleeps except when deliberately testing time-based animation. Do not gate real A36 FPS on software Chromium. Keep the exact unit/asset gate mandatory and maintain a separate physical-device benchmark report for performance claims.

### Spatial exact pages
Matched portrait software Chromium, flowerbeds cold 130→3 m, 200 ms synthetic file delay: visible exact 2,822→1,728 ms; entire cut 6,448→1,902 ms. No artificial latency: visible 893→732 ms, entire cut 1,834→957 ms. Pack count 128→14, total streamed 1,828,814→1,785,980 bytes; delayed visible-first bytes 730,199→1,228,727 (preloaded nearby peers). Final pixels, 79,804 triangles and 5,220,432 bytes decoded equal. Garden-walk 128→15 pages. Both actual rapid zoom tests pass bounded active jobs, same-pose pixels, quiet wide-tier cleanup and source budget. Not physical A36/GPU results. Reproduce with `node tools/hierarchy-rapid-zoom-browser.mjs --scene=flowerbeds --latency --delay=200`; optional `--baseline-dir=/path/to/copied/old/hierarchy-parent` serves prior packs with the same renderer.

### Zoom-out continuity (flowerbeds / garden walk / flower arch)
The coarsening cut formerly climbed to the far root while a desired parent proxy streamed, even when finer descendants were already available. Actual portrait renderer with 200 ms/file delay: 3→17 m first frame went from 59,931 triangles (one root) to 198,525 (four object-preserving standby clusters), then the same settled 306,998 triangles. Full-frame RGB mean absolute difference from the settled image dropped 5.382→1.549; pixels differing by >32 in any RGB channel dropped 43,371→10,314. Standby costs 498,330 source bytes inside the existing 768 KiB warm budget. Compare actual in-draw captures, not asynchronous default WebGL framebuffer reads, which can falsely return blank images. Exact close round trip permits only a tiny bounded raster edge difference (one of 463,080 pixels observed on both old/new). The scene has 81 repeated districts; these are local software-browser counts, not a physical A36 timing claim. Test `npm run check:hierarchy-zoom-out` with `-- --scene=flower-arch` for the larger partial-resident fixture.
