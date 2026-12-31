# Current Workshop and Little Town design

**Goal:** a six-year-old makes a surprising, beautiful world with almost no instructions, while an AI/adult uses the same checked geometry and reusable building assets. Little Town is the child-facing growth toy; Advanced Workshop is the precise authoring tool. Do not turn the toy into CAD.

## Little Town: current prototype

- Player chooses what and where. Three simple brushes (Building, Path, Garden); single-piece building stamps, direct path/garden drags. No hidden masterplan, unsolicited nearby houses, control-heavy CAD or city-management chores.
- A building tap places a single piece; a nearby adjacent stamp extends one existing house rather than painting a long row. New buildings face nearby paths and use a short checked doorstep connector; nearby standalone buildings can connect to each other. New paths can turn unbound houses toward themselves but preserve existing connections. The shared model creates appropriate rooms, actual interior doors, exterior walls and coherent roofing. Paths follow the brush and gardens get individual compatible details directly under the gesture. There is no world tile grid: each building has its own continuous anchor and orientation, aligned with its initial stroke or a nearby path.
- A quick spring/wobble gives immediate construction feedback. Animation is a temporary render-only transform, never stored or allowed to alter collision rules. Reduced-motion preference disables it. Whole strokes are one undo.
- Tap a house for its furnished cutaway. Two fingers pan/pinch without losing completed construction; turn, Home and undo remain familiar. The initial direct world is geographically 512 by 512 world units, with explicit safety budgets and chunk-local batched rendering.
- Previous discovery and free-growth worlds use separate keys and links. Manual grab/move, upper-storey brushing, terrain elevation and more detailed object selection are future experiments, not features already shipped. See [direct brush](decisions/direct-brush.md).

## Advanced Workshop

- Editable shapes, free/isometric camera, snapping to actual visible surfaces, drag/stretch, group, move, paint independent base finish and surface art. Solid geometry must not interpenetrate or go below the floor.
- Reusable assets are versioned data with typed support surfaces. The shared model, not the app, handles commands and rejects invalid edits. Door conversion can make a true hollow block room; the previous town prototype has planned rooms, doors, bathroom, kitchen and furnishing groups.
- Existing local/project-file saving and optional parent Firebase cloud save remain independent from the toy.

## Priorities

1. Make the direct brush intuitive, expressive and satisfying. Test real gestures and inspect the actual scene, not just technical counts.
2. Improve asset variety, path/landscape transitions, and measurable local-update/render efficiency. Reuse components instead of adding bespoke combinations.
3. Add intentional movement and neighborhood reflow, then the deeper storybook interior/zoom experience. Keep advanced authoring separate and avoid unrelated apps.

Keep a compact optional idea box, not a checklist. Preserve the old prototype as a research/reference example and retain historical implementation notes in version history and benchmark/decision files.
