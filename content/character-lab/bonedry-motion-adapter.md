# BoneDry measured motion ingress

BoneDry v0.2.0 is the rig binder, animation importer, and exporter. The feline gait is an external sampled-motion extension, not a new Rust opcode. `feline_motion.py` provides the measured forelimb curve plus constrained hind trajectory; art/animation authoring can also supply other sampled flat-palette clips.

The official 3D `ik_track` replaces a preceding clip, and `quadruped_gait("walk")` does not give our measured four-beat gait. Do not substitute these. A naïve `load_anim` of a full skinned GLB imports the scene root and geometry as extra links; direct export then misaligns link indices. Native `retarget` also changed a measured paw position by 8.6cm even with foot locking off. The adapter constructs a small GLB containing **only** the exact target joint names in their original BoneDry order, imports those validated motion tracks, and calls `export("rig", "srcN", out=[...])` with the actual skin-binding recipe. No unverified retarget or independent second animation.

## Invocation

```sh
python content/character-lab/bonedry-motion-adapter.py \
  --bonedry /path/to/bonedry \
  --authored /path/to/sadie-walk-textured.glb \
  --body /path/to/sadie-base.glb \
  --bones /path/to/sadie-base.bones.json \
  --out /path/to/sadie-bonedry-verified.glb
```

Use the **unbound** body GLB and source bone definition from the same authoring run. Optional `--keep-intermediates DIR` retains actual BoneDry-bound body and each source/exported motion GLB. The output is a separate textured GLB and `.bonedry.json` report. No Blender or dependencies beyond Python 3 standard library and the official BoneDry binary are needed by this step. Do not overwrite authoring input.

## Exact transport contract

- Current importer samples at 30Hz. Temporarily map each dense authored sample to a 30Hz index, then restore its original timestamp when copying the native export channel back. This preserves 60Hz trajectories instead of discarding every other key. No clip speed change in the game.
- Target palette order, each rest translation/rotation/scale, sampled trajectory, frame count, native output skin and all names must match. Constant compact STEP channels may expand during native export and are repacked to their original key count, verified constant; nonconstant sparse/STEP or animated scale is rejected rather than approximated.
- BoneDry-exported translation and quaternion values replace only dedicated original animation output accessor bytes; quaternion signs may be normalized for continuity. Scale, input timestamps, original interpolation, geometry, mesh indices, weights, joint indices, inverse binds, material, coat texture, scene, and all other bytes are unchanged. Strictly reject interleaved/shared/overlapping animation views rather than risk corruption. No duplicated animation buffers or extra size.
- Verify actual final JSON equality, every pose and quaternion sign-equivalent tolerance (2e-5), byte equality outside the motion ranges, and exact scale channels. Preserve author clip metadata and names. No foot-lock, cleanup, smoothing, or retarget is applied to the already constrained motion.

## Verified physical data transport (v2 authoring fixture)

BoneDry 0.2.0 rebound a 28-joint body and exported both measured Walk (55 samples, .9s) and Idle (181 samples, 3s) in one run. Walk maximum translation difference 1.23e-7m, quaternion chord difference 3.37e-7; Idle 1.49e-8m and 4.13e-8. All 56 scale channels, timestamps, interpolation and non-motion bytes exact. Binary byte count remains 1,372,408. This verifies the adapter, not the artistic gait quality; inspect the rendered final animal and evaluate foot contact independently.
