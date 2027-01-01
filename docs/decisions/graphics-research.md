# Graphics research: experiment queue
2027-01-01 · design hypotheses, not measured game improvements.
Target: WebGL2 on Galaxy A36; desktop 7700X/4070 Super as second device. Preserve tactile sculpt, arbitrary layouts, close detail and future animated objects. Keep experiments separate until tested.

## Baseline and acceptance
- Current crockery hierarchy fixture: 2,673 placements / 24 types; matched close view 96,820 triangles, reusable parts 127 calls / 597 KB vs exact leaves 13 calls / 829 KB (tracked CPU buffers). User observed the call-count improvement on A36. Neither memory count includes driver allocations. Exact leaves avoid simplification but duplicate some shared source geometry.
- Live town is not yet using this experimental hierarchy. Existing direct renderer already has spatial indexing, retained rendering, cached shadows, GPU warp, lazy interiors; do not reimplement them blindly.
- Compare identical camera paths/cuts, model hashes, appearance and editing results. Measure count of API submissions, logical draws, triangles, cold bytes, peak/retained buffers, CPU p50/p95/max, frame intervals, input age, and supported GPU timer queries independently. Include cold/warm, phone/desktop, dense non-repeating world (2,715-room replay), one active edit, towers, cutaway, and mixed moving/static objects. Avoid extrapolating software Chromium CPU timing into mobile FPS.

## 1. Shared-buffer submission (first experiment)
**Source:** [Khronos WEBGL_multi_draw specification](https://registry.khronos.org/webgl/extensions/WEBGL_multi_draw/).
**Fit:** `packages/view3d/geometry-hierarchy-view.js`, `hierarchy-compact.js`. Exact leaf batching lowered calls but spends memory; reusable parts already carry compact pose IDs and share original meshes.
**Try:** group compatible opaque geometry in pooled vertex/index buffers (account for absolute index offsets and 16/32-bit tradeoff); submit ranges via multiDrawElementsInstancedWEBGL. Shader uses gl_DrawID to look up per-draw decode bounds, color and instance-table offset; gl_InstanceID selects the correct existing pose. Avoid relying on draft base-instance extensions. Keep transparent ordering and shadows separate. Probe actual browser extension support and shader compilation; exact-leaf and reusable-part fallback mandatory. If unsupported, choose per-leaf shared parts vs baked exact batch by union of resident buffer cost and submission count, not globally. Test whether buffer pooling and shader fetch overhead outweigh submission savings.
**Gate:** identical triangle multiset/decode tolerances and images; compare existing two modes vs new mode on the same fixture. Count API submissions separately from underlying GPU draws. No unconditional memory or GPU-speed claim.

## 2. Optimize vertex/index locality and storage
**Sources:** Hoppe, [Optimization of Mesh Locality for Transparent Vertex Caching (SIGGRAPH 1999)](https://www.hhoppe.com/proj/tvc/); [meshoptimizer pipeline / codecs](https://meshoptimizer.org/); [EXT_meshopt_compression](https://github.com/KhronosGroup/glTF/blob/main/extensions/2.0/Vendor/EXT_meshopt_compression/README.md).
**Fit:** `tools/build-geometry-hierarchy.mjs` already uses meshoptimizer simplification and quantized, gzip-compressed packs. Exact vertex dedup alone did not help the crockery data.
**Try:** offline cache-aware triangle ordering then vertex-fetch reordering before packing; compare meshopt compressed streams with existing gzip (including codec+gzip) on actual pack sizes, decode/upload and cold latency. Use separate position-only shadow indexing only where topology/warp/opacity allow shared positions; benchmark rather than allocate another index buffer unconditionally. Avoid overdraw reordering by default on tiled mobile GPUs. Preserve alpha order, winding, flat attributes, deformation weights and silhouette.
**Gate:** exact opaque triangle multiset with attributes, same visual and normal accuracy, no material changes, reduced bytes or measurable time. The original index order oracle needs a multiset oracle for this experiment.

## 3. Scale the hierarchy to independent editable towns
**Sources:** Karis, Stubbe, Wihlidal, [Nanite SIGGRAPH 2021 course](https://advances.realtimerendering.com/s2021/Karis_Nanite_SIGGRAPH_Advances_2021_final.pdf); [NVIDIA cluster LOD reference implementation](https://github.com/nvpro-samples/vk_lod_clusters/blob/main/docs/lod_generation.md); Assarsson/Möller [Optimized View Frustum Culling](https://www.cse.chalmers.se/~uffe/vfc.pdf).
**Fit:** current hierarchy chooses a resident projected-error cut and skips descendant tests for fully visible owners, but the fixture scans repeated owners and shares the same block. Direct town has independent layouts.
**Try:** spatial BVH over actual owner bounds with inherited satisfied plane mask, last rejecting plane first; re-fit only dirty bounds. Separate shared asset hierarchy, building shell chunks with boundary-locked simplification and dependency-coherent cuts, and active edit overlay. Prioritize visible missing packs by projected error reduction per byte; retain ancestors until replacement data arrives. Use coarse selection for distant groups, not every tiny cluster. Reuse baked GPU buffers for static surfaces while animated pieces remain dynamic. No full native Nanite port; no mandatory WebGPU.
**Gate:** exhaustive visibility oracle; no seam cracks or missing buildings at partial residency, large independent world; track traversal CPU / upload spikes / memory; no edit-wide rebuild.

## 4. Avoid drawing hidden buildings, not just offscreen ones
**Sources:** Bittner et al., [Coherent Hierarchical Culling (2004)](https://www.cg.tuwien.ac.at/research/publications/2004/Bittner-2004-CHC/); Hasselgren et al., [Masked Software Occlusion Culling (HPG 2016)](https://fileadmin.cs.lth.se/graphics/research/papers/2016/culling/).
**Try:** conservative low-resolution CPU depth coverage from actual large opaque surfaces, test large hidden chunks; reuse visibility to order work, never trust stale occlusion after edits/camera change. Don't fill empty courtyards with box occluders; transparent/cutaway walls, moving buildings and active edits cannot be unsafe occluders. No synchronous GPU readback or per-object blocking queries. Dense streets/towers may benefit; sparse garden probably won't.
**Gate:** zero falsely culled visible pixels against unculled depth/ID reference (allow conservative extra draws); only keep if saved rendering exceeds CPU rasterization cost on phone.

## 5. Cheap and consistent mobile shadows / passes
**Sources:** [Samsung Galaxy GameDev OpenGL ES recommendations](https://developer.samsung.com/galaxy-gamedev/resources/articles/opengl.html); [Khronos tile-based renderer guidance](https://docs.vulkan.org/guide/latest/tile_based_rendering_best_practices.html).
**Try:** audit actual pass counts and bandwidth before lowering quality. Keep existing static shadow/cache gains; isolate live sculpt/moving casters, test dirty shadow regions/caster lists, depth-only compatible geometry, and reduced shadow refresh only if it remains attached visually. Avoid unnecessary offscreen resolves/framebuffer switches, readbacks and texture uploads. Adaptive pixel ratio is a fallback; benchmark equal quality first.
**Gate:** same lighting intent and stable shadow feedback, especially bend/release; actual frame cadence and device timings.

## 6. Faster sculpt collision without new special cases
**Sources:** Müller et al., [Position Based Dynamics (2007)](https://diglib.eg.org/items/deb0a7a1-2ddf-496f-889a-fe0df1feeb73); Macklin et al., [Small Steps in Physics Simulation (2019)](https://mmacklin.com/smallsteps.pdf); [Hierarchical PBD (2008)](https://diglib.eg.org/items/36663f6c-4b67-4a52-9657-3ace794da950).
**Fit:** `direct-cage.js`, `direct-graph-lab.js`, `continuous-space.js`; older input samples showed validation spikes; general cage behavior is already liked.
**Try:** short bounded substeps rather than more retries; amortize broad-phase candidates across conservative swept envelopes and requery on envelope escape. Investigate coarse-to-fine long-range constraint propagation if large cages still scale poorly. No wholesale physics replacement; topology changes make fixed-factorization solvers unattractive. 
**Gate:** private stress save replay locally, synthetic public fixture; contact/strain validity, anchors never twitch or detach, reverse away from contact, no tunneling, p95 shape input and release latency. Preserve felt behavior, not only model speed.

No promise that every technique wins. Adopt one experiment at a time, retain fallback, measure real device, discard regressions.
