# Current design

A child should make a surprising, beautiful little world with almost no instructions; an adult or AI should be able to use the same real checked geometry. Little Town is playful direct creation, not CAD, city management or a hidden procedural master plan.

## Little Town

- **Build:** tap ground for one piece; tap a side/nearby exposed edge or drag from a house to extend it. A tap on a visible roof adds a supported room above. Buildings face roads, and connected pieces can bend along the street. Each house has a stable architectural appearance: pitched, hipped, rounded, tiered or terrace roofs; coordinated wall finishes, window treatments, porch, lantern, ornamental balcony and planting details. Exposed faces and supported floors determine where details fit, with no extra tool or random changes during shaping.
- **Path / Garden:** draw under your finger. Start a path at a house or draw toward its nearby doorway to snap deliberately. Nearby unlinked small houses can turn; a large house can move an unpinned doorway to a clear exposed wall near the new road without rotating. Existing connected or deliberately pinned entrances stay put. Gardens place reusable plants and furniture.
- **Shape:** pull a roof up/down to add/remove supported storeys in the grabbed column; drag sideways on the roof or grab the visible floor to move; grab an exposed wall or floor rim and pull to grow/shrink the one grabbed room’s wing. The mesh stretches elastically between real checked room additions and settles on release. At a terminal end, sideways drag bends the house while outward or inward drag extends or shrinks it, including both in one gesture. A short pull or diagonal drag on another exposed wall bends its local neighborhood without moving distant rooms; longer perpendicular pulls snap into real room additions. Grab the body to translate. A little resistance and hysteresis make room snaps intentional. Grab a door or its step (the touch target is forgiving) to slide and pin it. Tap to pin/unpin without relocating it; the selected pinned door has a small badge. No floating edge handles or second Shape mode. Invalid placements cannot overlap other houses or paving.
- **Erase:** remove roof/room pieces top-first, paving or garden objects. Untouched shapes and user-drawn paving remain; Undo reverses one whole gesture.
- **Explore:** pinch/scroll toward a house to reveal interiors gradually from a wider view. Drag to pan inside, tap Build to close, and choose another floor through the contextual floor arrows. At extreme zoom a legible atlas emphasizes the actual streets, footprints and unconnected buildings; path drawing can start/end at chosen markers. Two-finger navigation, Turn and Home remain available.
- Houses support up to 128 room modules across eight storeys. Exterior construction does not generate furnishings; zooming into a house requests its checked interior on a background worker. During a shape drag, existing compatible room details are retained and new furnishing is deferred until release.
- Purposeful interiors: real linked entry, common circulation, separate kitchen/bedroom/bathroom when usable, furniture against appropriate walls, clear door approaches and a house-wide palette.

The world is 512 × 512 units, with explicit room, floor and record budgets. The 2.5-unit room module is local to each house, not a world lattice. The whole arc-shaped house remains real editable geometry; the renderer's brief spring motion is display-only.

## Advanced Workshop

The precise authoring tool edits reusable primitive geometry: drag, resize, snap to visible geometry, group/move, choose base finishes and independently paint surface art. It retains its validated project format and optional parent cloud-saves. See [model contracts](model.md) and [saving](saving.md).

## Direction

Refine direct creative play and useful reusable assets before expanding scope. Avoid adding permanent controls unless they unlock meaningful play. Use actual user feedback, inspect visible results, and measure expensive paths. Existing prototype/reference modes remain accessible, not the primary design.
