# Exact incremental validation for common commands (0.9.10)

Owner's real A36 benchmark showed 3,092 ms building the 3,000-piece town, versus 121 ms joins. Profiling the local CPU showed repeated whole-document rebuilds and half-extent allocation dominate.

The private canonical-document WeakMap recognizes only documents produced by this model after full validation or a provenance-preserving operation. On ordinary add, the new piece is individually validated, floor and full exact collision checks are unchanged, capacity and nextId remain checked. Previous IDs are strictly below nextId, so appending exactly nextId cannot introduce duplicates or change any group's membership. Aggregate artwork is checked using the exact prior sum plus the newly validated piece's charge. The result stays deeply immutable. Caller-provided documents, even frozen, still take the full rebuild path.

A drawing gesture replaces only touched records, preserving IDs and group membership, subtracting their known previous charge and revalidating their complete new art. Since it only adds strokes, intermediate totals cannot exceed the final charge unless the final budget itself is invalid. Every invalid gesture remains atomic. No limits or validation rules are relaxed.

World-aligned broad-phase extents are cached only for privately validated immutable pieces. The canonical public halfExtents still returns an independent array; the exact three separating-axis comparisons retain the original CONTACT_EPS and subsequent convex hull tests.

Three local builds of the fixed 188-plot fixture (same machine, sequential runs): prior 2747/2716/2415 ms; new 1063/817/984 ms (median 2.76× faster). Complete serialized result including owners and cells has SHA-256 7b01af745f2e358c4922606808cd8ebf51203801c44130fb148783d1a3a3c778 on every run. Timings are not an A36 performance claim. Regression compares the incremental and full reconstruction paths at each of 120 additions with artwork, further group/add and forged-ID tests, plus aggregate overflow/atomicity. Existing exact collision/regression tests continue to apply.
