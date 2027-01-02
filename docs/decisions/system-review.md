# Whole-system sanity review

Editable Little Town and the repeated-district geometry lab are different
workloads. Lab renderer/asset measurements do not establish arbitrary
mutable-town or physical Galaxy A36 FPS. Preserve authored saves, safe
geometry, useful discoverability and the current art.

## Current priorities

| Status / priority | Evidence | Next gate |
|---|---|---|
| Fixed | Nature append stale endpoint join, conservative cached picking envelope, idle template reclamation independent of redraw. | Retain exact incremental/cold projection, cage/tower/cutaway and idle revisit regressions. [Measured evidence](../performance.md). |
| Shipped, opt-in (v26+) | Discovery uses exact planar graph faces, 64m tile / 41m halo and local dirty bounds, gate-first matching. In matched 7×7/9×9 peripheral appends, 85/99→3 target queries and 34.66→10.73 / 81.35→6.78ms Node. | [Context discovery](context-discovery.md), [race context](race-hint-presentation.md). Legacy Nature without discovery still has old local-subgraph cache; choosing a default is a gameplay/save-compatibility decision, not a pending rewrite of the shipped discovery provider. Measure dense local tiles on A36. |
| Shipped, default art (v22+) | Mutable Town has reusable master placements with bounded shared object-level source/cover residency, exact checked fallbacks, 31 Nature IDs, 15 botanical variants, household and ambient race masters. | [Furniture/runtime](storybook-runtime.md), [Nature runtime](storybook-nature-runtime.md). Remaining actual work is new compatible semantic placements for unused catalog accessories, not wholesale merging baked lab districts into editable towns. 200-room progressive software Chromium did not finish under the old 80s test limit; measure planner/geometry/stream phases separately. |
| Shipped, opt-in (v29) | Guide-only held path zero checked world queries; released path is one checked transaction and slow local visual extrusion. Matched 2,804 old roads, median candidate owners 2,807→3 and reconcile 1.1→.2ms, six composited screenshots exact. | [Curious paths](curious-paths.md); actual mouse/portrait/Undo plus `benchmark:path-growth-local`. Physical A36 performance still unmeasured. |
| P1, physical verification | Audio Sound Director, composite herd, resident graph and scenery all compose in a live town. Logical caps and real browser smoke pass; A36 thermal/audio latency/memory under a populated dynamic scene require an actual report. | [Sound contract](sound-director.md), `check:sound-director`, profile with simultaneous route edit, residents, race/herd, and audio activation/mute. Keep no-audio/unlocked/unsupported ability safe. |
| Shipped (v31) | Canonical shared room hierarchy and codec pages use 1,455 distinct paths instead of 2,179; 16,192,536 exact bytes saved. | [Immutable pack contract](content-pack-store.md); all 31 asset checks, two exact matched browser canvas PNGs, no claimed GPU gain. |
| Shipped (v33) | Checked additive path suffix preflight avoids full-world rebuild; median 19.024→.328ms at 3975 mixed records. Cold Nature 4000 430.57→273.33ms, 16k read-only 1581→722ms; exact projected parity. | [Scale stress](scale-stress.md), interleaved Node benchmark and native path/Undo. |
| P2, architecture after stable experiment | `direct.js` combines input, save, path extrusion projection, contextual wave, audio and herd scene glue; `direct-view.js` has one large reconciliation/draw path. Multiple independent changes conflict on long serialized lines. | Extract pure visual-growth projection and semantic scene event routing as narrow testable modules, preserve one authoritative checked model and the single renderer/audio boundary. Differential tests compare exact records/frame state; avoid a broad rewrite merely to shrink files. |

## Verify efficiently

Current registry: 18 review fixtures / 31 deterministic asset-pack commands
(`node tools/check-asset-packs.mjs --list`). Retain all exact source,
oriented triangle/normal/color, decoded bytes and actual compressed length
checks; no pointless recompression. Runner defaults to bounded parallel
jobs, `--jobs=1` serial. Old matched 14 fixtures / 23 checks 84.29→46.14s;
this is historical evidence, not a current wall-time promise. Corruption
oracle must reject a modified decoded byte even if metadata length agrees.

Protected CI runs `npm run check` (architecture, runtime stamp, catalog,
registered asset packs and all unit tests). Browser regression tools are
separate targeted release gates; 119 browser scripts exist at baseline,
not all mandatory for every change. Verify the actual changed user entry
on desktop/portrait with meaningful visual/semantic assertions, distinguish
CPU wall time from GPU utilization, and add device evidence rather than
inflating logs with repeated equivalent checks. Use the indexed task docs,
not a full historical transcript.

V35: compact successful asset verification output (use `--verbose` for per-fixture messages); Node built-in dot reporter retains full failed assertion, name, and stack, with no skipped checks. Recipe matcher scores each unique gated rule in a single pass, preserving cold and incremental facts/scores/winners and hysteresis. Real 4000-record corpus (1776 targets, 26640 choices/sample): median 103.24→45.60ms across nine interleaved trials; all matched. Whole-model timing is noisy; no universal model speedup claimed.
