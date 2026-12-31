# Sadie's Suite
A set of creative tools for a six-year-old and AI to build worlds using the same understandable operations.

**[Open the Workshop](https://yaosio.github.io/SadiesSuite/)** — Workshop 0.9.7: close zoom reveals interiors and obstructed houses automatically.

- **Workshop** — build reusable 3D objects and building pieces (current project).
- **Map Editor** — arrange objects and places into a world (later).
- **Activity Editor** — give objects and places behavior (later).
- **Clubhouse** — explore and play the published world (later).

The Workshop has an empty 3D workbench, isometric/free cameras and a small freeform building kit: rounded block, slab, cylinder, sphere and wedge. Open Pieces to tap a shape, or pick a shape up directly from the tray and drop it onto the workbench; drag the actual piece, pull its colored handles to stretch it, or tap its small actions button for turn, lift, copy and delete. Tap again to cycle overlapping pieces. Choose Join pieces in an object’s action menu, tap more pieces, then Join to move the assembly together; Edit pieces lets you individually adjust its members, and Ungroup separates them again. Groups remain intact in saved files. Save object in a group’s context menu exports just that object; Add object from file in the Workshop menu inserts a fresh, movable copy without replacing your current creation. Use the single Paint palette: Draw makes actual artwork on visible surfaces with your finger or mouse; Finish changes base color and texture without erasing the art. Choose a small, medium or big brush in Draw mode. Each drawing gesture is one undo. Placement cues tell you when to release: a green check and pulse mark true contact, a gold sparkle marks magnetic alignment, and an optional short click sounds once on engagement; blocked intersections show a red cross. New independent pieces cannot interpenetrate; the real convex visible geometry permits flush contact, stronger magnetic alignment helps nearby flat faces settle together, and old projects remain recoverable. Isometric rotation uses explicit turn controls, not empty-space swipes. Pieces stop at the workbench floor. Object actions stay in a compact stable strip above the bottom toolbar; the world-linked up/down handle lifts or lowers a piece or group without passing through another solid; the four-arrow slide handle keeps its current height even when other objects cover the screen. A subtle floor footprint helps show depth. Paint and project options use compact alternative tabs. Same-finish unpainted blocks/slabs can meld both as aligned straight chains and as off-center and overhanging attachments with substantial actual flat-face contact. Each piece remains selectable; moving or painting one restores its bevel. Connected pieces share a continuous three-dimensional texture frame that moves with the joined assembly. Multiple compatible faces may join simultaneously, including L/T branches and many neighbors. Substantial overlapping rounded silhouettes on a flush plane retain a weld during tall-slab stretching. Shared contact patches use identical convex hulls for rendering, selection, collision and swept movement. Same-finish spheres can also meld with spheres and flat block/slab faces at a verified actual convex support contact, using a small solid collar that stays inside the original bounds. Very skinny, unverified curved, painted, or incompatible contacts remain clean separate pieces. In Free view, tap the small Look toggle beside Home to drag anywhere to orbit without moving pieces, or Build to return to editing. Tap View beside the Isometric/Free view switch for turn, pan and zoom controls; they expand only when needed. Work is automatically saved locally in this browser. Tap the Workshop mascot to name the creation, save an editable .sadie.json file, send a copy through the native share dialog where supported, open a file, or start a new creation with one local recovery copy. The optional Cloud saving panel uses the owner-configured private Firebase project; connect with the authorized parent account after the console rules are installed. Local saving and file exports remain available without sign-in. The shape is geometry, not a prescribed purpose. No Clubhouse, map editor, activity editor or complex bespoke assets yet.

- [Workshop design and ideas](docs/workshop.md)
- [Workshop Idea Box (optional brainstorm)](docs/idea-box.md)
- [Architecture and constraints](docs/architecture.md)
- [Art direction and reference](docs/art-style.md)
- [Project files and original cloud-save design](docs/decisions/project-files-and-cloud-save.md)
- [Firebase cloud-save implementation and security](docs/decisions/firebase-cloud-save.md)
- [Executable architecture policy](architecture/rules.json)

## Toy Town (experimental)

**[Play Toy Town](https://yaosio.github.io/SadiesSuite/apps/workshop/toy.html)**. Choose Houses, Gardens, Fences, Paths or Inside in the swipeable toy box, then tap the world. Houses respond to ground, walls and roofs; fences and paths connect with their own neighboring plots. Surprise changes a wall or a whole house (tap the roof); New Town starts over with undo. Move lets you grab and drop whole toys with sensible ground snapping. Generation runs in a local worker so the camera and animated construction indicator can stay responsive. Windows, doors, awnings, roofs and planters are generated through normal Workshop commands based on neighboring rooms. Drag to pan, pinch to zoom from close detail to wide overview, and tap Turn for deliberate isometric quarter turns. Pinch in toward a room to reveal its interior automatically, even behind taller buildings; pinch out restores the exterior. The Inside category can explicitly target a floor and furnish it, while zooming alone never changes the model. Choose color, undo, and export the resulting editable Workshop model. Toy Town has its own local save, deliberately never overwrites the main Workshop creation. This is a small toy-box and furnished-room experiment (up to 3,000 pieces within the current build area, subject to artwork budgets), not the map editor or the complete interior furnishing vision.

**[Open the separate stress-test town](https://yaosio.github.io/SadiesSuite/apps/workshop/toy.html?test=1)** and tap Fill to build a 188-plot, 3,000-piece test scene. Its autosave and undo backup never replace your normal town. Very large editable Workshop exports remain subject to the portable 1 MiB file-size guard.

The advanced Workshop's Door tile makes a true hollow room from an unpainted independent block by a single validated, undoable command. Nine editable pieces form the shell and open door; painted blocks and grouped blocks are protected from accidental destructive conversion.

## Example creation
[Download Sadie's Cat Café](content/examples/sadies-cat-cafe.sadie.txt) and open it through Workshop → Files → Open file. All 63 pieces and surface artwork are authored through the public Workshop command API. Regenerate the sample with `node tools/build-cafe-example.mjs`.

## Development
Serve the repository with `python3 -m http.server 8000` and open `http://localhost:8000`.
The static browser app bundles Three.js locally; no backend or CDN.

`npm ci` and `npm run check` run the fast architecture gate and camera/model/primitive unit tests.
For a focused desktop/tablet/phone browser smoke test, install Chromium using `npx playwright-core install chromium` and run `npm run check:browser`; alternatively set `CHROMIUM_PATH` to an existing compatible Chromium. Test screenshots go to ignored `test-results/`. The browser test is separate from the fast gate; no full-game browser tour on every change.

The current layer boundaries are checked against parsed JavaScript imports/reexports/dynamic imports, public entry points, forbidden globals, HTML entries and pinned vendor hashes. Negative fixtures deliberately exercise forbidden patterns. These are structural development safeguards, not a hostile-code sandbox; owner-visible rule changes are required.

This is an independent project. The original Sadie's Clubhouse is untouched.
