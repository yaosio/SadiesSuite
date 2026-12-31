# Sadie's Workshop — the idea box

A living collection of possibilities, not a feature checklist, specification, or promised roadmap. Ideas can be combined, rejected, revised, or tried as tiny prototypes. The Workshop is the tool for building things, not the Clubhouse game. The eventual map and activity editors are separate concerns.

**North star:** A six-year-old should be able to make something surprising without reading a manual, while an adult or an AI can use the same tools to create intricate, beautiful, reusable 3D assets. Think toy construction set, modeling clay, a paint box, and the satisfying immediate feedback of Townscaper. Freeform first; clever assistance is optional.

Current baseline (0.3): individual primitive shapes, grid/face snapping, isometric/free cameras, live drag and resize, object-attached controls, overlapping-object selection, colors, independent textures, paint strokes, undo and automatic local saving.

## 1. A workbench you can touch (interaction ideas)

| Idea | What the child experiences |
| --- | --- |
| Grab and stretch | Pull the actual face of a shape, as if stretching clay. Colored handles appear only when useful. |
| Direct turning | Twist a piece around its center with a short circular gesture; show a tiny rotation ring while turning. Optional familiar quarter-turn stops. |
| Sticky contact | Pieces gently click together when near a surface, edge or corner; the child never has to align decimals. |
| Magnetic preview | A clearly visible contact highlight shows exactly where the piece will attach, including which face. Pull away to detach. |
| Tap twice for hidden pieces | Cycle through things under a finger and highlight the candidate. Optionally fan out small previews near the contact point when many overlap. |
| Move the view without changing a piece | Two fingers always move/zoom the camera. A clear separation between grabbing a piece and navigating avoids accidental edits. |
| One-finger reach | Drag a little handle or empty space to turn the view; left-handed operation should work equally well. |
| Touch-sized, not visually huge | Invisible generous hit areas around tiny, readable symbols, with spacing to avoid accidental neighbors. |
| Temporary isolation | A little eye on the selected object makes the rest translucent until the child taps outside. Helpful inside a detailed build. |
| Peek inside | Temporary cutaway, hide roof, or section slider for interior work, without deleting geometry. |
| Zoom to the work | Select a tiny piece and tap its magnifier to frame it; returning to the previous view is one gesture. |
| Lift by dragging | Pull the piece straight up from a surface along a short vertical handle or use a simple lift gesture; preserve horizontal placement. |
| Pick up and drop | Drag a piece out of the tray directly into the world rather than entering a separate placement mode. |
| Contextual actions | A small object-attached menu can expand on demand; no permanent large inspector. Keep button meaning consistent across objects. |

## 2. Shapes that do more than one job

Start with multipurpose building pieces rather than separate tools for every object. A slab can be a floor, wall, tabletop, stair tread, bridge deck, fence rail, or roof.

- **Round every shape:** a bevel/roundness handle, with a sensible default and a clear maximum; sharp edges remain possible.
- **More useful primitives:** arch, ring, capsule, cone, roof wedge, curved quarter-piece, tube, half-sphere, staircase and rounded corner. Introduce only the most reusable additions first.
- **Shape-within-a-shape:** put two pieces together, group them, then move or duplicate the result as one editable object.
- **Pull a hole:** attach a hole-shaped piece to supported geometry; preview the opening before committing. The subtracting piece remains editable.
- **Make a room:** a solid block can optionally become a hollow shell, with its current outer dimensions and understandable wall thickness. Door attachment is a possible prompt, not a mandatory conversion.
- **Smart join:** placing adjacent slabs can optionally remove a seam, make a corner or add trim, without forbidding intentionally separated pieces.
- **Mirror:** one side of a roof, chair or cat face makes the matching side. The mirrored result can be unlinked.
- **Repeat along a line:** stretch a fence, set of steps, shelf or row of trees. The child sets length by dragging.
- **Repeat in a circle:** a tabletop with legs, flower petals, carnival ride or decorative ring; freely adjust count and radius with feedback.
- **Attach anywhere:** doors, windows, wheels, handles and decorations are not restricted to their intended purpose. A door can be a toy or a decoration; a wheel can be a window.
- **Resize a group:** adjust the whole toy while preserving its part relationships; decide when scaling should change thickness versus layout.

## 3. Painting and materials (especially important here)

The child enjoys painting. Make it a creative activity, not a settings form.

- **Brush individual faces** rather than only an entire piece; drag across multiple objects, one undo per stroke.
- **Bucket fill** a connected piece, group, or just matching surface; preview the target to avoid surprise.
- **Eyedropper:** tap something to pick up its color, surface, or both.
- **Color wheel and favorites:** provide big familiar swatches first; any color is available but no need to understand RGB.
- **A material feels different:** soft matte painted wood, glossy ceramic, cloth, moss, stone, metal and glass. Keep color independent from finish.
- **Texture direction and scale:** wood grain follows a beam; a tiny direct gesture can rotate the grain. Avoid making every object need a separate image.
- **Stamps and decals:** reusable pawprints, stars, leaf shapes, flowers, letters or a child's own small drawing.
- **Patterns:** stripes, dots, checks, trim and gradients; show a preview as the child chooses.
- **Paint in 3D:** freehand marks that follow a surface, with a bounded texture resolution and editable strokes. Test this separately from whole-piece brushes.
- **Paintable mini canvases:** make signs and pictures in the Workshop, then attach them to anything.
- **Mood palettes:** a little palette card inspired by seaside, candy, garden, woodland or space. No restriction on mixing them.
- **Undo feels forgiving:** paint a large area, experiment and reverse the entire stroke without losing the build.

## 4. From pieces to a library of beautiful things

An adult or AI can create a collection of components using the same building operations available to the child.

- Save a creation as a named reusable object with its own thumbnail and still-editable parts; drag it into any future build.
- Make a copy that is independent, or place linked instances of one design; clearly signal which will change together.
- Select a group by tapping its outer bounds, then enter the group to edit its small components.
- A shelf of favorites, recently used pieces, and child-friendly project thumbnails, instead of a file browser full of filenames.
- A sample toy collection: wooden stool, planter, miniature tree, arched door, lantern, window, wheel, toy train, and rounded roof pieces. Each proves that the primitives really combine into attractive objects.
- Handcrafted decorations as small reusable assets: sculpted leaf clusters, painted ceramic knobs, flower boxes, stone corner trim, carved signs.
- Object recipes with helpful defaults (a chair, a tiny house, a planter). Every recipe expands into normal editable pieces rather than a locked object or custom code.
- Safe, local GLB import and editable Workshop assemblies; preview, normalize size/origin, optionally add snap points. No arbitrary scripts or external resource execution.
- Reusable construction kits whose parts align naturally (window trim, wall segments, corner posts, arches). Avoid requiring a separate hardcoded building engine.
- AI builds from a small documented vocabulary of commands; preview its proposal and let the child accept, edit, or undo it. An AI is optional, not required to use the editor.

## 5. A playful, calm interface

- An uncluttered cool-gray/blue workbench with minimal tools. Colorful art belongs primarily to the creations.
- A tiny Sadie mascot can react to successful snap, undo, or completion without interrupting the child. No talking overlay that constantly blocks the canvas.
- Small visual onboarding: a moving finger demonstrates one action at a time; dismiss it permanently or reopen from help.
- Use pictures, not lengthy labels, but make unfamiliar icons discoverable with a short tooltip or optional explanation. Never depend on color alone.
- A gentle click, glint, squish or haptic response could communicate a successful contact, when supported. No sound is necessary to understand a result.
- A calm focus mode with only the workbench, selected piece and Home; full screen remains a reliable button.
- Simple recovery after mistakes: undo, redo, cancel a gesture, reset camera, restore last local document. Confirm destructive actions only when they cannot be undone.
- A creative challenge card such as "Make a funny house" or "Build a vehicle with round windows" could be optional inspiration, not a forced tutorial or a score.
- Make a postcard: frame the finished creation with a nice lighting/background preset, export a still image, and never change its geometry just to photograph it.
- A playful gallery: a child's creations get thumbnails and personal names, with local storage/export rather than making them public by default.

## 6. Beauty without exhausting the device

These are engineering experiments, not hard limits chosen before measuring actual hardware.

- Share meshes and materials between identical pieces; instance repeated geometry in large creations.
- Bake carefully modeled reusable details into static assets; no needless per-frame creation or runtime bespoke geometry.
- Use small repeatable textures with good filtering and a consistent physically plausible lighting setup.
- Offer quality presets or adaptive resolution based on measured frame time. Preserve picking, snapping, painting accuracy, and touch targets on low quality.
- Render on demand when nothing moves; expensive lighting/shadows update when geometry actually changes.
- Benchmark a few representative builds: 20 pieces, a 200-piece toy or house, and a deliberately dense scene. Track frame time, memory, load size and interaction latency separately.
- Measure touch on actual phone portrait and landscape as well as tablet. A fast desktop does not prove a child can use the tool.
- Avoid automatic complexity: a new part should normally be data, not another specialized engine feature.

## 7. Possible future suite connections (not current work)

- **Map Editor:** place Workshop creations into a larger map, with terrain, paths, modular building placement and area selection. Reuse the same units, assets and transforms.
- **Activity Editor:** give an asset named interaction points and simple visual behavior recipes (open, light up, play, collect, trigger). Do not require code from the child.
- **Clubhouse:** consume published creations from those tools. It can have exploration and activity content, but the Workshop remains a standalone useful app.

## 8. My favorite small experiments

These are suggestions, not a commitment or fixed implementation order:
1. **Perfect direct manipulation.** Build a tiny furnished room without accidental selection or oversized controls. Can the user select small pieces hidden behind others and comfortably stretch, move and rotate them?
2. **A beautiful configurable piece.** Make one rounded arched window or planter from primitives with trim, surface texture and reusable adjustment. Can it become several noticeably different objects?
3. **Paint a toy.** Face painting, eyedropper and a few patterns or stamps. Is painting enjoyable on a real touchscreen?
4. **Make and reuse a toy.** Group a few pieces, save the object, place two copies, reopen and edit a copy, and undo changes. Does each copy retain its geometry exactly?
5. **Intuitive optional smart geometry.** Attach a door to a block: just attach, cut an opening, or make a room. Does the visual preview make each choice understandable without text?

For a promising idea, first make the smallest convincing demo, test with the owner/child, then refine or drop it. The list is allowed to shrink. A good idea that does not fit the Workshop is not a requirement. Keep architecture constraints executable and do not add new layers or checks unless they solve an actual problem.

## 9. What the café test taught us

- The same command API can create a recognizable 63-piece toy café from five shapes, with local paint and reusable groups. Keep the editable object and reproducible builder, not a bespoke mesh.
- On phone, a scene full of toys must still allow camera orbit; a dedicated Look toggle and separate fixed-height slide address the actual user observations. Avoid escalating to a CAD-style tool rack. Future interaction experiments should simplify common gestures rather than merely add handles.
- A Townscaper-like building brush that places compatible pieces while a finger moves is a possible experiment, not yet an implemented feature. Smart defaults should make beautiful results from simple gestures.
- Map Editor is the eventual next consumer: place instances of Workshop creations, not copies of bespoke source code; preserve their local materials, edits, and consistent art style. Do not start the map or Clubhouse until Workshop controls are comfortable.
- First smart part to prototype: a doorway that can transform a compatible block into a genuinely hollow room. It must keep the shell editable and undoable, respect collision, and never silently destroy artwork.

*Last updated: 2026-12-30. Related: [initial design](workshop.md), [art direction](art-style.md), [architecture](architecture.md).*

## Toy box beyond houses (ideas, not all commitments)

- Select a category rather than selecting individual mesh primitives: Houses, Gardens, Fences, Paths/Ground, Furniture and Decorations. Each category gets a short, context-aware placement recipe and a clear preview.
- Fence brush follows chosen boundaries with sensible gaps/gates; ground/path brush joins adjacent paths; gardens fill an empty patch with coordinated plantings. Furniture and ornaments choose compatible surfaces, while respecting geometry and the child's choices.
- A playful "Silly" setting can intentionally suggest surprising colors or placements while retaining valid geometry; sensible placement should be a helpful default, not a creativity prison.
- Shared editable Workshop primitives/materials/assets remain the single source of truth. AI can still build precisely using the same API. Avoid introducing the Map Editor or Clubhouse before the toy's interaction, performance and art direction are proven.

## The wonderfully expanding toy universe (Dec 30 evening)

This is the brainstorm list, not a demand to implement all of it. The child-facing side is a **toy**, not CAD. The advanced editor and validated commands are still available to the AI and grown-ups. The same art kit, snap/connection rules and reusable object files should benefit both.

- General category chooser: Houses, Gardens, Fences, Paths/Ground, Furniture, Decorations, trees, vehicles, lights, play equipment, shops and other themed families over time. Pick a kind, not a specific mesh; one touch makes something sensible. Optional ready-made favorites can be picked up from a little toy shelf for a more intentional creation, without exact CAD precision. Keep **Surprise** as the variation label.
- Carousel like an easy, swipeable toy box; possibly experiment with a playful spiral/helix selector, but only if it is genuinely easy on a small touchscreen. Big illustrated cards, minimal fixed menu, no chunky popups or double-tap confirmation.
- Grab a whole prebuilt toy and drop it roughly where desired, snap onto available surfaces/ground and reconnect its neighbors. Connected house assembly moves together; outdoor objects remain individual editable things. Drag from toy box into world when it feels natural; do not expose coordinates/axis handles to children.
- Sensible procedural house variation: footprints, floors, roof shapes, windows and door placement; child can target just a wall. Eventually let a generated interior fill itself sensibly with furniture, while choosing styles or surprising combinations. Allow an intentionally silly combination if chosen, but never break basic model validity.
- Gardens, fences and paths should adapt to near neighbors. Later terrain/ground painting, garden beds, parks and hedges; doors/path connections can make meaningful entrances. Decorative objects could find compatible nearby surfaces.
- Clay/hand-shaped modern soft art, richer shared material textures, polished individual pieces with coherent palette. Roof tiles, timber details, arches, ceramics, lamps, flowers, playful furniture, cats. One new reusable primitive or recipe improves the whole system.
- Sadie in a whirling dust cloud at the actual work location, not a modal box; keep the animation for slow jobs even when fast builds finish before it is noticeable.
- Future map editor could use exactly these procedural kits plus saved Workshop objects, hold a whole town, and let the AI or child arrange scenery. Ambient Clubhouse houses could be generated; special buildings may be carefully authored. No separate renderer/model or Map Editor work until explicitly requested.
- Keep optimizing beyond the first working prototype. Measure exact generation and browser rendering separately. Prefer skipping provably unnecessary work and sharing immutable resources over downgrading the look. A Samsung A36 is a real user test device. Increase world size cautiously with measurements, not an arbitrary promise of unlimited plots.

*The list is deliberately open to ideas. Ship small, independently tested slices; preserve old saves and keep the actual game/Clubhouse project untouched.*

## Scaling toward a whole town without arbitrary size limits

The owner wants eventually no arbitrary plot limit because a child's action only changes a small area. Ideas to investigate: cache validated unchanged build checkpoints as a safe intermediate speedup; identify semantic stable part IDs and reuse rendered meshes; partition the logical town into small spatial neighborhoods with explicit boundary/connection rules, so walls, roofs, paths and fences update only locally; keep nearby visible chunks loaded and unload or simplify distant ones. At that stage apply measured per-chunk and active-render budgets rather than one ever-growing monolithic scene. Exporting very large towns as reusable object/chunk records rather than one huge Workshop document is a future map-editor concern. Do not claim infinite memory or remove validation limits just because the user wants an expansive world.

One continuous isometric zoom range is the visual goal: a close-up of a highly detailed toy object or furnished room, then zoom all the way out to a busy illustrated storybook city. The toy ground should feel continuous, not like a CAD grid; the invisible snap still keeps building sensible. Deliberate quarter turns avoid accidental orbiting. Detailed house recipes and future spatially streamed towns should use the same shared objects.

The world could also build itself on request: a child chooses a region or a general theme, Sadie creates a coherent little neighborhood with paths, gardens and shops that respond to one another, and both the child and AI can edit the generated result. Keep generated proposals undoable and never replace the child's authored areas without their choice. This is an eventual idea, not another feature for the current room prototype.

### Storybook city, visible-world optimization, and sensible interiors

- An illustrated storybook simulator, with the playful density of seek-and-find books: tiny scenes and little stories everywhere. This is a direction, not a new simulation feature yet.
- Isometric cameras make cached rendered images of distant neighborhoods plausible. Keep editable 3D nearby, use dirty spatial tiles and angle-specific caches for far-away views, and preserve smooth zoom. Test transitions and memory before committing to sprites.
- A separate Fill test town makes it easy to compare large-town load and navigation on the owner's Samsung A36 without changing normal saves. Raise measured budgets rather than imposing plot counts unrelated to the build area.
- Interiors should use continuous furniture positions, purposeful relationships and context-aware placement. Beds against walls, tables with surrounding chairs, furniture leaving doorways clear; generate coherent sets rather than disconnected pieces. Keep the internal room lattice only where structural connections need it. Touch controls should be sparse and contextual, not another permanent toolbar.

### Interior themes and room boundaries

- Shared, coordinated materials and colors should apply to a whole connected interior, not random independent furnishings. Keep the functional groups, and vary their palette and later their shapes.
- A future divider/door tool could split a connected footprint into real separate rooms; room-level themes and an automatic furnishing planner would then follow those actual boundaries. One tap could furnish an entire room with clear doorways and appropriate uses, not a random pile.

### Exterior coherence

- Distinct architectural families (cottage, townhouse, villa, and eventually shops, towers, civic buildings) can vary within a shared look. Extensions inherit their building style. Architectural changes must preserve already-furnished rooms.
- Neighborhood planning is a separate experiment: front entrances face useful paths, paths connect destinations, gardens complement homes, and squares/landmarks provide a recognizable town layout. Generate coordinated groups of buildings and landscape, not a random collection.

### Reusable household object catalog

- One cup recipe, many valid locations: table, desk, shelf, kitchen counter. Furniture exposes typed support surfaces with a physical footprint; the placement system validates fit and ordinary geometry checks still reject collisions. A study combines a desk, chair, bookcase, lamp, books and cups using the shared recipes.
- Expand the reusable library over time: bathroom fixtures before generating private bathrooms, storage, armchairs, toys, kitchen appliances, household details. Shared primitives and object recipes help preserve style and reduce duplicated work.
- The interior needs a real spatial plan, not matching colors on furniture islands. Future partitions, doors and room purposes should be decided before filling the space; preserve clear movement routes and provide storage/support surfaces for details.

### Shared object data rather than a growing code file

- Each object has its own versioned JSON file under content/household/. Parts, local transforms, material roles, paint strokes and typed support spots are data. A deterministic generated catalog keeps browser startup simple while CI rejects a stale bundle.
- The shared model exposes a single validated asset instantiation API. Workshop can use the same object document as a future map editor or Clubhouse. No need to reimplement bed, sofa, cup or fridge per app. Current primitive shapes still use shared canonical geometry; adding a new convex primitive is a distinct geometry feature.

### Bathroom and dining assets

- Sink/vanity, toilet, bath mat, mirror and a genuinely hollow bathtub are independently authored JSON objects with ceramic/fabric finishes and detailed paint strokes. A bathroom example is built entirely by composing them into an ordinary Workshop document. They are not scattered into existing open-plan living rooms.
- Dining table, small stool, rug, plate and bowl now have their own reusable object files; the existing dining group composes them and places plates/bowl on the actual declared tabletop surface. No asset-specific renderer code.
- Future real bathroom generation: designate a private room first (with a real doorway and appropriate entrance clearance), then use the same validated placement rules and fixtures; stairs should have a real floor opening and landing before pretending to connect levels.
