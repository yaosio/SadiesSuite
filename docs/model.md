# Shared model contracts

The public entry is `packages/model/index.js`. The model is independent of browser, renderer, networking, clock and randomness. Direct worlds use separate semantic records, not a replacement for ordinary Workshop documents.

## Ordinary editable data

Nine primitive types (rounded block, slab, flat construction panel, cylinder, sphere, wedge, cone, dome, pyramid) have bounded positive sizes, finite transforms, compatible axis rotations, stable IDs, material/tint and optional face artwork. The floor boundary, exact solid overlap/contact and fully enclosed pieces are validated; recipes and typed attachments additionally check their real support surfaces. Flat groups only contain real, unique member IDs; group editing and paint operations retain unaffected geometry. Do not accept caller-frozen input as canonical. Shared ordinary limits are explicit: ±100 position centers and 6,000 solids per document; the flat panel is a real convex box used for precise structural contacts, not a visual overlap trick.

Snapping uses actual finite face/contact geometry, not an invisible global lattice or camera-dependent shortcut. Broad AABB or spatial separation may prove that solids cannot overlap; broad overlap is not a collision verdict. Any survivor runs the ordinary exact joined-hull, overlap and containment checks. Grouping, importing, editing and recipe composition have the same checks.

All authored assets are data; independent household pieces in `content/household/` use validated dimensions and typed support surfaces. Their authored reuse is independent of the tool: furniture, gardens, art and appliances are composed with ordinary model additions/paint and accurate support positions. Catalog generation is reproducible and CI rejects stale data. No remote code or special geometry exemption for an individual asset.

## Efficiency without different semantics

Private provenance caches recognize only the model's own deeply frozen validated records and reuse their identity. Untrusted input still takes the full validation route, including global IDs, artwork quotas and group consistency. The ordinary recipe builder may certify a separated document through identical broad-phase predicates, or resume a previously validated immutable exact command-prefix checkpoint; changed commands are replayed normally. A failed build cannot overwrite a good checkpoint. [Direct-town geometry](decisions/direct-brush.md) has a separate shape-preview contract using the same local collision predicates and full release validation.

The view library reuses primitive geometry, derived checked join hulls, textures and artwork atlases. It derives scene and painting state, not authored collision or permissions. Asset exports are not yet a general rotated-world GLB/first-person engine.
