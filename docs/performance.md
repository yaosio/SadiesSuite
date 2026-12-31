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

The actual mobile-sized Chromium scale fixture has 200 houses across 437 × 432 units, including 7,789 ordinary instances. Home fits the portrait viewport. A settled wide-pan render uses one exact cached draw, with 64 coarse capture groups versus 200 fine scene chunks; the capture itself used 2,179 draw calls. An actual local garden edit and a real whole-house Shape drag each change one owner and rebuild one affected chunk, with every other placement unchanged. The actual stretch/bend/move/inspect/undo sequence returns dynamic join geometry cache count from its initial 6 back to 6. Bent pieces batch by compatible material, and dynamic join geometry is pruned when no current template or focus owns it.

Relevant current browser commands: `npm run check:direct-shape`, `check:direct-town`, `check:direct-furnishing`, `check:direct-scale`. They exercise actual gestures, model persistence, Undo, curved rendering and reveal through the normal entry point. The [dated benchmark reports](benchmarks/) contain earlier prototype/device evidence, not current A36-frame-rate claims. Re-measure on the physical A36 before claiming equivalent real-device timings.
