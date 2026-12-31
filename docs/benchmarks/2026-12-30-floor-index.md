# Shared town spatial and entrance index (0.9.32)

After physical room partitions were added, the per-build floor reader still constructed a new full-town position map and recomputed all exterior entrances whenever a different logical room was encountered. The new reader lazily creates one spatial index and one entrance map per immutable build/prune operation; each logical room's support geometry remains separately cached. The town recipe already computes exterior entrances, so it passes that exact map to the reader. A new edit creates a new reader. The camera's standalone component queries still index only their requested storey.

Synthetic isolated fixture: 169 separate planned ground-floor houses, querying the support rectangles and entrance corridors of every house. Seven alternating local Node runs, old reader median 96.75 ms, new reader 1.61 ms, approximately 60× on this specific lookup workload. Exact deep equality of every returned result was required in every run; a separate regression compares independent and shared reads. This is not a real-device or end-to-end frame-rate claim.

Also guard initial storybook example loading: when first fetching the isolated sample plan, model-building gestures are disabled until it reaches the normal validated worker. The normal town never participates in this loading path.
