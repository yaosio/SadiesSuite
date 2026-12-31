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

The actual mobile-sized Chromium scale fixture has 200 houses across 437 × 432 units, including 8,629 ordinary instances. Home fits the portrait viewport. A settled wide-pan render uses one exact cached draw. A cold capture uses temporary 64-unit groups; live 32-unit parent groups are retained incrementally and can also serve warm captures. Unused capture groups are released immediately, not kept as a duplicate scene. An actual local garden edit changes one owner and rebuilds its affected chunk. A grabbed Shape owner now has an independent render group: unchanged neighbors are not rebatch-built during same-topology movement, and the owner returns to its static chunk on release. The actual stretch/bend/move/inspect/undo sequence returns dynamic join geometry cache count from its initial 6 back to 6. Bent pieces batch by compatible material, and dynamic join geometry is pruned when no current template or focus owns it.

Relevant current browser commands: `npm run check:direct-shape`, `check:direct-town`, `check:direct-furnishing`, `check:direct-scale`. They exercise actual gestures, model persistence, Undo, curved rendering and reveal through the normal entry point. The [dated benchmark reports](benchmarks/) contain earlier prototype/device evidence, not current A36-frame-rate claims. Re-measure on the physical A36 before claiming equivalent real-device timings.

## Shape render latency

An explicit 235 ms hold arms local clay bending; ordinary pulls grow rooms instead. The selected object and camera-near room surfaces can prepare a bounded number of distinct two-axis tessellations in idle slices, cancelled by movement. The active owner retains exclusive render buffers and separate static-chunk ownership. The exact clipping fast path was independently compared against the prior code on 175 varied indexed section buffer sets (positions, normals, UVs, indices byte-identical). Two alternating four-room interior hold trials recorded first renderer reconciliation 538.5/481 ms versus 132.4/123.1 ms, although complete first-frame wall times were highly variable due to the software graphics queue (910/654 vs 1,374/186 ms). Do not infer an overall frame-time speedup from those two trials. Reproduce actual held-clay touch movement through the normal entry point with `npm run check:direct-shape-perf` (optional `SHAPE_WARM_MS=1000` for additional idle preparation). No timing threshold substitutes for actual model, touch and visual checks.

## Articulated clay

A matched checked and furnished 16-room house generated 331 source pieces and 107,805 tessellated vertices. Across 18 changing joint frames, four alternating warmed local CPU trials of scalar per-vertex evaluation versus shared longitudinal-band coefficients measured 191/220/209/208 ms versus 135/138/121/121 ms for the complete 18-frame update workload. Position and normal buffers were byte-identical in the test; source geometry and topology remain unchanged. Reproduce with `node tools/benchmark-direct-joints.mjs`. This isolates deformation, not full rendering or phone FPS.

## Elastic extrusion and furnishing

The actual 390 × 844 touch drag grows a two-room cottage into four rooms, finishing with the same independently checked plan. The next supported room is checked as the current wall stretches; exact terminal section bases prepare in brief cancellable timer slices before the topology snap. Rigid sources retain their original geometry and instance transforms. In a visible cutaway, a topology change uses the checked exterior plus old locally certified unchanged interior pieces rather than synchronously reconstructing the entire furnishing program. Complete checked details are generated on the worker after release.

| Sampled actual topology frame (local software Chromium) | Before | Current |
|---|---:|---:|
| Exterior worst | 92.5 ms | 11.6 ms |
| Furnished interior worst | 100.6 ms | 23.3 ms |

The retained preview reduces synchronous full interior construction; the later worker builds the checked new program. Source geometry preparation, collision checks and the final ordinary save replay remain distinct. These are local observations, not phone FPS. Reproduce with `npm run check:direct-extrude-perf`; the diagnostic captures actual changed frames, including topology transitions that periodic sampling may miss.

## Model network and entry lookup

In a matched 200-house fixture, a 260-unit street connects 80 homes and produces 328 paving segments. Replacing a whole-world replay per connection with localized exact checks and one complete final replay reduced local median commit time from 607 to 97 ms (about 6.3×); the final JSON SHA256 is identical: 9ed6b47a234237cf88ade7b80c3f46fc41f084a23b5b877e39d45092fd82ee1f. The exact ground entry derivation has a bounded shape-key cache independent of world pose and upper storeys; a mixed 1,200-request comparison returned identical entries, median 67.3→0.58 ms. Reproduce with `node tools/benchmark-direct-network.mjs`. Road and place snapshot collections retain identity when unchanged; proximity queries reuse indexed physical room/plant geometry.

## Middle-distance panning and overview

Actual dense 200-house phone-sized software-WebGL comparison at zoom 0.24, after the new building appearances: fine 16-unit batches submitted 1,458 draws / 1.29M triangles; live 32-unit parent batches submitted 1,121 draws / 1.56M triangles. Current sample medians were 27.7 and 13.9 ms; earlier alternating pages gave 14.9 and 14.6 ms, so timing depends on software renderer load. The broad groups reduce actual draw calls, but can overdraw more triangles. During mid-distance editing the 32-unit hierarchy updates only affected parents rather than rebuilding a second whole world.

Cold exact overview capture using temporary 64-unit groups used 1,123 calls; the group buffers are discarded once captured. A warm 32-unit hierarchy made 2,128 capture calls without rebuilding group buffers (0 ms group preparation in the measured warm capture). This retains the lower-call cold capture choice and reuses warm groups instead of storing separate 64/32-unit instance caches. At zoom 0.075 the exact cached panning frame used one draw, zero rebakes, median 0.6 ms locally. Capture itself varies sharply with shader/browser warmup, so do not extrapolate to phone FPS. Two-finger samples share a frame and small spread deadband. Non-casting paving changes do not request shadow updates. Reproduce with `node tools/direct-midzoom-browser.mjs`.

An actual 80-house mid-distance touch run completed the same workload before/after shared live batching: final 83 houses, 19 gardens, 48 road segments, 14 links. Changed-frame median draw submissions (path/garden/build) were 1107/1121/1164 before and 838/844/895 after; local software frame times were variable (117.6→110.3, 42.3→36.3, 56.7→24 ms). This is a matched interaction workload, not a physical device FPS result. Reproduce with `npm run check:direct-interaction-perf`. The final path-only run used the same 80-house start and finished with 42 roads and 8 links; zero shadow-map requests during the non-casting stroke were asserted, with real shadow changes allowed on connection release. Edited path-frame median fell from 117.6 to 15.6 ms and maximum from 3477.3 to 188.2 ms in the local software renderer (the latter includes browser/GPU queue stalls). Shadow updates remain enabled for real moving plants/houses and changed light/visibility.

## Extreme atlas

The far map is a deliberate readable cartographic view, not a degraded 3D screenshot: actual building footprints/minimum-sized house markers and road lines, with unlinked houses indicated by pale outlines. The fully opaque atlas now skips invisible 3D rendering and owner/chunk reconciliation. The map uses the already checked model for actual hits, queues no hidden world build, and the latest state reconciles once when the user zooms back into 3D. A controlled 200-house portrait fit showed all 200 map markers, zero 3D world draw calls, unchanged zoom during panning and a return to the actual 3D scene. In the actual distant two-house path drag, hidden owner updates fell from 132 to zero and rebuilt chunks from 37 to zero; edited-frame median local draw time 2.5→0.3 ms. Zooming back materialized the actual linked road geometry once. An exact cached 3D pan remains useful while the map is not opaque; the atlas is also a legibility improvement, not a claim that every map frame is faster. Real touch path drawing connected two distant chosen homes while a third stayed unlinked. Reproduce with `npm run check:direct-atlas`.


## Combined atlas / overview measurement

A matched actual 200-house sequence kept the map crossfade enabled and compared the overview cache on/off: add a garden, pinch to 0.075 (~39% map opacity), pan, pinch to the fully opaque map, edit it, then pinch back to the live 3D town. Both outcomes had 202 places and byte-identical checked saved plans. At partial opacity the cached pan submitted 1 world draw plus the Canvas2D map (median local app draw 1.4 ms), versus 2,105 world draws and 14.7 ms without the overview. Both rendered zero world draws at full opacity and restored the actual edited 3D scene on return (1,102 draws). First release-to-ready wall times include browser protocol and software GPU queue delays and are not phone input latency; the cold partial frame was far costlier without the cache in this local run. Keep the cached overview during partial crossfade, not during the fully opaque map. Reproduce with `npm run check:direct-combined-overview` (diagnostic isolated saves).

## Bulk checked interior generation

A matched deterministic villa fixture establishes the exact shell budget before proposing furniture. Certified recipe batches enumerate possible touching pairs with a spatial index; if the exact prior-piece geometry cannot be certified, the ordinary checked sequential path remains authoritative. The essential-first budget avoids repeatedly replaying additions beyond the ordinary 3,000-piece limit, and the physical doorway rule excludes low rugs from the door leaf’s clearance.

| Local CPU workload | Previous | Revised | Final checked solids |
|---|---:|---:|---:|
| 256 rooms | 9,623 ms | 3,268 ms | 2,939 |
| 320 rooms | 53,466 ms | 2,282 ms | 2,998 |

The revised generation intentionally changes placement where needed for door clearance and budget priorities. The certificate itself was compared before that rule change against sequential generation on six-, 36-, 64-, 96- and 128-room fixtures with identical generated document hashes. Reproduce with `node tools/benchmark-direct-bulk.mjs`. These are model-generation measurements, not phone render timings.

## Large-house cutaway and camera motion

A matched 128-ground-module villa plus an eight-storey tower, 390 × 844 software Chromium: `npm run check:direct-large-pan` enters the cutaway, waits for the room waves, pans inside, exits, pans outside and reopens the same checked interior. Authored saves remain byte-identical. Large houses use exact spatial instance batches at fine/transition tiers, a bounded-time near-camera furnishing queue, and a single retained off-scene interior. Distant window, flower and rounded roof details use fewer triangles without changing checked or picked geometry.

| Sampled workload | Previous | Revised |
|---|---:|---:|
| Zoom-out median app draw | 21.85 ms | 10.95 ms |
| Zoom-out median draw submissions | 296.5 | 167.5 |
| Settled interior pan median draw submissions | 104.5 | 70.5 |
| Exterior pan median submitted triangles | 195,314 | 80,158 |
| Exterior pan median app draw | 2.2 ms | 1.55 ms |

The observed staged preparation slice maximum was 4.4 ms in the sampled trial, and the checked 128-module interior produced 38 furnishing zones. The two cutaway batch tiers share geometry and materials; wider transition batches save draw calls and fine batches cull narrow close-up views. The interior fades/pops in room by room; no background furnishing runs when closed. The camera lens prioritizes a bounded set of projected visible houses and a single worker so neighboring reveals do not start competing full interior jobs. Lower-detail ornamental geometry is a rendering approximation for distance and does not change the saved model or exact picking. Results are local software-browser observations, not physical-device FPS.
