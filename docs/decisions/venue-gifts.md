# Venue-compatible decoration and independent roadside gifts

Discovery's ordinary decoration recipes compete as before outside a known
venue. A venue is selected by visible regional decision + exact interior or
bounded nearest real boundary, not by nearest ordinary road alone. Theme
policies are data in `DECORATION_THEMES`: a declared activity surface, optional
visibility fact, reach, and compatible appearance roles. Add future venue
types here instead of brush branches or individual exceptions. Every theme
must supply an unrestricted compatible fallback. Other roles compete within
the theme using the shared recipe matching engine and 0.12 hysteresis.
Ordinary nature recipes are ineligible inside the active theme scope, so
unrelated house/junction/dense-garden evidence cannot crowd it out.

The racing venue uses a 4m boundary band plus true interior. It chooses low
race barriers/markers inside, barriers/markers outside as fallback, and
featured outside stands/ticket kiosks. It cannot claim a remote unrelated
garden or a loosely shaped hidden wish. No existing authored decorations or
geometry are edited; every projected asset is oriented and scaled inside the
same previously checked reservation. Established race cars keep their safe
existing exact activity rules. Explicit props are never transformed.

Curious path gifts are determined by the committed path's actual length and
existing personality appetites. A 14m street still grows sparsely; a much
longer street can produce up to four independent houses + three gardens.
Room forms are bounded declarative one-, two-, three-, and four-room connected
footprints; if a larger form does not fit, the smaller form may. Larger
forms respect a real frontage, checked entrances, neighboring objects, and
room/road limits. At most 24 incremental room/approach/garden records per
released stroke, and never over the 4000-record world cap. No recursive gifts
from owned approach paths. Possible network closure or drawn ring suppresses
gifts to preserve open-space intent. One Undo restores the entire authored
path and its gifts.

A local atomic certificate checks each independent house and owned approach
against the existing spatial indices using the same reservation, door,
room/road overlap, geometric validity and record predicates as the loader.
Failure does not mutate world, counters, or paths. The save still uses the
ordinary linked house and `autoFor` approach records. No new metadata or
unbounded world scan per gift.

Focused checks: `node --test tests/discovery-context.test.mjs tests/scenic-path.test.mjs`.
Seed 12 matched legal 14/26/48/60m strokes yield 1/2/4/4 houses and 1/1/2/3
gardens; 26m homes have three rooms, 48 and 60m homes have four. All replay
exactly through the normal loader. Dense-near-cap case retains all prior
roads, has no orphan approach and stays within record limit. Venue regression
uses real Decorate strokes, even a closer unrelated path, mixed featured and
unfeatured props, exact reservation corners, and distant ordinary gardens.

Desktop native UI, actual `nature-town.html` (software Chromium):
`tools/context-gifts-browser.mjs`. 52m stroke creates four four-room
houses, two gardens, and 28 roads; Undo returns exact empty save. Four
native Decorate marks in/around a real closed race resolve to three track
markers and one spectator stand, retaining four active cars. Test waits
for projection, not merely the immediate checked plan. 1k/4k/16k ordinary
scale fixture projections exactly equal prior context; cloud CPU timings
are noisy (37.5→40.4ms, 186.6→174.7ms, 700.7→718.8ms), not A36 claims.

Activity theme is inferred rather than persisted. The existing distinction
between known established race and freshly loaded pre-planted park remains.
If the region itself changes activity on cold reclassification, its
cosmetic theme changes accordingly; persistent explicit venue intent
would be a separate schema decision.
