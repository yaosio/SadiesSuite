# Initial building kit
Five generic geometry shapes: block, slab, cylinder, sphere and wedge. None is assigned a use (a slab can be wall, floor, shelf, or anything else). All are independently sized/rotated/recolored through the same validated commands, and a set of placed pieces is serializable, versioned data. The first model supports moving, resizing, rotating, painting, duplicating, deleting, undo/redo and local browser autosave. Assembly grouping/reusable export is a future deliberate milestone.

The snap preview uses generic contact normals and support extents; a near-axis face snaps tangential coordinates to a quarter-unit grid without moving the contact coordinate. Snap off leaves tangential coordinates free. This first step is not an arbitrary-mesh Boolean or perfect collision system. Pieces can be lifted or placed freely; none of the shapes requires a specific host type.

Art: rounded meshes, soft painted materials, wood, plaster and stone, original small static textures. Geometry and materials are shared across instances. Demand-rendered workbench updates shadows only after committed document changes. Verify the geometry is centered, extents normalized and shared, and sample actual placements in browser. Future asset detail should be evaluated on real target hardware before raising complexity.

UI: small floating controls with picture-based shape tray and direct interaction. Contextual edit panel appears only for a selected piece. View status and compass respect fullscreen safe-area insets.
