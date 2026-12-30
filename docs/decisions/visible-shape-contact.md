# Visible shape boundaries and deliberate camera rotation

Noah reported that rectangular selection bounds are not the actual shape, and that isometric swipe-to-turn was too easy to trigger accidentally.

This supersedes the conservative logical-box enclosure rule in [clear placement and paint](clear-placement-and-paint.md), without changing the intended behavior: **do not create a completely hidden piece; partial overlaps and contact are allowed**. Existing enclosed objects remain recoverable.

- Each primitive has a canonical convex polytope derived from its actual visible surface. Rounded block/slab and wedge use the convex triangulation of their existing rounded vertices, repairing small inward triangulation dents; sphere and cylinder already have convex surfaces.
- Model-only containment first uses an inexpensive broad-phase box rejection, then tests the real convex planes under the piece's quarter-turn orientation and independent dimensions. A piece protruding visibly through a corner is not classified as enclosed merely because its selection box fits. Ordinary intersection is still deliberately permitted for assembling pieces.
- Snapping offsets the moving piece using its actual directional support, including sloped/asymmetric wedge surfaces and softened edges. This is not the screen-space selection outline.
- Legacy enclosed-piece selection uses direct ray intersections first and the same actual geometry test for additional candidates. The model owns the rule, not Three.js or the UI.
- Geometry drift tests verify that the canonical vertices are on the renderer mesh, all mesh vertices satisfy the canonical hull inequalities, and every nondegenerate rendered triangle is supporting. Numerical tolerances reflect floating-point geometry; no claim of exact symbolic arithmetic.
- Isometric blank-space swipes no longer rotate or change the camera. Explicit turn buttons still work; two-finger pan/pinch and free-view orbit remain.

No architecture rules weakened. The static canonical geometry is small, shared and testable; regenerate it when changing a primitive's visible geometry rather than hand-editing planes.

Maintainer regeneration: from the repository root run `node tools/generate-shape-hulls.mjs` with the pinned Three.js vendor and Python 3 with NumPy/SciPy installed, then `npm run check`. The generator is optional; neither the app nor the regular CI needs Python or SciPy. The rendered-surface drift test must pass before publishing.
