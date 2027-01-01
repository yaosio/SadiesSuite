# Project working rules

Start with the [task index](docs/index.md). Read only the relevant contracts and tests; architecture is enforced by the checked dependency policy. The owner wants a six-year-old and AI to be able to use the same tools. Implement one capability at a time. Keep the original Sadie's Clubhouse repo untouched.

- Keep data, editing operations and rendering separate. Both UI and AI use the same checked operation boundary.
- Do not expand into Map Editor, Activity Editor or Clubhouse until the owner directs it.
- Add a small meaningful automated check when a new contract or feature is implemented; do not add test bureaucracy with no practical purpose.
- Neither circumvent constraints nor weaken checks to make a failing change pass. A deliberate exception or contract change requires an explicit documented decision and owner awareness.
- Demonstrate a feature through the actual user-facing browser entry point; be honest about unverified behavior and performance.
- Avoid bespoke code for individual assets: content is editable data, and reusable geometry is loaded by a shared tool.

- Keep active documentation a concise description of the current contracts and workflow; prior experiments belong in Git history, not an ever-growing changelog. Record current reproducible performance evidence separately.
