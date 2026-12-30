# Release cache keys

2026-12-30: mobile browsers cached earlier UI resources across deployments. Permit only a single literal `?v=<release>` suffix on otherwise-valid relative module URLs. The checker strips the release tag and still requires the same exact file and dependency boundary, rejects other queries and computed imports, and includes a regression fixture. This is a deliberate syntax extension, not an exception to architecture policy. Increment relevant cache keys when publishing UI changes.
