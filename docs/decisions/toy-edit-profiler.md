# Measure edit latency separately (0.9.13)

Owner's real phone reported occasional multi-second addition/removal even with the wide-pan cache. The Test Town benchmark now includes two repeatable pairs of actual warm edits: remove the first independent outside plot in the fixture's canonical ordering and restore it; then remove/restore the last. The normal worker and same exact command path are used. The cold generation phase primes the normal prefix cache; each warm edit reports worker recipe/build ms, joins, command count and replay count, main validation, first-render latency and overview capture count/synchronous capture dispatch ms.

Independent synthetic outdoor plots avoid removing structural supporting rooms. The temporary test changes are not persisted or added to undo history; the original 188-plot fixture is restored after each paired measurement and normal saves remain untouched. The previously measured camera phases remain unchanged for comparison. First-render and render-dispatch measurements are interactive timing proxies, not exact GPU timestamps.

Use these measurements to decide whether to improve command replay/local model generation, renderer reconciliation, or overview rebaking; don't optimize a bottleneck that isn't dominant. For truly huge towns, local chunk/tile edits remain the long-term architectural goal.
