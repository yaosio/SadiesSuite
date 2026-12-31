# Exact projected culling and assembly indexing, 0.9.35
Compared version 0.9.34 (commit 8835e74d9478764000ec17a3a49c29857e0de156) against the new code in the same local Node environment using tools/benchmark-projected-culling.mjs. These are isolated algorithm timings, **not** phone FPS or whole-app speedups.

For each fixture, 400 camera queries across four turns, moving targets, zoom, aspect, hidden and forced IDs. Every ordered output ID list was exactly equal. Nine sweep timings, median:
| Fixture | Old | New | Ratio |
|---|---:|---:|---:|
| 1,157 pieces | 145.84 ms | 13.35 ms | 10.92× |
| 3,000 pieces | 479.71 ms | 44.18 ms | 10.86× |

One angle record per immutable pieces array retains world-space projection centers and support radii (8 Float64 values, 64 bytes per piece). Target subtraction and interval comparisons retain the original arithmetic order. A different angle or snapshot recomputes, and mutable snapshots never cache. The real shadow sweep, hidden/forced priority, safety padding and perspective fallback are unchanged.

The town recipe already had a complete cell index. Reuse it when discovering each connected export group instead of re-indexing every plot on every group. No traversal, ID ordering or recipe logic changes. Compare complete recipe objects, 13 timings median:
| Plots | Old | New | Ratio |
|---|---:|---:|---:|
| 71 storybook | 7.58 ms | 6.05 ms | 1.25× |
| 188 fixed stress | 21.48 ms | 12.28 ms | 1.75× |
| 625 path-only synthetic | 66.43 ms | 5.66 ms | 11.74× |

Also compared 50 seeded mixed town recipes exactly against 0.9.34. The 625-plot sample tests recipe indexing only; it is not a promise of an increased editable-world budget. No validation or performance limits were changed.
