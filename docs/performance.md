# Current performance evidence

Performance is measured on actual operations; do not infer phone FPS from a local CPU or software WebGL test. All optimization paths keep the same validated authored data. Timing is not a CI pass threshold.

## Model shape editing

A deterministic 200-house town, five warmed alternating trials, comparing the 0.13.0 full world replay on every changed sample to 0.13.1 localized shape preview with one complete checked commit. Final documents compare exactly and independently pass the normal loader. Local CPU, excluding WebGL.

| Workload | Samples | Previous preview total | Current preview total | Previous incl. commit | Current incl. commit |
|---|---:|---:|---:|---:|---:|
| Move a house | 120 | 705.31 ms | 4.66 ms | 705.37 ms | 12.29 ms |
| Stretch room strips | 100 | 13.71 ms | 1.17 ms | 13.73 ms | 7.52 ms |
| Bend a three-room house | 100 | 538.28 ms | 11.27 ms | 538.34 ms | 25.06 ms |

Moving the house is about 151× faster during preview and 57× including release validation in this workload. Median p95 move sample went from 12.80 ms to 0.038 ms. Stretch already skipped repeated room counts, so its main gain is avoiding full-world rebuilds only when the count changes. Bending is about 48× faster during preview and 21× including release; the solver scores the same endpoint analytically and caches immutable drag bounds. The final validation remains mandatory, typically 7–12 ms on these local fixtures.

Reproduce the current workload with `node tools/benchmark-direct-shape.mjs`. To compare older release behavior, use the same script on that release's model and validate equal resulting records.

## Renderer / interaction

The actual mobile-sized Chromium scale fixture has 200 houses across 437 × 432 units, including 7,789 ordinary instances. Home fits the portrait viewport. A settled wide-pan render uses one exact cached draw, with 64 coarse capture groups versus 200 fine scene chunks; the capture itself used 2,179 draw calls. An actual local garden edit changes one owner and rebuilds its affected chunk. A grabbed Shape owner now has an independent render group: unchanged neighbors are not rebatch-built during same-topology movement, and the owner returns to its static chunk on release. The actual stretch/bend/move/inspect/undo sequence returns dynamic join geometry cache count from its initial 6 back to 6. Bent pieces batch by compatible material, and dynamic join geometry is pruned when no current template or focus owns it.

Relevant current browser commands: `npm run check:direct-shape`, `check:direct-town`, `check:direct-furnishing`, `check:direct-scale`. They exercise actual gestures, model persistence, Undo, curved rendering and reveal through the normal entry point. The [dated benchmark reports](benchmarks/) contain earlier prototype/device evidence, not current A36-frame-rate claims. Re-measure on the physical A36 before claiming equivalent real-device timings.

## Shape render latency

Actual 390 × 844 touch-browser benchmark: bend a four-room house through positive and negative curvature, with and without the furnished cutaway. The same input produces the same independently validated final plan. Before retaining templates, a changed sample rebuilt the curved exterior and, when focused, its furnished cutaway. Indexed sections, reusable dynamic buffers, stable cutaway materials, and a temporary owner group eliminate that repeated work. Input samples and display updates share one animation frame. The nearest visible Shape house can warm exact subdivision data in short idle slices; this stops on touch and does not precompute the town.

| Changed frame (local software Chromium) | Before | Current (1 s idle preparation) |
|---|---:|---:|
| Exterior median | 67.1 ms | 2.9 ms |
| Furnished cutaway median | 713.6 ms | 10.5 ms |
| Exterior p95 | 173.7 ms | 6.7 ms |
| Furnished cutaway p95 | 1285.4 ms | 28.8 ms |

The first changed frame still has one-time geometry and render preparation (22.7 ms exterior, 140.1 ms cutaway in this warmed trial); an immediate cold gesture may take longer. Model preview median was about 0.4 ms in the current trial. No physical phone FPS claim is made. Reproduce the immediate-input benchmark with `npm run check:direct-shape-perf`, or set `SHAPE_WARM_MS=1000` for the idle-prepared case. Timing is observational, not a device-independent pass/fail threshold.

## Middle-distance panning and overview

Actual dense 200-house, phone-sized software-WebGL comparison at zoom 0.24: 16-unit fine batches submitted 1,115 draws / 1.19M triangles with median observed draw submission 17.6 ms; the current 32-unit live batches submitted 703 draws / 1.43M triangles, 10.8 ms. The broader 64-unit capture grouping increased triangle overdraw too much in the live view, so it is reserved for overview capture. These are local renderer timings, not measured phone FPS.

At the farther cached view (zoom 0.075) the identical scene took 528 capture calls and roughly 178–251 ms for a one-time local cache bake; steady panning was 1 draw / 2 triangles, about 1.1–1.3 ms with zero rebakes. The app now retains usable caches but defers new captures during active touch or wheel zoom. Two-finger positions are applied together per frame with a small spread deadband to avoid accidental zoom oscillation while panning. Reproduce with `node tools/direct-midzoom-browser.mjs`.

## Extreme atlas

The far map is a deliberate readable cartographic view, not a degraded 3D screenshot: actual building footprints/minimum-sized house markers and road lines, with unlinked houses indicated by pale outlines. The fully opaque atlas skips world-render calls, retaining the model, exact picking bounds and owner data for normal zoom-in. A controlled 200-house portrait fit showed all 200 map markers, zero 3D world draw calls, unchanged zoom during panning and a return to the actual 3D scene. Local Canvas2D draw samples were about 2–5 ms during panning; earlier cached 3D is still cheaper in the software test, so the atlas is a legibility improvement, not a claim that every map frame is faster. Real touch path drawing connected two distant chosen homes while a third stayed unlinked. Reproduce with `npm run check:direct-atlas`.
