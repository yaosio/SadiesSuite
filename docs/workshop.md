# Workshop — initial design (proposals, not commitments)

## Experience

A child should be able to start with a blank workbench, pick a piece from a picture-based tray, move it around, and see where it will attach before letting go. AI should be able to achieve the same result using the editor's documented operations. The user never has to type code.

### Cameras
- **Restricted:** orthographic/isometric camera with predictable rotation in quarter turns, zoom, pan and a Home button. This is the default proposal.
- **Free:** orbit freely and optionally use perspective. These are camera choices; neither changes placement coordinates or the snap rules.
- Always show the ground, an orientation cue, and the selected piece. Make rotate and move easy on mouse and touch.

### Snapping
- Placement preview: a ghost of the piece, visible contact face or anchor, and a clear indication of a valid attachment.
- Start with ground/grid and face snapping. Use an agreed real-world unit and anchor coordinates relative to each object's local origin.
- Later: named attachment anchors (e.g. a tabletop, door frame, roof edge), compatible orientation, resize handles and rotation steps.
- A clear snap toggle or "free" placement mode. A free camera is not the same as free placement.
- Never silently move a committed asset; offer predictable choices and undo.

### Smart pieces (later)
Imagine placing a door against a solid block. Offer a simple visual choice:
1. **Just attach:** decorative door on the surface; no cut.
2. **Make opening:** if the host supports it, cut a door-shaped aperture.
3. **Make room:** preview a hollow shell using the host's dimensions and sensible wall thickness. Show the interior and let the child resize it before accepting.

Use the existing block's bounds as the starting dimensions, not a guessed hidden interior. On imported arbitrary meshes or an incompatible host, don't assume a valid room can be cut. Prefer explicit authored building-piece geometry or a supported cut operation; ask for a simple choice only where needed. A smart conversion must remain editable and undoable.

### Pieces and imports
- A few high-quality reusable objects can be more valuable than a large library of crude single-purpose code.
- Built-in library: shapes first, then carefully crafted themed pieces, walls, roofs, doors, windows, fixtures, plants and toys.
- Later accept self-contained GLB assets and editable Workshop assemblies. Validate imported files, normalize units, preview and let the user add/adjust attachment anchors. A model without recognized attachment points can still be placed with ordinary surface/grid snapping.
- Protect user originals; edits produce an editable draft or instance. Reuse a definition rather than duplicating its geometry.

## One capability at a time

Proposed development order; refine it together before committing to each stage:
1. Empty workbench, predictable camera and touch-friendly controls.
2. Place, select, move and rotate a few primitive pieces; grid/face snapping, ghost previews and undo.
3. Save/open a small assembly, demonstrate exact round trip, and reuse that assembly.
4. Piece library and import, with documented anchor format and validation.
5. Smart openings and room-shell conversion on supported geometry.
6. Longer-term asset export and first Map Editor integration.

Each slice has a small visible demo and a specific pass/fail check. No speculative full engine, activity editor or town generation yet.
