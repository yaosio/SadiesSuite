# Join-neighbor search (0.9.41)

Reuse the exact shared X/Z grid traversal from the collision certificate for two additional tasks: possible overlapping neighbors of a melded solid, and possible sphere contact pairs. Both use the original predicates, including the strict positive overlap versus inclusive contact epsilon. The original stable min-X sweep determines pair orientation; accepted overlaps are sorted by their prior indices before appending to each neighbor list, and curved pairs use the existing ID order. The geometric join algorithm, hull generation and collision validation remain unchanged. Outward-padded intervals that overlap or approach within CONTACT_EPS must share a grid square; negative coordinates and duplicate bucket visits are handled by the shared traversal.

Developer Node benchmark (not real-device FPS), alternating previous and current functions, 5 warmups and 15 timed runs (7 for corridor). `node tools/benchmark-join-neighbors.mjs /path/to/0.9.40-checkout`. Complete returned data compared exactly, including full join state on the two real fixtures. Times are medians in ms.

| Fixture | Earlier X sweep / grid candidate visits | Neighbor search old/new | Curved candidates old/new | Entire join derivation old/new |
|---|---:|---:|---:|---:|
| 188 plots / 3000 pieces | 146473 / 27051 | 8.163 / 3.237 | 4.650 / 3.037 | 91.704 / 85.636 |
| Storybook / 1164 pieces | 52761 / 12183 | 3.010 / 1.600 | 1.265 / 0.843 | 24.268 / 22.097 |
| Synthetic thin corridor / 3000 pieces | 4498500 / 74550 | 178.767 / 3.117 | 193.994 / 4.555 | not measured |

Candidate visits count the original positive-overlap X sweep and the conservative grid for all solids. Curved contact uses the eligible subset. The fixed stress fixture visits 81.5% fewer candidate pairs and the full warm-geometry join derivation is ~7% faster. The corridor is a synthetic example of avoiding a narrow-axis quadratic sweep; not a real town benchmark. 400 seeded mixed-shape configurations and 126 near-epsilon boundary cases compare complete ordered results against the prior algorithm. All pre-existing exact geometric and collision checks remain intact. 
