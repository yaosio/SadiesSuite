# Growth junction opportunities (0.10.1)

The local junction check uses the exact validated continuous road/placement geometry, not a tile grid. Forty-eight cases (12 seeds and four street orientations, translated away from the origin) produced both branches of a later crossing at a single real junction, including reopening the first stroke's plan before crossing. The starting buildings and roads remained equal. In an initial baseline eight straight-cross scenarios from 0.10.0, none produced both branches. The change deliberately leaves occasional green areas available for connections rather than filling every available frontage.

Same 12-stroke growth benchmark: 71 road segments / 137 places in 0.10.0 versus 132 / 221 in 0.10.1; 27,555 local returned candidates versus 1,132,162 full-scan candidates (97.57% fewer). A local Node median approximately 88 ms for the complete richer plan and 11.1 ms for load validation, not a direct speedup or phone timing claim.
