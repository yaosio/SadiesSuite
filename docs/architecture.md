# Architecture and enforceable constraints

The goal is to let content grow without growing the engine or forcing every change to retest the entire game. The current fast gate enforces dependency boundaries and entry points, pinned vendor hashes and banned escape hatches. Model tests cover the applicable contracts; some future features below are not yet implemented.

## Proposed boundaries

One repository, independent apps, shared small packages. Create a directory only when work actually starts there.

- `apps/workshop/` — advanced authoring and the child-facing Little Town, with separate entry points and saves.
- `apps/map-editor/` — later, world placement UI.
- `apps/activity-editor/` — later, declarative gameplay configuration.
- `apps/clubhouse/` — later, runtime/playing.
- `packages/model/` — plain, versioned data and edit commands; no browser, renderer or app imports.
- `packages/assets/` — validated asset import/export and canonical asset registry, only when needed.
- `packages/view3d/` — shared rendering adapter when actually needed, never the authority on saved data or rules.
- `content/` — asset definitions, models and example documents; data, never executable scripts.
- `docs/` — concise design, decisions and constraints.

Dependencies go downward from an app to allowed packages, never between apps; the domain/model layer cannot import a renderer or browser. Do not add empty frameworks or abstraction merely because a future app *might* need it.

## One source of truth

The project is serializable, versioned data: asset references, node IDs, transforms, material settings, typed local attachments and future behavior/room metadata. The rendering layer derives the visual scene from that data. The UI and future AI adapter both call the same validated edit-command interface. No direct edits to the scene graph as a substitute for editing the model. Imported files are untrusted data, never executable code.

Commands are deterministic, validated before commit, atomic, and undoable. IDs and references must be valid; numbers finite; units explicit; scale positive; no orphan references or unsupported versions. Snapping resolves a preview transform and applies the same checked transform on commit. Free placement is an explicit operation, not a validation bypass.

## Constraints and automatic evidence

| Rule | Check to establish when first applicable |
|---|---|
| App modules never import other apps; core model has no DOM/WebGL/Three dependency | Dependency-graph test using parsed imports, including dynamic imports and reexports. Restrict allowed dependencies; run in CI. |
| All authored edits use the model-command boundary | Public API exposes validated commands and read-only snapshots; forbid internal model imports from adapters/UI, test rejected commands preserve state. |
| Saved documents use a versioned schema | Schema validator and positive/negative fixtures; save/load round trips, reject malformed and unsupported documents. |
| Snapping is independent of camera and has no hidden state | Pure geometry tests for grid, face alignment, rotation, invalid targets, repeated application and undo. |
| Assets are data; no imported executable scripts or remote resource execution | Import validation and rejection fixtures; budget checks on size/geometry; reject external references by default. |
| One feature can be developed without retesting unrelated apps | Fast package tests and changed-component tests, dependency-aware selection, a small cross-component compatibility suite. Full checks on relevant contract changes or periodic CI, not a mandatory whole-game browser tour for each model. |
| No hidden check exemptions | A single documented check entry point; no skipped/disabled checks in production paths; checker self-tests with known forbidden examples. CI must fail for violations; review changes to rules, tests, build and CI together. |

### Enforcement, not paperwork
Before shipping the first feature, implement the few applicable rules and a CI check that actually fails on deliberate violations. Use branch protection with the check required where GitHub allows it. Record intentional changes to architecture constraints in a decision log and show the owner the reason; do not silently relax validation, add exception lists, or edit checks merely to get a green result. Anyone with repository admin access can change the rules, so this is reviewable enforcement rather than a claim of absolute tamper-proofing. Avoid creating dozens of checks that do not prevent a real failure.

## Content pipeline
Workshop's edit format is separate from runtime-ready render assets (e.g. GLB plus validated metadata). A created object may be placed many times, with geometry and material reuse. Edits to ordinary assets do not modify the engine. Later Map and Activity editors consume the same IDs and compatible contracts. Do not prematurely implement those editors; demonstrate the Workshop first.

## Continuous growth boundary

Little Town uses a separate versioned semantic plan in the shared model: streets, frontage references, editable asset identities and transforms. Import and growth commands use the same checked continuous footprint, access and street predicates. World positions are continuous; a spatial hash is only an acceleration structure. A growth house is a validated ordinary Workshop document, rigidly transformed as a whole in the renderer; no direct arbitrary-yaw editing of individual legacy solids. The renderer handles instancing and paving visualization but cannot authorize a placement. See [continuous growth](decisions/continuous-growth.md) and [storybook growth](decisions/storybook-growth.md). Version 2 retains a checked seed/frame and stable source IDs for a latent street-and-lot scaffold. Assets only instantiate for revealed records; a contextual repaint preserves source reservations and invalidates append-only lineage if an existing placement changes.

The default Toy entry uses one explicitly allowlisted static module router for direct, storybook and free-growth modes; the legacy prototype remains separately allowlisted. All dependency and geometry checks remain in force. Keep architecture policy changes deliberate and documented.

## Direct creative brush

The direct model stores continuous house anchors and yaw plus checked local connected room footprints and vertically supported upper rooms, independently placed paving segments and explicit garden asset references. It reuses shared continuous-shape predicates and the ordinary Workshop room/furnishing builder. Connected local cells are a house recipe, not a world lattice. All imports and each new or extended home pass geometry checks. Paving is a ground-surface union, not intersecting solid room geometry. The renderer uses chunk-local static instance batches, transient animated rigid assembly display transforms, and a shared exact-scene GPU overview. Stable sparse identities and auto-path ownership preserve independent edits during erase and footprint splitting. Direct-only interior planning maintains a connected common area with private rooms opening onto it, and validates wall-oriented furniture proposals and sampled circulation through the ordinary geometry builder. Legacy generic zone recipes retain their original versions. Ownership and collision remain in the model. See [direct brush](decisions/direct-brush.md).

Linked direct houses persist a validated real exterior entrance and the path record that reaches it. Reorientation plus approach creation is an atomic proposal through the exact world geometry boundary, not an unvalidated render move. Zoom cutaways replace only the selected visible assembly with its checked furnished shell at the same transform; fading materials have no effect on authored geometry or collision.
