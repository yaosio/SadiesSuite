# Sadie character rig experiment
Standalone original, soft storybook cat, not yet a town simulation feature. Original Clubhouse remains untouched. A continuous sculpted body with elongated adult silhouette, tapered limbs, connected tail, cheek and ear detail, asymmetric charcoal/cream patches and a single 512² coat texture. One skinned mesh/material, 17,788 triangles, 28 joints.

## Reproduce
Blender 4.3.2, Python 3, official BoneDry 0.2.0 (MIT, https://github.com/wrong-nebula/bonedry/releases/tag/v0.2.0; verify SHA256SUMS.txt).
```sh
blender -b -t 2 -P content/character-lab/make-sadie-base.py -- /tmp/sadie-base.glb
python content/character-lab/make-sadie-rig.py /path/to/bonedry /tmp/sadie-base.glb /tmp/sadie-bound.glb
blender -b -t 2 -P content/character-lab/make-sadie-head.py -- /tmp/sadie-head.glb
blender -b -t 2 -P content/character-lab/animate-sadie.py -- /tmp/sadie-bound.glb /tmp/sadie-base.bones.json /tmp/sadie-head.glb /tmp/sadie-authored.glb
python content/character-lab/bonedry-motion-adapter.py --bonedry /path/to/bonedry --authored /tmp/sadie-authored.glb --body /tmp/sadie-base.glb --bones /tmp/sadie-base.bones.json --out content/character-lab/sadie-walk.glb
cp /tmp/sadie-authored.json content/character-lab/sadie-walk.json
```

## Motion
- Forelimbs: actual averaged sagittal cat locomotion sample cycle from Rahmati et al., 2025, [paper DOI](https://doi.org/10.1113/JP287448), [author repository](https://github.com/BorisPrilutskyLab/CatForelimbNeuromechanics). BSD-3-Clause license and extracted numerical cycle in references; extraction script records provenance. It is measured forelimb data, not full-body motion capture.
- Hindlimbs: anatomical length constraints and direct-register analytic IK; body, neck and tail are procedural. Four-beat lateral sequence RH RF LH LF with .205 cycle same-side lag, measured 63.68% stance; .9s walk, .89977 m/s. Walking in-place must be translated at clip speed to avoid foot skating. Actual reconstructed toe roll and moving scapulas. Three-second planted idle.
- The original BoneDry preset "walk" falls through to trot. The [motion ingress adapter](bonedry-motion-adapter.md) genuinely imports and exports both external clips in BoneDry, preserving authored 60Hz samples and non-motion data; exact report adjacent to runtime asset. This is a reusable local extension, not an upstream patch.
- Tests independently read GLB joint sample buffers, evaluate inverse bind and deformed sole geometry, check loop, finite normalized weights, actual floor, support and locked toe motion (not average rolling sole). The actual browser animates the same asset in its interactive lab.

## Next
Review movement in the phone and desktop browser; further refinements can use full body data, smooth scapula/neck deformation and more poses. Consider upstream contribution: configurable import sample rate, strict named-joint ingress, same-rig identity retarget and separate general four-beat gait. No changes submitted externally.
