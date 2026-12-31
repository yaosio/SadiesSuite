# Architecture

Sadie's Suite is a static browser application with a child-facing Little Town and an independent Advanced Workshop. The original Sadie's Clubhouse repository is not part of this project. No Map Editor, Activity Editor or first-person game exists here yet.

## Boundaries

| Directory | Responsibility |
|---|---|
| `apps/workshop/` | Input, controls, persistence adapters and application wiring; separate advanced, direct-town and reference entry points |
| `packages/model/` | Pure serializable documents, checked commands, semantic room/street plans, collision, asset and furnishing recipes |
| `packages/camera/` | Pure camera commands, projection/inverse projection, zoom anchoring and conservative fit |
| `packages/view3d/` | Derived Three.js scenes, resource ownership, picking, animation, cutaways, instancing and overview cache |
| `content/` | Editable household descriptors, materials and reproducible example documents |
| `architecture/`, `tests/`, `tools/` | Dependency policy, correctness checks and actual browser/benchmark entry points |

Apps may import shared public package entries, not internal model modules or other apps. Model and camera have no browser, renderer, clock or random dependencies. Content is data, not executable code. The renderer cannot authorize an edit. Both user and future AI tools use the checked model boundary.

`tools/check-architecture.mjs` parses imports, reexports, permitted worker and HTML entry points, approved literal release cache keys, pinned vendor hashes and forbidden escape hatches. The protected GitHub verification workflow runs the fast checks. Changes to validation or dependency rules require an explicit design decision; a red test is not a reason to weaken a check.

## Model and rendering

The ordinary Workshop document contains editable primitives with finite sizes/transforms, stable IDs, materials, surface artwork, flat groups and strict support/collision constraints. Canonical validated output is deeply immutable. Optimizations only reuse proven canonical records, exact command prefixes, or mathematically valid broad-phase separation. [Model contracts](model.md) describes the checks and standard asset recipe.

Little Town's default direct plan is a different, versioned semantic document: continuous world anchors and yaw, connected local room cells, supported upper cells, bounded curvature, garden assets, road segments and doorstep references. It is not a global grid. A house recipe generates the same ordinary checked local 3D model; the injective circular-strip map deforms its connected geometry consistently. The spatial index checks conservative oriented envelopes of the actual curved footprint. Shape previews read the unchanged start index, validate the changed owner against surviving roads and other owners, and replay the complete loader once on commit. A rejected proposal leaves committed geometry untouched. See [direct-town specification](decisions/direct-brush.md).

Ownership is explicit. Undo restores a whole gesture; deletion retains unrelated IDs and user-drawn paths. A linked house's entrance and doorstep must agree geometrically. Roads are a ground-surface union, not solid room meshes. House appearance derives from the persisted family/variant and actual exposed faces, allowing reusable checked roof profiles and facade details without changing cells, doors or collision envelopes. Furnishings use room-purpose and support checks; door clearances, wall orientation and conservative circulation are checked before the ordinary builder accepts the resulting model.

The renderer derives static owner templates/instances by spatial chunk. Transient spring transforms do not modify authored data. Bent and elastic templates share indexed local tessellation (position, normal and UV identical vertices only). A grabbed owner is drawn separately from static chunks; same-topology Shape samples update exclusive template and cutaway vertex buffers and transforms in place, retaining material and index buffers. Shared settled templates are never mutated. Section bounds are derived from the stored vertices, and changed geometry still follows the same checked arc. A bounded idle job prepares the nearest visible Shape house, cancelled on gestures; there is no town-wide warmup. Exact strip-aligned translated sections share normalized tessellation. During straight extrusion only the terminal strip deforms, while unchanged pieces retain their source geometry and are batched together with it. A changed room count reuses exact matching exclusive source meshes and cutaway materials, updating only the changed geometry ranges. Resource references control disposal; inactive dynamic join geometry is pruned after chunk reconciliation. Close-up inspection substitutes checked furnished geometry and fades occluders without moving it to a separate scene. Distant settled views reuse the exact rendered overview where resolution and coverage permit. New overview captures wait until the camera gesture completes; pure panning reuses existing valid caches. Intermediate wide live scenes can use precise coarser static batches without changing geometry. Two-finger samples are coalesced per frame and use a small pinch deadband. At extreme distances a derived Canvas2D atlas emphasizes actual geometry and roadway connectivity; the full atlas skips invisible 3D rendering, while the ordinary model and checked path editing remain authoritative.

## Persistence and scope

The advanced project/file format, optional authorized cloud storage, direct-town v3 local save, and older reference modes have independent keys. Older direct saves migrate without deleting their original keys. See [saving](saving.md) and [reference modes](legacy.md). Do not claim portable runtime export, stairs, multiplayer, unlimited city size or first-person traversal: those are not implemented.

## Verification and performance

Use `npm run check` for the fast model/catalog/architecture suite. Test a changed interaction through its actual browser entry point; choose relevant browser regressions rather than repeatedly running unrelated apps. Verify a protected PR's exact head and deployed runtime bytes. Keep cache keys current through transitive imports. See [performance](performance.md) for reproducible workloads, timings and limitations.
