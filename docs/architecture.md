# Architecture contracts

Static browser application: Little Town (child-facing) and Advanced Workshop (precise reusable object authoring). Separate source from display, and static world from future live activity. Clubhouse is a different, untouched repo. [Task index](index.md).

## Layers and ownership

| Layer | Authoritative responsibility |
|---|---|
| `packages/model` | Immutable checked semantic documents, operations, local room/street plans, geometry constraints, reusable asset recipes |
| `packages/camera` | Pure projection, camera commands, zoom anchoring |
| `packages/view3d` | Derived resources, deformation, picking, cutaways, render caches, shadows |
| `apps/workshop` | Input, controls, navigation and persistence adapters |
| `content` | Editable asset/material/example data |
| `architecture`, `tests`, `tools` | Dependency contract, verification and measurements |

Model/camera have no DOM, renderer or random/clock dependencies. Apps use public package entries. Renderer never authorizes a model change. Shared immutable sources are not specialized for any one rendered instance. A checked topology remains meaningful independently of any current GPU mesh.

## Checked world

- Workshop documents own solid primitives, transforms, finishes, separate paint, groups and stable IDs. Little Town v3 saves continuous anchors/yaw, local connected cells, supported storeys, optional deformation, garden references, roads and real exposed-door links. Local cells are not a world grid.
- A gesture has one immutable start-world index and latched intent. Accepted proposals check contact, world bounds and checked derived geometry; release performs full loader validation. Undo holds unchanged record references. Repeated deterministic integer extents reuse gesture-local acceptance/rejection certificates; they cannot keep retrying an identical blocked pull.
- The connected cage shares corners between rooms. Convexity, strain and self-contact projections use previous accepted state; fixed obstacles are general polygons, not per-shape rules. A real path anchor fixes its actual doorstep and isolates unrelated branches; explicit unlink preserves paving. No artificial fixed pivot. Closed legacy rings remain on the ordinary solver until welded migration is verified.
- GPU and CPU evaluate the same bilinear field. Facades extend from their owning face along the physical outward normal, not through an arbitrary ghost tile. Picking returns authored coordinates from the actual triangle.

## Generation

- Exterior and furnished interior are independent checked recipes. Shared asset geometry and material descriptions remain editable; direct display may choose smaller visual representations without weakening model correctness.
- Exterior fragments reuse immutable local neighborhood recipes; generated decoration and paint use stable spatial budgets. At a detail cap, remove only independent optional ornaments, not windows, structural parts, furniture, or the building style. Ordinary Workshop limits remain intact.
- Logical room connectivity, wall-inset floors, circulation and actual entrances constrain furniture. Every furniture group has a shared rigid similarity transform fitting its actual deformed support floor, not a possibly distant recipe-owner cell.
- Visible interior generation takes priority; background generation happens only after quiet release. Worker results are derived cache entries, never plan changes. No hidden furnished GPU meshes are built during an exterior drag. Visible cutaways assemble in bounded waves; retained sources and off-scene caches are bounded.

## Rendering

- An owner is a semantic record, conservative bounds, transform and optional resident template. A template uses immutable local source geometry and ref-counted derived buffers; active Sculpt has exclusive mutable pose resources. Instancing composes local and owner transforms; no permanent per-piece world matrix. Camera-visible chunks materialize exact sources on demand; offscreen templates can be deferred or evicted once no resident batch references them.
- The cage shader uses compact field data to deform already-compiled geometry. Shared merged authored GPU buffers avoid a second copy. CPU picking poses allocate only when needed, leaving the immutable basis untouched. Picking/cutaway CPU maps are identical to displayed geometry. Small ornaments have a 44-triangle chamfered display representation; only painted islands generate overlays; paths use exposed capsule surfaces.
- Cache tiers: camera-local fine/broad batches; optional projected color+depth static tiles with bounded residency; existing full overview for static far views; actual Canvas2D semantic atlas at extreme zoom. Cached static depth composes with live geometry; tile changes invalidate affected projected bounds including shadows. Experimental tile mode has ordinary live rendering fallback. Dynamic activity must not force all static geometry to rebuild. Future moving actors are not implemented.
- Desktop connected mesh can use real deforming shadows on a bounded cadence; proxy remains selectable and is the conservative phone default until device evidence. Model and renderer use the same deformation for shadow depth. Material and view changes invalidate affected visual caches.
- Cutaway is a camera lens with explicit switch, retained zoom anchor, projected floor selection and actual interior depth. Never infer a floor from ground footprint alone.

## Verification

`npm run check` is the protected fast suite. Run relevant actual browser regression from [index](index.md), not every historical experiment. Architecture checker enforces dependency rules, approved worker/HTML entries and pinned vendor hashes. Do not weaken invariants to pass tests. Benchmarks record hardware/context, not thresholds. [Performance](performance.md) is current evidence and reproducible commands, not a changelog.

Persist only current checked semantic records. Ordinary town, mesh preview, references and advanced cloud saves retain separate keys. User town files/profiles stay private. Validate exact published head/tree and all changed runtime bytes. [Saving](saving.md).

## Runtime URL identity

All local script/CSS imports and HTML/worker entry URLs share `runtime-version.json`. Run `npm run runtime:stamp` when releasing; `npm run check` rejects incompatible stamps. Different query strings represent different ES module instances, duplicating caches and invalidating identity-based fast paths. Isolated art, apartment, and race views load dynamically only when requested.
