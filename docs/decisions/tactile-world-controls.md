# Tactile object controls
The workbench is the primary interface. Building and camera tools start collapsed; selection actions appear beside the selected object. No permanent property inspector.
- The renderer projects each local dimension axis into screen space. The input controller uses that projection to turn a finger's movement into a dimension change; the pure model clamps and snaps the size, holding the opposite face fixed.
- An in-progress movement, resize, or paint stroke derives a temporary document using the same model command validation as committed changes. Rendering displays those actual pieces, not a duplicate ghost. The persisted document and history stay unchanged until release; cancellation drops the preview.
- Ray intersections are ordered nearest-first and deduplicated by piece. Repeated taps or the small stack button cycle intersected pieces without switching the camera.
- Paint strokes commit all touched pieces atomically with one undo, leaving their finishes intact.
- Tool panels and camera controls are mutually collapsed to reduce occlusion; the object handles retain touch-sized targets.
- Fast pure-model tests exercise dimensions, rotation, bounds, snapping and batch painting. Browser smoke tests exercise the actual pointer interface, including touch on phone and tablet.
