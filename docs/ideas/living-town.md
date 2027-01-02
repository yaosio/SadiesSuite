# Living Little Town — discovery, curious paths, and transformations

*Idea catalog and design direction, not a commitment to implement every idea.*

## What makes the toy special

The player builds a place and discovers what the world makes of it. Construction, shaping, decorating, watching little life unfold, and finding surprising combinations are distinct sources of fun. No budgets, zoning menus, simulated economy, or complex city-management chores are needed; the **illusion of a reason** is enough. A warm living storybook town, full of Sadies, is the goal.

All creations remain gridless and editable, in a soft, cuddly, delicious-looking art style. The Samsung Galaxy A36 is the performance target. Reuse the town's assets and semantic structures for the future Sadie's Clubhouse, without changing that separate project.

## Paths are characters, not paint

The player chooses a start and a destination, pulls from grass or any point on a path, and watches the tip grow toward the destination. Only the active start and destination have green markers; idle knobs do not constrain where construction begins. Their trail is a loose guide, not a compulsory curve or paint stroke. The path figures out how to reach the destination. It can take a sweeping detour, curve past something interesting, avoid obstacles, find a doorway, or see an opportunity to complete a transformation.

- Different paths can be born with different, stable hidden personalities: curious, social, quiet, meandering, adventurous. Use seed and local context; sometimes the choice can vary between new paths or spans, but avoid random flickering while the player holds a path.
- **No signposting of personalities.** The player discovers their behavior through play; no extra personality selector, menus, or explicit UI explaining the secret.
- A path may want a transformation to happen and express that through gradual hints: shape is a clue, not sufficient identity; an ordinary circular path is not automatically a racetrack. A side spur may satisfy the wish without transforming the player’s intended route. a few checkered markings, a spectator stand, flowers, a welcoming entrance. The route might try to connect to an opportunity along its way. The player's requested destination still matters.
- A path can grow things along itself, including plants, decorations, benches, and small buildings. A social street might create a little shop or row of homes; a wandering woodland lane might leave a picnic spot or birdhouse; a path seeking a track might grow a pit stall or spectator stand. Deliver sparse, meaningful surprises rather than clutter every metre.
- A path's additions may provide origins for ambient people and Sadies. Homes can have residents emerge from real connected doors; markets and attractions can draw visitors. No need for a full population or economy simulation.
- **Living path encounters (future):** an occasional nearby Sadie might pounce on the wriggling growing tip. The path briefly swerves away and Sadie chases it, then the path still approaches the player's requested destination. Only actual nearby actor interactions can inspire this; protect player intent and keep encounters sparse, with no collision or route blockage. Occasionally a whole herd of Sadies pours out of a real or surprising origin, causes harmless comic chaos, and vanishes into an equally improbable destination. Represent the herd as a lively rotating composite sprite/whirling mass with recognizable white-and-gray cats, not hundreds of independently simulated bodies. Episodic play rather than a permanent population sim.
- **Patient paths (future experiment):** a placed path with an unrealized desire might independently act to help realize it, such as growing a spur that curls into its own racetrack. Rare, not an automatic city builder, and some paths never act. **No timer or random roll decides when.** Deterministic local evidence accumulates from meaningful committed changes (a new destination, decoration, opening, activity milestone); hidden personality governs the opportunity threshold. Each action follows the same checked geometry and preserves player creations. Cap local attempts and authored growth, do not repeatedly retry unchanged evidence, give up gracefully if no safe route is possible, and include each action in Undo. Animation may pace a decision already made. Tune the evidence and opportunity threshold rather than a random chance or fixed interval.
- **Additive by default:** never remove or overwrite the player's buildings, landmarks, or intentional layout. Some loose decoration such as trees may be exceptions; prefer gently moving a tree just off the route to deleting it. All new objects use checked free space, remain editable/erasable, and are included in the same Undo transaction as the path that grew them.
- The path remembers its established role. If the player modifies or extends a racetrack, temporarily stop cars on a broken circuit while keeping the track markings and props. Reconnecting resumes the same attraction. Flowers, trees and spectators should coexist with an established race, not inadvertently turn it off.

## Decorate

Replace the child-facing label Nature with **Decorate**. This broad contextual brush places things appropriate to the surroundings, not merely vegetation: flowerpots and mailboxes near homes, benches beside paths, woodland plants in open country, civic details near squares, and tiny attractions near compatible compositions. New nearby objects may gently evolve appearances. The player needn't pick a bespoke object or transformation button.

## Transformation idea catalog

The combinations below are **soft clues**, not exact recipes or prerequisites. Several outcomes can be valid for the same ingredients; compatible results can coexist. Choose variation through nearby context, stable seeded preferences, and local diversity. Common small discoveries should happen frequently enough to teach players that transformation is possible; rarer larger ones reward curious building.

### Buildings and settlements

| Loose cues | Potential discovery | What the player sees |
|---|---|---|
| Nearby tall narrow towers | Apartment neighborhood | Balconies, mailboxes, shared entrance, residents emerge |
| Tall towers beside a public square | Civic center or town hall | Clock, civic flags, seating, strolling visitors |
| A row of small rooms facing a path | Shopping street | Awnings, window displays, signs and customers |
| Broad building with an interior courtyard | School, library or museum | Shared courtyard, distinctive entry, appropriate room furnishings |
| A few cottages surrounding a clearing | Village green | Communal benches, flowers and a small fountain |
| Small building beside flowerbeds or greenhouse | Flower shop | Potted flowers, flower stand, visitor with a tote |
| Long building alongside a straight avenue | Covered arcade or market hall | Repeated stalls, doors, lanterns and shoppers |
| Broad base with taller wings | Hotel, public clubhouse, station-like landmark | Lobby entrance and gathering space |
| Houses alongside woodland | Country village or woodland retreat | Cozy cottages, wildlife, winding approach |
| Tall building with gardens at its base | Apartment garden court | Mail area, plants, outdoor seating |
| Buildings around a tiny dead end | Courtyard club or neighbors' garden | Shared seating, doorstep decorations |
| Shops adjacent to an activity area | Café or concession stand | Little tables, customers, snack stalls |
| A large entry near a scenic path | Library or museum destination | Signage, outdoor reading corner, waiting visitors |
| Dense connected building with a generous open interior | Clubhouse, community hall or indoor play space | Distinct usable room programs, not just facade swaps |

### Nature, play and gathering

| Loose cues | Potential discovery | What the player sees |
|---|---|---|
| Path winding through trees | Woodland walk | Mushrooms, birdhouses, fern, benches |
| Flowers around water | Butterfly or water garden | Lily pads, flowers, birds, fountain |
| Trees around a quiet clearing | Picnic grove | Picnic tables, blankets, visitors |
| Garden near several homes | Neighborhood garden | Flowerbeds, stepping stones, residents |
| Fruit trees near a path and buildings | Orchard or produce market | Apples, crates, produce stand |
| Plants beside a long path | Garden promenade | Hedges, lamps, benches and strolls |
| A protected garden near a building | Greenhouse or conservatory | Glass structure, potted plants, gardening activity |
| Paths converging in a little green space | Playground or pocket park | Play equipment, seats, children or Sadies |
| Open green near a communal building | Village sports or leisure ground | Low-cost playful ambient activity |
| Trees and flowers next to a quiet cul-de-sac | Secret garden | Birdbath, winding stepping stones, hidden Sadie |
| A dense cluster of plantings around a trail | Woodland campsite | Small shelter, seats, soft lanterns |
| A geometrically interesting arrangement of shrubs | Hedge maze or sculpture garden | Small exploratory routes, a surprising centerpiece |

### Attractions and activity

| Loose cues | Potential discovery | What the player sees |
|---|---|---|
| Nearly closed curve/loop, low broad building or stands | A raceway trying to exist | Partial checkers/track markings and stands; no cars yet |
| Safe drivable closed loop | Racetrack | Colorful looping racers, spectators, starting markings |
| Closed loop with greenery | Park or walking circuit | Promenade, benches, visitors |
| Open interior of loop, nearby paths and guests | Fairground or tiny festival | Stalls, carousel, possibly Ferris wheel |
| Loop around a broad grass field | Sports oval or playful track | Simple moving participants, crowd |
| Path junction with a landmark | Civic square | Clock, signpost, fountain, people meeting |
| Market lane and open courtyard | Weekend market | Flower, produce and snack stalls |
| Plaza near several favorite landmarks | Town celebration | Bunting, gathering residents, performance |
| Long avenue toward a square | Parade route | Themed procession, occasionally a herd of Sadies |
| Road with garages or stands near race | Pit lane / race fan district | Barriers, pit stalls, Racecar Sadie |
| Homes near a Clubhouse-like destination | Sadie gathering | Herd of identical Sadies who get up to trouble |
| Winding lane near an unusual little structure | Hidden attraction | Mystery landmark, cat café, discovery |
| Large open plaza with shops | Street fair or performance corner | Sprite audience, musicians or play activities |
| Broad green with several nearby routes | Town games day | Small groups of moving characters, temporary activity |

### Future possibilities if the underlying tools support them

Waterfront walk / bridge / fishing pond; train stop and miniature railway; park entrance and Ferris wheel; school sports day; outdoor theater; farm lane and Mooing Sadie; holiday market and Sadie Claus; rooftop garden; museum entrance and puzzle courtyard; activity-specific Clubhouse destinations. These need actual compatible assets and gameplay data before implementation.

## Discovery mechanics and constraints

1. **Local and fuzzy.** Evaluate only changed neighborhoods and affected region topology. Use continuous signals like frontage, proximity, enclosure, openness, local activity and compatible assets. Imperfect but sufficiently similar geometry should produce useful hints. Don't require an exactly circular loop or arbitrary vertex count.
2. **Multiple outcomes.** A loop can be a raceway, picnic park, fair or walking circuit. Stable weighted scoring picks a compatible possibility; different surrounding things or path characters can tip the result. Independent slots for paving, decoration, landmark, atmosphere and activity can coexist.
3. **Visible emergence.** Let pieces appear one by one or propagate at a bounded pace. An incomplete pattern can have a little hint of what it wants to become. No tutorials, explicit recipe menus, or signs explaining path personality.
4. **Identity and variety.** Track region/road lineage and established transformations. Avoid flickering on every change. Nearby duplicates lose some preference (e.g., twenty adjacent racetracks is unlikely), but distant identical places can exist. Established attractions do not disappear because the player adds compatible things.
5. **Safety without destroying fun.** Actual moving cars need a physically valid continuous route. Stop cars when the track is broken, keep the visible raceway identity, and resume when connected. New autonomous objects fit checked empty space. Existing user-authored buildings and landmarks remain protected. Loose trees may move aside if needed, as a separately checked, gentle edit.
6. **Illusion, not management.** Residents start from believable origin buildings/doorways, visit interesting places and return. No simulation of rents, traffic, jobs, budgets, or complex agents is required. An erased path can prompt a little jump or move to a nearby surviving path rather than a weird teleport during unrelated edits.
7. **Performance.** Pure semantic facts and compiled/indexed recipes; never scan all possible configurations every edit. Local spatial queries and shared incremental graph, cache region descriptors, bounded path planning and propagation work, stable seeded randomness, reuse art and sprite atlas. Depth-aware static cache and moving residents are separate. Test matching and candidate counts, real mobile interactions, supported assets and visual quality. Avoid using adaptive image degradation as a replacement for actual optimization.

## Current experiment sequence

- Visible Decorate and gradual contextual recipes (including race hints and region continuity).
- Endpoint-controlled paths with secret personalities, scenic route choice and optional safe sparse gifts/buildings.
- Residents with actual origins and improved complete walk cycles; new paths should not freeze existing residents or put them on temporary grass.
- Expand the catalog based on actual play, tune emergence, competing scores, diversity and stability, and revisit optimization systematically.

The route, region and content ideas above are a design backlog, not a claim that every transformation is implemented.

## Sound and music
The Sound Director arbitrates semantic events and group scenes centrally, with distance, coalescing, voice/volume caps and quiet gaps. The herd meows and pounding paws are one sound scene. Future original procedural music should evolve indefinitely rather than loop a fixed track; give the director a separate music bus, gentle volume and ducking around discoveries. Review the owner’s previous Clubhouse procedural music engine only as a reference, without modifying that project.
