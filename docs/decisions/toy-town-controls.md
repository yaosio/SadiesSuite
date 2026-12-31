# Preview first and build in the background

Owner feedback on 0.9.0: actions were ambiguous, building could freeze a phone, and the UI should be fun. A tap now selects a visible target and previews the intended room(s); a named button confirms, with no double-tap requirement. A one-finger drag pans the build camera instead of creating multiple rooms while moving; Look still orbits. Wall-specific appearance changes are stored as validated per-face color/seed overrides, not edits to the renderer or other walls. The child's choice of color applies to new walls or the explicitly chosen wall.

The same validated deterministic build runs in a local, same-origin module worker. There is no server or alternate generation algorithm. The UI keeps the previous model and camera usable while Sadie and the dust animate; the new ordinary editable model is committed only after successful generation. The main thread revalidates the returned document. If module workers aren't available, the same builder runs after an initial paint. Touch devices use a lower render pixel cap and shadow resolution; desktop and advanced Workshop keep their existing defaults. No model or architecture checks are weakened.

The intended effect is improved responsiveness, not a claim of guaranteed frame rate on every phone. The art direction is now soft hand-shaped clay/painted miniatures, colorful and tactile.

The architecture checker now treats module worker scripts as executable entry points: only the explicitly registered Toy Town worker may be constructed, from a static relative same-origin module URL. Tests reject remote, computed, classic, unregistered and member-access worker constructors. The worker itself is scanned by the ordinary app dependency rules.
