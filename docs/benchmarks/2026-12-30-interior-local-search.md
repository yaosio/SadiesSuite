# Exact local furnishing search (0.9.22)

Audit: the nearest-clear-position planner generated a Cartesian product of all floor edge coordinates, including distant ones, and inspected obstacles before checking distance. Any candidate farther than the maximum radius is impossible regardless of the obstacle arrangement. After portable rounding, either coordinate's squared displacement alone is a sufficient rejection certificate. This is not approximate pruning. The remaining pairs are checked against exactly the same obstacles, support predicate and tie-breaking order.

Synthetic stress fixture: 401 x/401 z grid boundary coordinates over [-30,30], 300 rectangular obstacles, touch (0.17,0.12), radius 1.75. Five alternating runs in local Node, old exhaustive versus optimized planner. Both return exactly (0.17,0).

| | Median |
|---|---:|
| Previous exhaustive candidate search | 904.50 ms |
| Distance-pruned search | 0.904 ms |

Approximately 1,000× faster on this deliberately remote-edge-heavy **isolated fixture**, not a claim of a 1,000× game or real-phone improvement. 400 deterministic randomized cases were compared against the original exhaustive algorithm with a nontrivial support predicate. Ordinary model collision, doorway and support validation remain unchanged.

Second finding: each zone and floor decoration recomputed its whole connected floor. A build-local reader now shares one frozen rectangle/door result per component; references never survive into a later edit. A click also calculates each piece's extents once rather than repeating them for every candidate group/orientation. Tests check component isolation and invalidation by creating a reader for the new document.

Next architecture targets: actual room partitions/doorways and semantic room plans. Build them as model data and ordinary validated parts, separate physical room membership from camera's whole-storey visibility. Keep future bigger maps local rather than adding a UI control for every detail.
