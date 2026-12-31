# Current Workshop and Little Town design

**Goal:** a six-year-old makes a surprising, beautiful world with almost no instructions, while an AI/adult uses the same checked geometry and reusable building assets. Little Town is the child-facing growth toy; Advanced Workshop is the precise authoring tool. Do not turn the toy into CAD.

## Little Town: current prototype

- One creative action: drag to grow. The stroke indicates where development is wanted; the model chooses valid, useful placement proposals. One undo per stroke, including when a second finger finishes the visible construction. Two-finger pan/pinch, mouse right/Shift drag and wheel, intentional isometric quarter turns.
- The visible town is continuous rather than tiled: real street segments and rotated building footprints, frontage-facing doors, joined paving over one continuous lawn.
- The planner rejects collisions, protects entrance access and favors useful connections and available frontage. Local context and seeded variety control styles/colors rather than blindly choosing objects.
- Initial work is outdoors (homes, paths, gardens). An existing advanced house recipe can still provide actual hollow geometry. Interior viewing/furnishing is in the previous prototype; reintegrate deliberately after growth is good.
- Stable object identities and validated footprints prepare for moving things later. A grabbed place should eventually cause sensible local reflow, reconnect its access, and preserve unrelated areas. This is **not implemented** yet.
- Save locally, load through the same validation boundary. Do not silently convert free-yaw placement into an incompatible old Workshop file.

## Advanced Workshop

- Editable shapes, free/isometric camera, snapping to actual visible surfaces, drag/stretch, group, move, paint independent base finish and surface art. Solid geometry must not interpenetrate or go below the floor.
- Reusable assets are versioned data with typed support surfaces. The shared model, not the app, handles commands and rejects invalid edits. Door conversion can make a true hollow block room; the previous town prototype has planned rooms, doors, bathroom, kitchen and furnishing groups.
- Existing local/project-file saving and optional parent Firebase cloud save remain independent from the toy.

## Priorities

1. Make the growth interaction intuitive and the local/global arrangements believable. Test real gestures and inspect the actual scene.
2. Improve asset variety, path/landscape transitions, and measurable local-update/render efficiency. Reuse components instead of adding bespoke combinations.
3. Add intentional movement and neighborhood reflow, then the deeper storybook interior/zoom experience. Keep advanced authoring separate and avoid unrelated apps.

Keep a compact optional idea box, not a checklist. Preserve the old prototype as a research/reference example and retain historical implementation notes in version history and benchmark/decision files.
