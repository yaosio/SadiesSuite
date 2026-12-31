# Door-aware outdoor paving

New paths use a new explicit path recipe version (kit 3). A path recognizes a real neighboring house entrance (including the designated entrance of a planned home) as a connection, and extends exactly to the doorstep's outside edge, 0.22 world units short of the house/plot boundary. Adjacent path tiles still connect as before; blank walls do not attract pavement. A roof or layout edit/move naturally refreshes the local connection. Existing paths and the fixed 3000-piece profiling fixture retain the old kit; Surprise on an old path adopts the new variant. No geometry constraints were weakened; the normal model still verifies the entire result.

This is the first outdoor composition rule, not a complete road-network or town generator. Next consider coherent paths, parks, garden edges and building front orientations; avoid a collection of independent random buildings. The planned neighborhood should use the same assets and local checked rules.
