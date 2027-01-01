# Performance evidence

Treat the validated semantic model as authoritative. Optimization must not weaken collision, support, save/Undo, or resource cleanup. Local CPU tests and software Chromium timings are not physical Samsung A36 FPS. Timings are evidence, not CI pass thresholds.

## Opt-in device profiling

Open [Little Town with the local profiler](https://yaosio.github.io/SadiesSuite/apps/workshop/toy.html?profile=1). This uses the ordinary saved town, not the test world. Start a new run, reproduce the slowdown, let go and wait briefly, then stop and copy the report. The panel can collapse while recording. The report separates browser display cadence, actual town redraw rate, CPU frame/renderer submission, shape model and collision/self-contact checks, native versus queued input delay, interior and shadow work, release commit, and optional non-blocking GPU timer-query spans. GPU timing and JS heap reporting depend on browser support; the browser does not expose fan RPM, overall GPU occupancy, or total process/device memory. The profiler records bounded session-local numeric timings and counts, never town coordinates, saved plan data, screenshots or automatic uploads.

## Curved-house graphics and contact response

Matched local desktop-sized software Chromium workload: 30-room articulated house, 41 actual pointer samples growing and retracting a curved terminal edge, saving the same 28-room result. The ordinary checked model retains its full collision and support tests.

| Metric | Previous | Current sampled pass |
|---|---:|---:|
| Median owner/geometry preparation | 70.5 ms | 2.8 ms |
| Peak topology preparation | 136.1 ms | 44.8 ms |
| Median submitted triangles during the pull | 219,630 | 124,830 |
| Peak cutaway geometry preparation | 332.5 ms | 152.2 ms |

The interior still takes time to assemble; it now reuses the shell and yields in visible waves. Preparation varied across repeated local passes; cutaway preparation ranged from about 39–152 ms. Total draw latency can still spike on first software GPU/driver uploads (one pass had a worse full-frame hitch despite lower measured preparation). These are not physical-device frame rates. Full-width terminal deformation requires only the joint's existing longitudinal strips; unaffected sources retain exact geometry and stable spatial material tiles during topology pulls. Ordinary pure bends retain global material batches to avoid needless draw-call overhead. Profiles now expose template/source/merge/focus/slice timings and distinguish retained frames from actual redraws. An actual blocked whole-house drag on an attached house reused the unchanged canvas for 15/15 sampled pointer movements, with no scene draw; the next accepted bend visibly updated the scene. Reproduce with `npm run check:direct-curved-edge` and `npm run check:direct-retained-frame`.

The ordinary bending solver remains the default. After its existing proposals fail against a specific self-contact, a small joint-space projection can guide movement around the intersecting rooms; all proposed positions still pass the same independent validation. On a reproducible 39-room attached coil swept up and back over 42 samples, the number blocked fell from 29 to zero, with the door and fixed branch unchanged. Other tight contact layouts can still reach real geometric limits. The profile reports accepted contact guides. Reproduce the checked model regression with `node --test tests/direct-string-anchor.test.mjs`.

## Contact continuity and diagnostics

The ordinary solver retains the familiar movement for successful unconstrained samples. A rejected collision identifies an actual room/garden/road (or another room of the same building); joint-space constraint projection and a small two-coordinate tangent solve offer checked alternatives. Contacts guide curvature but never create a new ground pin. If the pointer steers along an obstruction, a bounded tangential slip may follow that motion rather than keep pushing into the blocked absolute target.

In 60 synthetic layouts with a house, garden or path obstacle, each with three 32-sample end sweeps (5,760 samples), the earlier normal solver blocked 1,476 samples versus 1,051 with external contact guidance and continuity enabled. 92 of 180 sweeps had fewer blocks, 22 more; 528 accepted proposals used obstacle guidance. The summed grip error was 7,463→7,836 units and model candidate checks rose from 14,656→19,422: the surface is not allowed to take unrelated large jumps simply to reduce the endpoint error. These are geometric workload counts, not per-device latency measurements. Reproduce against an exact 0.16.6 checkout with `BASELINE_ROOT=/path/to/earlier npm run benchmark:direct-contact`.

A regression recreates the old loop-return snap on a 51-room curved house. Moving a pointer back to the gesture's initial position must not reset the building to its previous shape. Accepted motion is bounded relative to the current fingertip travel and the direction of already moving rooms, allowing leverage without teleportation. The local profiler now reports pointer travel, largest unchanged-room displacement, turn and pose changes, plus accepted obstacle/contact slides; no coordinates or layouts are included. Ray picking recovers the original local coordinate from the exact rendered triangle, so another nearby part of a curled building cannot silently become the selected inverse branch. The actual-browser release regression also checks that committing the last bend sample does not reconstruct its private exterior. Reproduce with `npm run check:direct-obstacle`, `npm run check:direct-release-burst`, and `node --test tests/direct-obstacle-contact.test.mjs`.

## GPU bending experiment

Matched 122-room already-curved exterior, actual 20-sample touch gesture in desktop-sized software Chromium: CPU-mode median draw 49.2 ms and owner preparation 43.1 ms; GPU lab median draw 5.3 ms and preparation 0.7 ms (sampled p95 draw 159.8→9.9 ms). The shader evaluates the same joint field and shadow geometry, with CPU-authoritative checked geometry and ray picks. It is opt-in. Horizontal and vertical elastic previews now also evaluate the exact deformation field on the GPU; topology changes and interior work can still be expensive. This is CPU preparation evidence, not a GPU throughput or mobile FPS claim. Run `npm run check:direct-gpu`.

Matched 102-room synthetic articulated villa, real renderer/model gesture including a final two-room topology change: release wall time 718→302 ms in software Chromium, source preparation 292.5→63.7 ms; 2,610 source meshes and 59 GPU batches reused instead of reconstructing the house. Three successive unchanged-topology elastic samples prepared in roughly 0.7 ms instead of 24–42 ms. Height and wing CPU/GPU screenshots also matched within small floating point differences. The first change in local tessellation and new room validation remain real costs. Use `npm run check:direct-gpu-elastic` and `BEND_CASE=wing|height` for the other preview directions. No physical-device benchmark is implied. The profiler includes reused GPU batches.

Generated decoration respects ordinary paint budgets using a first-detail-per-piece allocation before additional strokes. A checked high-rise fixture can expand beyond 2,400 proposed generated strokes without dropping any building solids or changing the Workshop's player-authored paint limit. Concave wall trim and pilasters avoid adjacent facades.

## String lab comparison

For the same 40-room physical end-wave input in local Chromium, the normal solver's sampled median draw time was 39.3 ms versus 19.4 ms in the free string lab. Input retries were 11 versus zero; blocked samples four versus zero. For a 60-room repeated pull into an obstruction, the old model checked 426 candidates (384 rejected), while the bounded free-chain model checked 26 (five rejected), then stayed quiet while the finger kept pressing the blocked direction. The input and checked geometry are realistic; the resulting shapes intentionally differ, so this is a paired interaction workload, not a claim of identical-output timing. A desktop-sized actual free-coil gesture followed 100 circular fingertip samples to 12.92 radians with no blocked or retry samples, leaving both ends free; ordinary save/Undo remains exact. Unchanged joint map sections also retain their exact existing mesh buffers. Try the lab on the ordinary saved world with `?string=1&profile=1`. Reproduce with `npm run benchmark:direct-free-string`, `npm run check:direct-free-wave`, and `npm run check:direct-free-string`.

Geometry rejection diagnostics now classify validation failures and retain a bounded negative topology certificate cache. Repeated impossible room/floor proposals avoid rebuilding an unchanged rejected exterior; the ordinary collision checks and checked loader remain authoritative. Copy town is separate from Copy report and explicitly includes the actual town only when the player chooses it.

## Current persistence and residency

Matched deterministic single-room house fixtures, phone-sized software Chromium, overview enabled and atlas disabled for the demanding 3D overview workload. JavaScript heaps measured after explicit garbage collection; these figures exclude GPU memory and total browser/process memory.

| Workload | Earlier | Current |
|---|---:|---:|
| 200-house local save text | 23,770 bytes | 3,941 bytes |
| 1,000-house local save text | 117,866 bytes | 19,050 bytes |
| 200-house retained JS heap | 28.4 MB | 21.3 MB |
| 1,000-house retained JS heap | 68.0 MB | 32.9 MB |
| 72 successive large layouts, retained Node heap | 46.7 MB | 23.0 MB |

The compact transport round trips the exact checked plan. Shared owner-local matrices, camera-local instance residency and weighted derived caches avoid retaining redundant world-space data. The 200-house actual browser regression retains one-draw cached overview panning and changes only the edited owner/chunk. Reproduce with `npm run benchmark:direct-memory`, `npm run benchmark:direct-cache`, and `npm run check:direct-save`. A cached checked local interior is not a hidden GPU mesh; it is eligible for weight-based eviction. Complete replays preserve unchanged certified records and exact room envelopes across Undo snapshots. In 32 checked edits of a 1,000-house town, unique retained place records fell from 33,000 to 1,032, additional retained Node heap from 6.26 MB to 0.39 MB, and elapsed model time from 1,879 to 587 ms. Reproduce with `npm run benchmark:direct-history`. The actual 60-room winding test completed 2.05 open turns in 140 touch samples, no blocked samples, exact checked save/Undo. A three-room side wing on a 0.1-curvature strip increased its actual width by about 7%, versus about 67% without compensation.

## Gesture responsiveness

The 320-room local model growth peak fell from 114 ms to 27 ms in matched earlier touch comparisons. In the current 320-room broad clay test, an attempted pull previously had 12 of 23 samples constrained; with safe local strain and unlinked whole-footprint sliding, all 23 received samples were applied without blocking. An overreaching linked middle grip follows a feasible hinge direction, reducing hard stops in the matching model fixture from seven to two of 20 samples; the entire far branch and actual doorway remain fixed before and after held growth. The first cold render of a new deformation remains a separate latency hotspot. Rapid pure bends no longer start an invisible interior worker after release (one request to zero in the matched 40-room burst scenario). A soft local moving silhouette needed one world shadow refresh during that drag instead of four lagging refreshes. Retaining the uploaded private group reduced the sampled release draw from 142 to 89 ms; the first cold deformation is still a separate target. Trace native event delivery, coalesced/processed samples, constraint feedback and queued-to-model delay separately; synthetic input timestamps are not device latency measurements. Reproduce with `npm run check:direct-large-shape` and `npm run check:direct-string-anchor`.

## Room planning and furnishing

The room program uses indexed components, exact articulation vertices and prefix/suffix connectivity. Subdivision rescans only the changed logical room. An exact comparison against the previous exhaustive room planner produced identical output hashes for 36-, 128-, 320- and 400-room villas and 45 irregular mixed-storey plans.

| Local CPU matched workload | Earlier | Revised |
|---|---:|---:|
| 320-room partition planning | 1,436 ms | 48 ms |
| 400-room partition planning | 2,632 ms | 77 ms |
| 320-room checked interior at the former 3,000-solid budget | 53,466 ms | 327 ms |
| 64,000 exact floor lookups (64 columns, ten levels) | 1,925 ms | 20 ms |

The 320-room end-to-end improvement combines exact batch certificates, budgeted furniture, doorway clearance, and indexed room planning; the last matched 3,000-solid comparison was 1,580→327 ms with identical shell and furnished hashes. The current shared 6,000-solid guardrail was chosen to accommodate genuinely larger furnished buildings. In a local complete-detail pass, 320 rooms produced 4,794 solids/128 zones in 425 ms, and 400 rooms produced 5,673 solids/149 zones in 647 ms. An actual phone-sized browser test loaded a 400-room house plus an eight-storey tower: the checked background worker took about 1,151 ms, producing 149 furnishing zones, then near-camera room waves materialized the details. This is not a phone FPS measurement or a claim of unlimited buildings.

Reproduce with `npm run benchmark:direct-planning`, `node tools/benchmark-direct-bulk.mjs`, and `BIG_WIDTH=20 BIG_HEIGHT=20 npm run check:direct-large-interior`. The older matched baseline is preserved in Git history.

## Shape and geometry

A checked local preview edits one owner and validates against the immutable start world; a complete ordinary replay is mandatory on release. A matched 200-house CPU benchmark reduced 120 move previews from 705→4.7 ms and 100 bend previews from 538→11.3 ms; saved plans matched exactly. Reproduce with `node tools/benchmark-direct-shape.mjs`.

Articulated sections share exact band coefficients. In a matched 331-piece, 107,805-vertex furnished strip, 18 scalar deformation updates took 191–220 ms versus 121–138 ms using shared coefficients; position and normal buffers were byte-identical. Canonical construction panels use 12 triangles for precise wall, floor and roof-plate contact while retaining rounded decorative details. In the same 331-piece strip, tessellated vertices fell from 107,805 to 85,627 (21% less); the scalar and band buffers remained byte-identical. Exterior clay replaces its moving settled caster with a cheap soft live silhouette; the static shadow map no longer trails behind a dragged building and is restored on release. Reproduce with `npm run benchmark:direct-joints`, `npm run check:direct-joints`, and `npm run check:direct-quick-clay`.

For a matched earlier actual two-room elastic pull into four rooms, checked next-section preparation and local retained furniture reduced sampled worst topology frames outside from 92.5→11.6 ms and inside from 100.6→23.3 ms. These are local observations; large-house scaling remains a separate workload. Reproduce with `npm run check:direct-extrude-perf`.

## Roads, camera, culling and overview

- A matched 260-unit street connecting 80 of 200 houses reduced local median commit from 607→97 ms with identical checked output. Exact cached entrance derivation returned identical answers for 1,200 requests (67.3→0.58 ms). Reproduce with `node tools/benchmark-direct-network.mjs`.
- At mid-distance, the 32-unit live parent hierarchy reduced actual draw submissions from 1,458→1,121 in a 200-house fixture. It can overdraw more triangles; timing depends on renderer load. At extreme zoom the opaque atlas defers invisible 3D reconciliation; exact map hits still edit the checked town. Reproduce with `npm run check:direct-midzoom` and `npm run check:direct-atlas`.
- A matched 200-house partial atlas crossfade submitted one cached world draw during pan rather than 2,105; both variants submitted zero world draws when the atlas was opaque, and restored the same checked edited 3D scene. Reproduce with `npm run check:direct-combined-overview`.
- In an earlier 128-room plus tower camera workload, fine/coarse cutaway batching reduced settled interior pan draw submissions 104.5→70.5; exterior distant ornament tessellation reduced submitted triangles 195,314→80,158. Camera gestures take priority over detailed worker waves. Reproduce with `npm run check:direct-large-pan`. The lens uses independent real projected owner levels; automatic tower side/behind/upper/lower behavior is covered by `npm run check:direct-tower-depth`.

All current user-facing interactions should be checked through the normal browser entry point. Existing [dated benchmark reports](benchmarks/) retain separate prototype/device evidence; rerun the physical A36 before claiming its actual input latency or FPS.

### Connected mesh display costs

The mesh preview compiles reusable facade details into lighter chamfered display geometry, shares the merged GPU authored basis, and omits unpainted overlay faces. Path sections use two exposed semicircle caps and a continuous center strip. Extent validation is cached only for one immutable gesture; dragging away from a blocked extent remains possible. Measure the actual hardware with the built-in profile; the reported CPU frame time is not GPU utilization. Further shell compilation should merge exposed wall/roof runs without coupling interior generation to exterior edits.
