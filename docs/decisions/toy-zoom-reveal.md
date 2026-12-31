# Close zoom as a dollhouse reveal (0.9.7)

At close zoom, choose the room whose ground footprint is closest to the camera's center anchor, with its height guiding floor choice and modest hysteresis to avoid rapid switching. This works even when a room is completely obscured by a tall neighbor. The existing Inside tool can intentionally choose a different visible floor; zooming out restores the exterior. The camera never generates, deletes or changes furnishings simply by looking.

Inside, remove the viewer-facing shell and roof from the view, and conservatively hide parts of other buildings only where their orthographic bounding projections can obstruct the central interior. The exact model, group membership, collisions and saved construction remain unchanged. This initial cutaway is immediate, not a blended transparency transition. There is no guarantee that every shape combination has an aesthetically perfect cross-section yet.

A close room changes the Build label to Furnish and temporarily removes irrelevant color, move, remove controls; the automatic view hides the outdoor category tray. The user can zoom back out and continue building. Existing explicit Inside mode remains available for intentional floor selection. Future improvement: sensible continuous context-sensitive addition and repositioning of furniture within existing rooms.
