# Patient path wish memory (pure model experiment)

This module is independent of editor, rendering, wall clock and random choices. It never edits a town. The host observes local committed discovery facts and offers checked counterfactual additions only after a genuinely distinct relevant event. An initial unrealized hint **arms** a wish but never acts. Time elapsed, idle frames, random rolls, new camera views, automatic actions, undo/redo or reload cannot accumulate evidence. No action when there is no new world event.

## API and integration

`createPathWishes({seed, restore?, rules?, maxWishes=128, maxAreas=64, maxActionsPerArea=1, maxRoadRecordsPerArea=16, maxDecorationsPerArea=2})` returns bounded, deterministic memory. `seed` scopes persisted state; never used for probability. `PATIENT_ACTIONS` is declarative: subject/desired recipe/action kind, simple fact requirements, safety constraints and budget. Geometry planners can provide candidates for the same action kind across multiple recipes. No geometry is stored by this module.

```js
const wishes = createPathWishes({seed, restore});
const opportunity = {
  lineage: 'stable-source-family', // persistent source anchor, not transient region serial
  area: 'stable-anchor-cell',
  subject: 'region', target: 'race',
  sourceFingerprint: 'compact source geometry identity',
  contextFingerprint: wishFactFingerprint({gapRatio: .05, linkedDoors: 1}),
  currentScore: 1.55, bestAlternative: .84,
  unrealized: true, established: false,
  facts: {closed: false, length: 31, insideNature: 0, adjacentHouses: 1}
};
const event = {
  origin: 'player', // or semantic for real first visit / neighboring activity
  kind: 'door',     // road, door, house, decorate, visit, neighbor-activity
  fingerprint: 'committed-transaction-identity',
  local: true, meaningful: true
};
const {status, request} = wishes.observe(opportunity, event);
```

Use one event fingerprint for the entire committed transaction even if it produces both new road and door facts. Initial hint observation just arms. Only a later distinct meaningful transaction or semantic event with changed source/context facts can request evaluation. A changed desired target rearms. Limit semantic visit evidence to first actual distinct home/destination per meaningful context; repeated laps/frame ticks are not new semantic achievements. Never emit new evidence from an autonomous action. `wishFactFingerprint` canonicalizes scalar fact vectors; quantize noisy continuous facts to meaningful bins at provider. Keep stable compact source identity, e.g. canonical authored anchor road ID+geometry and compact digest for longer geometry; a hash is identity, not a decision/random seed. Region IDs that are serial numbers allocated on load are not persistent veto keys. Use a stable original source anchor/lineage and area cell; when truly replaced, host defines a genuinely new lineage.

`observe` returns `{status:'armed'|'waiting'|'dormant'|'bounded'|'vetoed'|'fulfilled'|'ignored'|'evaluate', request?}`. Only `evaluate` authorizes geometry planning. Request fields include `token,lineage,area,target,sourceFingerprint,contextFingerprint,currentScore,evidence,actions`; each action is `{id,kind,maxRoadRecords,maxLength,maxDecorations}`. Limit candidate generation to allowed local actions, preferably ≤3 (absolute controller input cap12). No full town search. Host scores counterfactual facts with existing recipe matcher and exact checked local proposal. Candidate metadata:

```js
const candidates = [{
  id: 'scenic-join-1', action: 'join-open-ends', target: request.target,
  contextFingerprint: request.contextFingerprint,
  checked: true, safe: true,
  afterScore: 1.605, bestAlternative: .90,
  newLength: 1.7, newRoadRecords: 1, newDecorations: 0,
  closed: true, realizesActivity: true, usefulVisualOrConnection: false
}];
const result = wishes.choose(request.token, candidates);
const rev = {sourceFingerprint: request.sourceFingerprint,
             contextFingerprint: request.contextFingerprint};
if (result && wishes.canCommit(result.token, rev)) {
  // Host ALSO verifies actual current editor snapshot matches source/context.
  // Exact checked atomic editor commit in this same JS turn, no async gap.
  const ok = applyCheckedCandidateById(result.candidate.id);
  if (ok) wishes.commit(result.token, rev); else wishes.cancel(result.token);
}
```

`choose` requires a real after-score winner margin ≥.08 and checked/safe, bounded additive candidate. Race/park/courtyard closure actions require actual closed and realized activity, not virtual gap. Utility exactly `S_after - S_before + .60*newActivity + .25*usefulVisualOrConnection + .20*firstEvidenceClass + .10*secondDistinctClass - .18*length/18 - .10*roads/16`, default threshold .55. Stable tie-break by shorter path, fewer records, lexical candidate ID/rule ID. No lottery. One prospective action reserves its area until commit/cancel; `canCommit` preflight checks source and context; `commit` must be called only after editor succeeds, in same turn. `choose` returns metadata only; geometry remains by candidate ID in host. Candidate failure/cancel attempts that context only once; revisiting an old context fingerprint does not retry. At most 12 distinct attempts/event fingerprints per lineage. Areas permit one autonomous commit and bounded additive records by default. Cap applies only autonomous additions, never the player's edits. No eviction of remembered user veto in bounded memory; when full, remain quiet.

`veto(lineage)` after Undo/Erase of autonomous addition prevents fighting player until truly new lineage. `cancel(token)` before commit releases area reservation; new changed context invalidates stale requests automatically. `save()` produces bounded serializable sidecar, not v3 authored save mutation. Store alongside isolated patient-mode save/seed; restore only matching seed. Pending proposals/reservations never survive reload; attempted fingerprints and veto do. Fresh load still requires a new relevant authored/semantic event, never act merely because saved layout loaded. If sidecar persistence fails, suppress autonomy rather than risk repeated unwanted regrowth. Export ordinary town v3 unchanged; sidecar local only for this experiment. `state(lineage)` and `stats()` expose read-only debugging snapshots.

`node --test tests/patient-wishes.test.mjs` checks initial arm/no clock or RNG, relevant event classes, same-transaction labels, exact deterministic score/ties, actual checked closed gate, bounded candidate list/records/areas, stale request cancellation, no unchanged retry, veto persistence and generic data registry. Host geometry/browser behavior requires separate native tests. User's path additions and actual route changes remain checked in the existing editor; this module never commits a road, decor, house or actor.

## Runtime experiment
`nature-town.html?patient=1&residents=1` implies curious and discovery, separate save. On actual committed edits only, query dirty-neighborhood candidate facts from existing discovery region index. A checked additive 13-road spur and loop can win after two distinct salient local evidence classes and a racing appetite or strong sports context; ordinary idle/render/erase/undo/automatic events earn no growth. One per 16-unit area and one per source lineage; no cascades. Exact editor proof bound to immutable precommit snapshot, no existing road/house/garden changes, one Undo. Sidecar per experimental save and town seed retains fulfilled/vetoed decisions and disables autonomous actions on storage failure. No timer or RNG deciding when. Visible road growth uses independent advancing ribbons; a new branch may be decided on the committed player event before its parent visually finishes, but waits for its checked start junction to emerge. New racers wait for complete route, and the area/lineage budget prevents recursive autonomous cascades.
