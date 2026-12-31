# Little Town: direct model and interaction specification

The player chooses both what and where. A gesture creates one building piece or edits a connected house, draws a path or garden, shapes a house, or erases. All edits use the same pure model/editor, with one Undo per gesture.

## Geometry and records

The `direct-town` v3 plan has seed, monotone road/place counters, sparse stable IDs, explicit garden asset references, short continuous paving segments, and houses with anchor/yaw/style/color/variant/local cells and optional upper cells, bend and linked exterior entry. World bound ±256; cell size 2.5; a house has at most 36 pieces and five supported levels; total road/room/garden record budget 4,000. Import validates all IDs, references, support, geometry and bounds; v1/v2 migrate, with the earlier browser keys left intact. No global placement lattice.

Roads are a ground-surface union. A link names the actual road touching a pinned real doorway. Automatic connectors carry ownership; shared approaches and user-drawn paving are not deleted when another house moves. Later roads may rotate unbound houses around their center or connect through the existing entrance; linked houses retain established connections. A road drawn from a house begins at its real doorstep, and nearby path endpoints may snap to a door. Blocked or existing connections give a short contextual reason.

A bounded circular-strip map on a house's local x/z coordinates forms real connected curvature. For curvature k and local (x,z), the map is `((1/k+z)sin(kx), (1/k+z)cos(kx)-1/k)` with identity at zero; y is unchanged. The model checks positive radial factor and bounded angular span, ensuring the footprint map cannot fold over. Exact sinusoidal extrema bound the curved cell in a conservative oriented rectangle, used for collision with other owners and roads. The ordinary underlying room solid recipe remains checked; deforming all parts with the same injective map preserves their contacts and support. The renderer splits triangles on common local-x bands, applies the map and inverse-transpose normals, and preserves UVs. Rendering approximates the continuous curve with small chords; the world collision envelope is conservative, not a claim of exact curved-solid intersection.

## Editing

A ground stamp searches actual adjacent free local slots, including slight near misses. A wall tap uses its real face. A connected stamp near a bend can solve the compatible tangent/curvature while keeping its pinned doorstep. Deliberate Build extension uses the current local frame. If a curve or extension cannot fit under the validated constraints, it is rejected or a separate valid house is stamped where appropriate.

Shape uses direct exposed wall or floor-rim pulling (no floating handles). The Pull/move action grows or shrinks the touched exposed run; the separate Bend action curves the chosen end. Drag roof/floor body to translate. Both taps and pulls near curved roads attempt a checked local tangent while retaining the original doorstep. A transient elastic strip map follows the finger between discrete room modules; positive elastic extension requires the next strip to pass the same world checks. The canonical saved plan contains only actual rooms and curvature, never transient elasticity. A shape gesture checks a private preview against the immutable start-world index, retaining never-edited owner records; removed automatic approaches are excluded only when their ownership permits. The complete ordinary loader replays once on release. A failed commit restores the start-world. Erase removes upper pieces before the supporting cell; connected components split with stable IDs and preserved mapped positions.

## Interior and render

Ground common circulation remains connected to the real entry; private rooms have direct access and dedicated kitchens are separate from living rooms. Furniture programs use shared catalog groups, wall and door constraints, a coherent palette, conservative sampled clearance and exact builder validation. Compact groups and deliberate open space are valid; no physical stairs or first-person navigation yet.

Deliberate zoom reveals from 0.55 to 1.25, centers the house at reveal scale, and fades the selected floor and occluding upper pieces in the same world. A one-finger drag pans inside; two-finger translation is independent of zoom. Build closes inspection. Contextual floor controls appear only when needed. Home and the initial camera do not automatically cut away houses. Static instances, transient animation, material-batched bent meshes, ref-counted templates and the exact GPU overview keep local changes local.

Playtest via `apps/workshop/toy.html`; `?example=little-town` is a reproducible gesture-built sample. Relevant regressions: `check:direct-town`, `check:direct-shape`, `check:direct-furnishing`, `check:direct-scale`.
