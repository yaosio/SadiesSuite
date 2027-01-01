# Sadie character rig experiment
A standalone original 3D animated cat, not a town simulation feature. The approved spectator head sculpture and cream/gray face are reused exactly; the continuous quadruped body is newly authored from soft blended shapes. A painted 512² coat texture has two irregular charcoal flank patches, cream/gray tail, and no photoreal fur. One skinned mesh and one material (12,342 triangles, 24 joints) make the rig reusable in later games and allow future shared character LODs. The original Clubhouse project is not modified.

## Reproduce
From repository root, use Blender 4.3.2 and official BoneDry 0.2.0 binary (MIT, https://github.com/wrong-nebula/bonedry/releases/tag/v0.2.0; verify its SHA256SUMS.txt).
```sh
blender -b -t 2 -P content/character-lab/make-sadie-base.py -- /tmp/sadie-base.glb
python content/character-lab/make-sadie-rig.py /path/to/bonedry /tmp/sadie-base.glb /tmp/sadie-bound.glb
blender -b -t 2 -P content/character-lab/animate-sadie.py -- /tmp/sadie-bound.glb /tmp/sadie-base.bones.json content/storybook-assets/masters/race-spectator.glb content/character-lab/sadie-walk.glb
```
The body is voxel-joined and simplified to 9,800 triangles; the hand-authored named feline joints are bound with BoneDry's geodesic voxel skin, resolution 64, LBS. Keep the bone names and neutral bind pose. The generated .bd and raw work files are scratch; authoring scripts, animated GLB and metadata are the durable source. The exporter embeds the 512px coat PNG; remove the separately generated `sadie-walk.coat.png` after export (it is not a runtime dependency).
- BoneDry's built-in `quadruped_gait("walk")` falls through to diagonal trot in v0.2.0. This is why we use its actual skin/bind output, then program a bespoke feline walk in Blender rather than relabel the generic preset. The walk has a lateral four-beat RH→RF→LH→LF contact sequence (see [cat locomotion study](https://pmc.ncbi.nlm.nih.gov/articles/PMC4044364/)), 0.20-cycle same-side lag, 66% stance, 1.10 s loop. Analytic two-bone IK with distinct hind hock, continuous target speed during stance, torso counter-rotation and tail wave. Speed 0.282 m/s; match world translation to this in-place clip. A second 3 s relaxed idle keeps paws planted.
- `tests/sadie-animation.test.mjs` evaluates the exported inverse-bind matrices, exact joint/keyframe buffers and actual deformed sole samples independently. Stance slip <0.000001 m per sampled interval, no ground clipping in sole samples, at least two supporting paws, 6.8 cm max swing lift. Both walk and idle loop. The test does not assert all real cat biomechanics.
- `npm run check:sadie-animation` uses the actual browser skinned animation, confirms actual composited images change with phase, renders front-quarter and side poses, matches root translation, tests idle and portrait view. The standalone [Sadie lab](../../apps/workshop/sadie-lab.html) lazy-loads Three.js r180's official GLTFLoader and BufferGeometryUtils, which are pinned to vendor SHA256 in architecture rules (only relative import paths adapted, MIT license in vendor/LICENSE). Main town and static hierarchy do not import loader on startup.

## Art passes
1. Reused approved soft head directly, new joined body and articulated limbs; actual proved BoneDry skin binding.
2. Replaced segmented tail/leg ellipsoids with continuous tapered sweeps, reduced over-bent hind leg, softer lighting, four-beat paw targets and true one-cycle export.
3. Baked simple clean paint texture (not photoreal), preserved exaggerated paws, upright tail; one material/mesh with no alternate body parts drawn. Added quiet idle and instanced stepping markers. Inspect all sides and true animated poses, not only a static render.
