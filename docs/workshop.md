# Current design

A child should make a surprising, beautiful little world with almost no instructions; an adult or AI should be able to use the same real checked geometry. Little Town is playful direct creation, not CAD, city management or a hidden procedural master plan.

## Little Town

- **Build:** tap ground for one piece; tap a side/nearby exposed edge or drag from a house to extend it. A tap on a visible roof adds a supported room above. Buildings face roads, and connected pieces can bend along the street. Each house has a stable architectural appearance: pitched, hipped, rounded, tiered or terrace roofs; coordinated wall finishes, window treatments, porch, lantern, ornamental balcony and planting details. Exposed faces and supported floors determine where details fit, with no extra tool or random changes during shaping.
- **Path / Garden:** draw under your finger. Start a path at a house or draw toward its nearby doorway to snap deliberately. Nearby unlinked small houses can turn; a large house can move an unpinned doorway to a clear exposed wall near the new road without rotating. Existing connected or deliberately pinned entrances stay put. Gardens place reusable plants and furniture.
- **Shape:** immediately pull an exposed wall or floor rim to grow/shrink the grabbed room’s wing. Hold any part of a building for a moment until it wobbles, then drag freely to bend that neighborhood like clay; distant rooms stay put. A bend never turns into an extrusion during the same gesture. Immediate vertical roof pulling adds/removes supported storeys in the grabbed column; sideways roof or floor-body dragging moves the whole house. Room snaps have gentle resistance and hysteresis. Grab a door or step to slide and pin it; tap to toggle the pin. The selected pinned entrance has a small badge. No floating handles or separate controls. Invalid placements cannot overlap other houses or paving.
- **Erase:** remove roof/room pieces top-first, paving or garden objects. Untouched shapes and user-drawn paving remain; Undo reverses one whole gesture.
- **Explore:** pinch/scroll toward rooms to reveal interiors through the camera’s cutaway lens, including nearby visible homes and actual tall roofs. The visible point stays under the zoom gesture rather than snapping to a house center. Drag to pan inside, tap Build to close, and choose another floor through the camera’s contextual floor arrows. At extreme zoom a legible atlas emphasizes the actual streets, footprints and unconnected buildings; path drawing can start/end at chosen markers. Two-finger navigation, Turn and Home remain available.
- Houses support up to 128 room modules across eight storeys. Exterior construction does not generate furnishings; zooming into a house requests its checked interior on a background worker. Large interiors assemble in gentle visible waves around the inspected room; camera motion gets priority. During shaping, only unchanged room neighborhoods retain existing interior pieces; new furnishing is deferred until release. The next checked room’s affected sections prepare during an outward elastic pull. Lower wings stay visible when inspecting an uneven upper storey.
- Purposeful interiors: real linked entry, common circulation, separate kitchen/bedroom/bathroom when usable, furniture against appropriate walls, clear door approaches and a house-wide palette.

The world is 512 × 512 units, with explicit room, floor and record budgets. The 2.5-unit room module is local to each house, not a world lattice. The whole arc-shaped house remains real editable geometry; the renderer's brief spring motion is display-only.

## Advanced Workshop

The precise authoring tool edits reusable primitive geometry: drag, resize, snap to visible geometry, group/move, choose base finishes and independently paint surface art. It retains its validated project format and optional parent cloud-saves. See [model contracts](model.md) and [saving](saving.md).

## Direction

Refine direct creative play and useful reusable assets before expanding scope. Avoid adding permanent controls unless they unlock meaningful play. Use actual user feedback, inspect visible results, and measure expensive paths. Existing prototype/reference modes remain accessible, not the primary design.
