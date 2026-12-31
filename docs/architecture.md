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

## Authoritative model

The ordinary Workshop document has editable primitives, stable IDs, finite transforms, materials, surface artwork and flat groups. The canonical checked document is deeply immutable. Stable normalized room and upper-storey arrays retain identity through topology-preserving gestures; structural extents, storey lookup and recipe keys reuse those certified identities. Support, collision and group constraints belong to the model, never the renderer. See [model contracts](model.md).

Little Town saves a versioned semantic plan: continuous world anchors and yaw, connected local room cells and supported storeys, local deformation, garden assets, road segments and doorstep references. Local cells are not a world lattice. A house derives the same checked ordinary local 3D model; the smoothstep field, circular arc or articulated strip maps its connected geometry into the world. Physical collision uses conservative spatial envelopes, with finer certified bounds for nonlocal curved contacts. Joined end faces require exact matching position, tangent and reciprocal support before their walls can be omitted.

Shape previews check one changed owner against the unchanged start-world index. Release performs a complete ordinary loader replay; a rejected proposal leaves the committed world intact. Undo reverses a gesture. An entrance pin preserves a deliberate exposed doorway, independently of a road link. A linked doorstep is a physical anchor for a clay pull: its point remains fixed, with the opposite branch unchanged. An explicit detach flag prevents incidental reconnection while preserving the path. Roads form a ground-surface union; automatic approaches have explicit ownership. Street connections validate affected owners locally and replay the completed batch once. Deletion retains unrelated IDs and user-drawn paving. See the [direct-town specification](decisions/direct-brush.md).

## Derived structure and interior

- Stable house family, variant and exposed faces select reusable roof, wall, window, entry and accessory recipes. Canonical flat construction panels give exact flush contacts between load-bearing parts; rounded decorative geometry remains shared.
- Exterior recipes contain no furnished interior program. Detailed room purposes, dividers and furnishings are derived independently from semantic topology and the actual doorway, checked for wall support, circulation and door clearance. Indexed logical components, articulation vertices and prefix/suffix connectivity score room divisions without rescanning unrelated rooms.
- Exact bounded exterior fragment reuse keys the local semantic recipe, neighboring support and exposed faces; immutable fragments are assembled with fresh identifiers and certified through the ordinary validator. Complete eligible recipes are checked in bulk with exact spatial/prefix certificates; ordinary sequential evaluation remains the authoritative fallback. Furnishing respects the actual structural budget and prioritizes essential room groups before optional decoration.
- Detailed interiors are not calculated or materialized during an exterior shape gesture. The dedicated worker may prepare the last edited checked local model after release and a quiet interval; new editing cancels background work and a visible cutaway takes priority. No invisible interior meshes are created. The renderer materializes it in bounded camera-prioritized waves; only unchanged local neighborhood pieces may survive a topology preview. Changed seam faces invalidate retained furnishing near the opening.

## Rendering and interaction

The renderer consumes immutable model snapshots and derives owner templates and spatial instance batches. It reconciles changed collections, not the entire town. Shared settled templates are immutable; a held Shape owner has exclusive render buffers. Same-topology edits update those buffers and transforms in place. Source geometry, index/UV/material buffers and rigid instances are retained across compatible changes; only changed sections and instance slots are prepared or transferred during a room-count change. Local collisions check changed envelopes against the immutable start-world index; release still fully revalidates the resulting plan. Retargeted buffers are exclusive to the held owner. A bounded cancellable warmup prepares the actual local or articulated section axes for the held/nearby owner, never the whole town.

All deformable shapes use the same model field. Indexed local tessellation places shared edges on common bands. Joint position and Jacobian coefficients are affine across strips; evaluating them once per longitudinal band avoids per-vertex trigonometry. Scalar evaluation remains an independent numerical reference. Geometry bounds include the actual stored vertices. Ref counts and reconciliation control resource disposal.

The independent cutaway switch defaults to exterior roofs visible. When enabled, the lens uses projected actual rooms, floors and roofs, preserving physical zoom anchors; up to three visible owners derive their own floor. Only a deliberate specific floor pick overrides that owner. Opaque furnishings retain depth writes; uneven lower wings reveal at their own supported levels. Large cutaways share fine/coarse spatial instance tiers, one active at a time, and one unchanged large interior may remain off-scene for reuse.

Live wide views use 16-unit chunks and 32-unit parent batches. Settled overview captures are exact rendered images reused only while valid; capture waits until navigation is quiet, and temporary cold-capture batches are released. At extreme zoom the Canvas2D atlas uses actual model footprints, roads and markers, skipping invisible 3D reconciliation until return. Distant ornamental geometry is a rendering approximation; close picking and authoritative geometry remain unchanged. Non-casting paving changes do not redraw shadows. Articulated clay throttles exterior shadow refresh while moving and restores the exact shadow on release. Native two-pointer samples coalesce once per frame.

## Persistence and scope

The advanced project/file format, optional authorized cloud storage, direct-town v3 local save, and older reference modes have independent keys. Older direct saves migrate without deleting their original keys. See [saving](saving.md) and [reference modes](legacy.md). Do not claim portable runtime export, stairs, multiplayer, unlimited city size or first-person traversal: those are not implemented.

## Verification and performance

Use `npm run check` for the fast model/catalog/architecture suite. Test a changed interaction through its actual browser entry point; choose relevant browser regressions rather than repeatedly running unrelated apps. Verify a protected PR's exact head and deployed runtime bytes. Keep cache keys current through transitive imports. See [performance](performance.md) for reproducible workloads, timings and limitations.
