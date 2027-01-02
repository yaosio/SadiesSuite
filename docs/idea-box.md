# Future experiments (not commitments)

**Current living-town idea catalog:** [Discovery, curious paths, and transformations](ideas/living-town.md). This is the newer design direction for emergent activity and additive path personalities.

- More independent household, outdoor and building-detail assets using the shared catalog; readable scale-dependent detail and better material variety.
- Better path/landscape transitions, parks, miniature attractions and child-authored landmarks; optional terrain elevation.
- Actual stairs and room-to-room traversal with usable clearances when the user requests a first-person environment.
- Selectable fine assets and compatible automatic furniture adjustment as rooms reshape.
- World export/share and eventual large-world streaming beyond current explicit limits; do not claim these exist.

Build and test only when the owner chooses an idea. Keep Little Town playful and Advanced Workshop precise. Map/Activity editors and Sadie's Clubhouse remain deferred.

- Living storybook: independent ambient characters and animated attractions (Sadie herd, train, racetrack, Ferris wheel), no city-management chores. Static scenes and moving actors share depth-aware rendering. Keep asset data independent for later first-person use; choose reusable animated representations based on actual screen size.

## Shape becomes place (design sketch, not shipped behavior)

The player sculpts familiar objects, not zones. Let **composition suggest a use**, then express that use through an entrance, roofline, repeated furnishing and occasional characters. Never force a city-management simulation, silently remove authored geometry, or regenerate a hand-painted room. Keep the underlying graph/cells/cage, so a later first-person Clubhouse can reuse the same place.

| What the player makes | What it might become | Legible result |
|---|---|---|
| Several neighboring narrow towers joined across multiple occupied floors | Apartment house | Shared lobby and stair/vertical circulation, repeat independent apartments from a reusable room program, balconies and communal mailboxes |
| Repeated shop-sized rooms along one path | Covered market or row of little shops | Individual doors, painted awnings, stalls, display shelves |
| Broad building wrapped around an open courtyard | School, library or museum | Clear courtyard entrances, hallways and purpose-specific rooms; courtyard stays open |
| Wide ground floor with a few tall ends | Station, hotel or clubhouse | Public common room and a visible vertical circulation core |
| Enclosed path loop with a race gate, pit building or stands | Racetrack | Small moving cars, starting stripes and spectator props; keep the original path and land editable |

Recognition should be progressive and local: infer a candidate from exact room/floor adjacency, degree and compactness, open boundary loops and path-facing entries. Use hysteresis (qualify at a stronger threshold than retaining a label), preview visual cues, and rebuild only changed room programs. A player can reroll or detach an identity; deliberate labels and authored paint win over inference. Derive classification from normalized semantic inputs, not individual meshes, and make it deterministic across save/load/Undo. Treat nearby separate buildings as independent until a real contact/merge is authorized by the player's gesture. A connection must handle both structural seams and supported passage, not simply overlap meshes.

### Racetrack as an assembled toy

1. Draw a freeform path loop. Snap/intersect path centerlines into a small local graph, splitting at crossings; look for a simple closed cycle near a checkered starting-gate prop (ordinary garden loops remain walking paths).
2. A gate or race-start totem establishes intent without a separate zoning menu. Pit stalls, painted barriers, spectator bleachers and a toy racer are independent reusable catalog objects. Nearby compatible props make more detail available; the player may leave elements out.
3. Use the actual supported path centerline as the track, sampled into a smooth arc-length curve. Validate clearance, direction and crossings; don't invent a disconnected track. Cars use a lightweight shared animation and only move while the loop remains valid. No race economy, road traffic management or timing requirements.
4. If the player erases or breaks the loop, stop the cars safely, retain the existing path and all props, and show a friendly gate cue. Closing the loop again restores the attraction. If several cycles share a junction, choose the shortest valid local cycle containing the gate (stable deterministic tie-break), not the entire town graph.
5. First-person Clubhouse later can consume the same track graph, spawn points, props and checked clearance envelopes; rendering/liveness is separate from semantic track recognition. A larger toy racetrack might support an optional playable race, but the initial attraction is simply a delightful moving place.

For a first prototype, keep apartment and racetrack recognition pure/read-only and visualize candidate bounds/labels in an isolated diagnostic. Compare actual play before connecting them to default building behavior. Race Day is a separate fixed-loop diorama: six cars travel independently in two lane-separated streams at different speeds, with a checked reusable cat audience and grandstands. It uses sampled arc-length poses, static instanced props and moving instance batches, with static shadows and cheap moving contact shadows; no save changes, racing AI, or automatic loop detection yet.

Apartment Discovery is an isolated reversible facade experiment, not a default game rule. The local tower index recomputes only edited columns and old/new near neighbors. A continuous height/proximity score and enter/leave hysteresis select nearby tall buildings, not exact arrangements. Recognition does not touch the authored plan. The alternate checked facade keeps footprints, heights and original pigment, uses the shared balcony/mailbox objects and a staggered room-by-room reveal; Original compares the unaltered facade without undoing construction. No actual apartment furnishing program or arbitrary world rendering is enabled by this experiment. Future recipe dispatch should index rule interests by changed semantic features, cache shared local facts, and avoid surprising changes to a player's creation.
