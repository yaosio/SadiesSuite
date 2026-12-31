# Toy Town visible-world rendering (0.9.6)

Toy Town retains every validated editable piece in its logical model. The viewport creates meshes only for a conservatively padded orthographic projection of their world bounds, extended to include possible visible shadows. Exact joins are still derived from the whole model; cutaway-hidden pieces are omitted and moving assemblies are forced into the realized set. The advanced Workshop has unchanged full rendering. Camera changes and viewport resizing recompute the visible set; no view change modifies the document or saved layout.

Verified projection tests cover all four angles, near/far zooms, rotated convex geometry, offscreen shadow casters, hidden/forced pieces and a 128-plot example. This is visual streaming, not yet independent world chunks or image-tile compositing.

At the owner's request, the experimental shared model budgets are doubled to 3,000 pieces, 2,400 paint strokes and 24,000 paint samples. The plot count limit is now the actual finite build-area capacity (25 by 25 by 5), not the former arbitrary 128 plots. Collision checks, per-stroke safety and the 1 MiB portable document file limit remain. Larger maps eventually need local chunk updates and separate chunk exports rather than one ever-growing model.

The opt-in test URL has independent local storage and backup. Its Fill button loads a precomputed deterministic layout containing 188 plots and exactly 3,000 pieces, replayed through the ordinary validated generator; it does not bypass limits.
