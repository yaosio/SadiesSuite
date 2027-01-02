# Semantic Sound Director, independent of playback

No gameplay code plays an audio sample directly. It emits a semantic event
at a committed action, occasional high-value threshold, or changed ambient
scene. The director does not simulate the town or scan every resident or
frame. It is pure policy; the browser adapter owns original normalized
sound effects, gesture-unlocked WebAudio, pan/gain ramps and a master limiter.
There is no music in this system.

## API

`createSoundDirector({rules,groupLimits,maxVoices=8,peakBudget=.8,maxPending=64,maxScenes=24,minGain=.012})`.

- `emit({type,source?,position?:[x,z],count?,strength?},nowMs)` queues a
  one-shot. A 4m cell/source/global coalescing key is specified by the rule.
  Count is bounded to 128 and contributes mildly logarithmically to loudness,
  never creating one voice per individual. Arbitrary producer gain/priority
  fields are ignored. Missing position for a spatial event is conservative
  (20% gain), not a full-volume global cue.
- `setScene({type,source,active,position,count,strength},nowMs)` adds,
  changes or removes a bounded continuous loop intent. E.g. one
  `actor.herd` for nearby clustered Sadies, one `race.loop` per track, not
  separate sound loops for every cat/car. Existing loop voices update pan
  and gain without restart. Changes should be semantic or spatially
  significant, not unconditional frame notifications.
- `flush(nowMs,{position:[x,z],right:[x,z],audible:true})` returns
  `{actions,nextWakeMs,stats}`. `nextWakeMs` is an absolute supplied-clock
  time for the earliest due one-shot or active nominal end, or null. The
  adapter replaces an existing wake only if needed; it calls flush on a new
  event, a meaningful camera/listener move or the scheduled wake. It does not
  create a periodic timer. Listener position and right-vector derive from
  current camera. `audible:false` (hidden/locked playback) drops queued
  transient sounds and stops voices; scene intents survive so calm ambient
  can resume later without a backlog.
- Actions: `{op:'start',id,clip,type,group,loop,gain,pan,durationMs,count}`,
  `{op:'gain',id,gain,pan,rampMs}`, `{op:'stop',id,fadeMs}`. Starts use
  the semantic rule's clip ID; use the exact source duration or stop at
  nominal duration. Fades are 35ms on preemption, 50ms hidden/mute, 60ms
  gain/pan ramps; a nominal expiry also emits a zero-fade stop if the
  adapter hasn't reported earlier natural completion. Stop actions are
  idempotent; keep a handle map by logical voice id. A short physical
  retirement fade can overlap a new logical voice, so have a master limiter
  and do not leave faded nodes resident. Normalize source peak <=1 before
  playback. `peakGain` is a conservative sum of normalized logical gains,
  not measured dB or hardware output.
- `ended(id,nowMs)` removes a naturally finished transient (flush afterward
  to allow displaced ambient to resume). `setMuted(bool,nowMs)` updates
  policy (flush immediately). `clear(nowMs)` returns stop actions and
  removes pending intents, cooldowns, scenes and voices, e.g. new town.
- `stats()` reports logical voices, pending, scenes, cooldowns, per-group
  counts, normalized peak and cumulative drops/preemptions.

Default one-shot type/clip IDs are ui.select, ui.undo, ui.blocked, build.house,
build.grow, build.erase, sculpt.move, sculpt.blocked, path.grow, path.join,
nature.decorate, world.transform, world.autonomous, actor.cat, actor.step.
Continuous scene IDs: actor.herd, race.loop, nature.water, nature.birds,
town.breeze. The flat rule registry is independent of gameplay and accepts
additional checked rules with explicit groups, priority, source gain,
distance, duration, coalescence and cooldown parameters.

UI and discovery compete above construction, actors and ambient. Actual
distance changes audibility and importance; a small active-voice advantage
reduces needless preemption. Global caps and per-group caps apply before
allocation, then a prioritized peak budget suppresses low-gain tails.
Same-key live one-shots never stack. There is no indefinite backlog:
unheard due sounds drop; a scene may resume when a transient ends. The
bounded pending queue keeps earlier equal-priority events and lets a
more-important event replace the weakest queued event. A cached weakest
entry makes repeated overload rejection independent of queue size. This
clock is for audio coalescence/expiry only, never a path's autonomous
decision trigger.

## Verification

`node --test tests/sound-director.test.mjs`: 7 focused model tests, including
idle silence, 20 coalesced construction events, 10,000 overload events
with UI/discovery surviving, caps and normalized gain, 80/128-cat herd
represented by one loop, distance and stereo orientation, ambient
preemption/resumption, hidden/mute/no stale burst, same-key nonstacking,
and deterministic custom-rule parity. In one 10,000-event run the policy
started only four voices (UI, discovery, two actor), peak gain 0.555,
9,938 capacity drops and 60 due-but-unheard drops. One scene-level herd
policy update+flush was about .009ms median in cloud Node (9 trials).
This is not A36 audio playback, acoustic quality, CPU utilization or GPU
performance; browser integration must verify actual source timing and
physical audio voice disposal.

## Playback and asset boundary
Only packages/audio creates audio nodes. Little Town opt-in sound=1 uses the bank after a real user gesture; herd=1 also enables sound. Policy scene cap and normalized gain budget precede a master limiter; quiet audio context suspends and wakes only for semantic events. A 24kHz mono atlas uses Opus first, optional verified PCM fallback. The owner's Astra-generated stampede file is the approved herd source; all other effects are original code-generated and the private reference video is never shipped. No direct game/UI playback. Little Town filters UI event rules and does not emit toolbar/undo sounds; advanced Workshop retains the separate semantic snap cue. Audio bank is deterministic PCM + checked compressed artifact.

## Herd scene
One composite atlas from approved Sadie sprite parts, one billboard draw, one aggregate sound scene. Two distinct meaningful local authored events can arm a real door-to-door/garden-side trip; no idle trigger, no herd-fed autonomous cascades. The route is checked, capped, and exits. Visibility and motion update one group, never a per-cat graph. User can mute at any time. Optional music=1 reuses the approved original procedural Clubhouse theme on an independent bus in the same AudioContext; see [music contract](procedural-music.md).
