# Current Workshop and Little Town design

**Goal:** a six-year-old makes a surprising, beautiful world with almost no instructions, while an AI/adult uses the same checked geometry and reusable building assets. Little Town is the child-facing growth toy; Advanced Workshop is the precise authoring tool. Do not turn the toy into CAD.

## Little Town: current prototype

- One creative action: brush the grass to discover and refine a little world, not trace a road. An underlying seed-based continuous street scaffold and planned lots produce a coherent village center, branching blocks, residential areas and rural destinations. Newly revealed data alone is rendered.
- Rebrush developed areas to improve visible neighborhood context: a reserved house may expand into a wing/family home without moving its entrance; a green site may become a park or orchard; homes can vary roof/color within a local palette. No budgets, management, zoning controls or other simulation chores. One undo per stroke.
- Real continuous street geometry and arbitrary-yaw whole-house transforms, door approaches, connected paving and continuous lawn. No world tile grid. Room recipes may use connected local modules internally; this does not quantize world placement.
- Tap a house to inspect the actual furnished cutaway, turn it in isometric and return to the same town. No first-person navigation in the toy. Two-finger pan/pinch preserves visible construction. Advanced Workshop and reusable assets remain independent.
- Stable place identities, reserved maximum lot footprints and checked access are the basis for future richer local reflow or moving objects. Manual grab/move and terrain elevation are not implemented.
- New storybook local saves are separate; the prior free-growth town and original legacy prototype remain accessible. See [storybook growth](decisions/storybook-growth.md).

## Advanced Workshop

- Editable shapes, free/isometric camera, snapping to actual visible surfaces, drag/stretch, group, move, paint independent base finish and surface art. Solid geometry must not interpenetrate or go below the floor.
- Reusable assets are versioned data with typed support surfaces. The shared model, not the app, handles commands and rejects invalid edits. Door conversion can make a true hollow block room; the previous town prototype has planned rooms, doors, bathroom, kitchen and furnishing groups.
- Existing local/project-file saving and optional parent Firebase cloud save remain independent from the toy.

## Priorities

1. Make the growth interaction intuitive and the local/global arrangements believable. Test real gestures and inspect the actual scene.
2. Improve asset variety, path/landscape transitions, and measurable local-update/render efficiency. Reuse components instead of adding bespoke combinations.
3. Add intentional movement and neighborhood reflow, then the deeper storybook interior/zoom experience. Keep advanced authoring separate and avoid unrelated apps.

Keep a compact optional idea box, not a checklist. Preserve the old prototype as a research/reference example and retain historical implementation notes in version history and benchmark/decision files.
