# Continuous one-gesture Little Town (0.10.0)

Owner direction, Dec 31: begin simpler for the child but smarter internally. Drag grows a town; no visible or logical world tile grid. Make locations locally and globally coherent, avoid repetitive random placement, face structures correctly and fill gaps between landscaping and roads. Future moving/reflow is explicitly deferred.

## Model and interaction

`GrowthPlan` v1 stores a seed, street centreline segments, and stable place IDs referencing a street and frontage parameter. Place orientation and full conservative asset envelope derive from the real street tangent. Local +Z is the entrance of the shared house template. Each house has a reserved entrance corridor down to the actual street. Hard checks reject street collisions, obstructed overlaps and invalid data; road proximity permits only centreline junctions with separation away from the junction. A hidden unit-independent hash of 5-unit buckets only prunes pairs before the original continuous geometric checks. New segments evaluate a bounded set of candidate anchors/angles, looking for useful frontage or a connection, and favor nearby style/variety with a mild global scarcity term. There is no obligation to build if no sensible candidate fits. A faraway stroke can start another neighborhood when no street is near; later connections may join it. This is a heuristic growth planner, not a proof of globally optimal city layout.

Distance-based sampling at 3.6 world units makes the same geometric polyline independent of pointer-event frequency. A complete swipe is one transaction and one undo. A second finger commits visible construction as one undo and switches to navigation (0.10.5, owner-reported bug); an untouched preview is discarded and camera-only gestures never change the plan. The remaining finger navigates until all fingers lift. Local saves use a new key. Bounds are explicit for the initial 116-unit-wide experiment; the 1,200 record safety limit is not an infinite-world claim. No migration of old plan required per owner. Retracing a developed frontage checks small real gaps for a single reusable flower pot; repeated swipes are idempotent once the available gap is filled.

## Reuse and performance

Each house is built by the existing checked room recipe (kit 5), with explicit family, color and one of six local variation seeds. Gardens reference actual independent catalog assets. All supported templates have checked conservative envelopes, and arbitrary world yaw/scale applies to an entire rigid assembly, not bypassed Workshop piece validation. The original local model retains editable solids, join hulls and paint.

The renderer uses common geometry and materials, instanced in spatial batches (16-unit chunks) with capacity doubling. A private append-only lineage token permits constant-time verification that only new records need instance updates; undo/reload rebuilds safely. Art overlays share the existing paint atlas. Continuous grass covers the entire surface; connected strip/cap paving and the derived doorstep approach have no exposed unpainted ground tiles. No final-distance image cache or chunk-streamed storage has been claimed. Actual A36 retest pending.

## Entry point and scope

Normal `toy.html` now opens Little Town. Old `toy-legacy.html` retains the previous prototype, saved interiors, example and stress profiler; compatibility query links redirect to it. The advanced Workshop remains unchanged in intent. The separately saved Little Town showcase is reproducible from six ordinary editor strokes via tools/build-growth-town.mjs. The architecture allowlist explicitly covers both pages without relaxing its rules. Retain prior benchmark comparisons; do not compare the new scene's numbers directly with the old fixed fixture.

Moving/reflow, interiors, city districts with complex land uses, and chunked persistent storage are follow-up experiments, not features already shipped. 

## 0.10.1: leave useful openings for later connections

The initial algorithm often made both sides of a main street too full for a later crossing. A local planning preference now reserves occasional green openings once there is sufficient nearby street length, separated from other openings by real distance. Existing buildings are never cleared. A later drag considers those openings among its street anchors, allowing connections to branch out on both sides. Openings derive deterministically from the ordered street records, so reopening a saved plan gives the same planning context. They are not disconnected paving or changes to the hard collision rules. In a check of 48 translated/rotated straight-street scenarios, the crossing swipe produced two branches at the same exact junction without deleting existing streets or places. The example is rebuilt from the same six swipes. Future reflow remains deferred.

## 0.10.2: fit the whole continuous town

The previous minimum zoom was inherited from the legacy toy. At the current growth safety limit a portrait Home view clipped the edges of the city and exposed the finite lawn. Growth now has its own bounded zoom range, exact conservative projected fit from street caps and asset bounds (including target clamping), an extended view frustum and continuous lawn at full overview. The legacy and advanced camera limits are unchanged. The scale browser check seeds independently generated validated fixtures in an isolated test save, drives the actual Home control and checks every conservative projected corner through the real camera state.

## 0.10.3: reuse the real distant scene

The full fitted 420-house fixture requires thousands of instanced batches when drawn directly. For sufficiently distant views, Little Town reuses the shared GPU overview cache with a larger growth-specific atlas and world-centred shadow region. A stable camera pan reprojects the exact source scene from the baked image; the checked model and all meshes remain intact. Close views, insufficient atlas resolution/coverage and active growth use the ordinary live renderer. A changed snapshot, material completion or different angle invalidates the image; stroke release and undo capture the new state. The 2048-pixel maximum texture and legacy overview defaults remain the same. Initial bake has a real cost, and the active-growth path still uses ordinary instanced batches rather than partial image updates.

## 0.10.4: coarser actual meshes at city scale

Wide live drawing and overview capture can now group the same instance matrices, materials and geometry across 4×4 spatial chunks (64-unit groups) instead of 16-unit groups. Close views keep the fine buckets for frustum culling. The broader live grouping is lazy and only selected when the broad viewport covers most of the projected town bounds; out-of-area/near views keep fine culling. New records append to each retained batch set, and undo/load rebuild both from the checked plan. Camera-only cached navigation does not trigger a rebake just because the crop moves. The extra retained instance-matrix arrays are a deliberate tradeoff; no editable geometry, model record, triangle simplification or placement rule changes.
