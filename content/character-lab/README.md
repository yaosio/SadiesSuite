# Sadie character rig experiment
Standalone original, soft storybook cat, not yet a town simulation feature. Original Clubhouse remains untouched. Soft body with a rounded barrel, short visible limbs, the approved Sculta spectator head and a single 512² coat texture. One skinned mesh/material, 16,042 triangles, 28 joints. The character artwork remains a gait-study placeholder.

## Reproduce
Blender 4.3.2, Python 3, official BoneDry 0.2.0 (MIT, https://github.com/wrong-nebula/bonedry/releases/tag/v0.2.0; verify SHA256SUMS.txt).
```sh
blender -b -t 2 -P content/character-lab/make-sadie-base.py -- /tmp/sadie-base.glb
python content/character-lab/make-sadie-rig.py /path/to/bonedry /tmp/sadie-base.glb /tmp/sadie-bound.glb
blender -b -t 2 -P content/character-lab/animate-sadie.py -- /tmp/sadie-bound.glb /tmp/sadie-base.bones.json content/storybook-assets/masters/race-spectator.glb /tmp/sadie-authored.glb
python content/character-lab/bonedry-motion-adapter.py --bonedry /path/to/bonedry --authored /tmp/sadie-authored.glb --body /tmp/sadie-base.glb --bones /tmp/sadie-base.bones.json --out content/character-lab/sadie-walk.glb
cp /tmp/sadie-authored.json content/character-lab/sadie-walk.json
```

## Motion
- Forelimbs: actual averaged sagittal cat locomotion sample cycle from Rahmati et al., 2025, [paper DOI](https://doi.org/10.1113/JP287448), [author repository](https://github.com/BorisPrilutskyLab/CatForelimbNeuromechanics). BSD-3-Clause license and extracted numerical cycle in references; extraction script records provenance. It is measured forelimb data, not full-body motion capture.
- Hindlimbs: exact 3D segment-length constraints and direct-register analytic IK, quintic swing displacement with continuity into planted stance. Body, neck and tail are procedural, with counter-rotating shoulder/pelvis, lateral weight shift and phased tail motion. Four-beat lateral sequence RH RF LH LF with .205 cycle same-side lag, measured 63.68% stance; 1.1s walk, .61103 m/s. The gait is time- and stride-retargeted to the storybook proportions; root speed matches it. Actual toe roll and moving scapulas. Three-second planted idle.
- [Farrell et al. (2015)](https://doi.org/10.1152/jn.00510.2014) measured normal walking stance widths of 2.67cm fore and 2.42cm hind; the stylized scaled rig uses 5.4cm shared track width. Hind toe touchdown coincides with the previous same-side fore print. The lab displays actual exported toe prints and supports side/slow view.
- The original BoneDry preset "walk" falls through to trot. The [motion ingress adapter](bonedry-motion-adapter.md) genuinely imports and exports both external clips in BoneDry, preserving authored 60Hz samples and non-motion data; exact report adjacent to runtime asset. This is a reusable local extension, not an upstream patch.
- Tests independently read GLB joint sample buffers, evaluate inverse bind and deformed sole geometry, check loop, finite normalized weights, actual floor, support and locked toe motion (not average rolling sole). The actual browser animates the same asset in its interactive lab.

## Next
Review movement in the phone and desktop browser; further refinements can use full body data and an improved character sculpture. Consider upstream contribution: configurable import sample rate, strict named-joint ingress, same-rig identity retarget and separate general four-beat gait. No changes submitted externally.
