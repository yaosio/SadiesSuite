# Project working rules

Start with the [task index](docs/index.md). Read only the relevant contracts and tests; architecture is enforced by the checked dependency policy. The owner wants a six-year-old and AI to be able to use the same tools. Implement one capability at a time. Keep the original Sadie's Clubhouse repo untouched.

- Keep data, editing operations and rendering separate. Both UI and AI use the same checked operation boundary.
- Do not expand into Map Editor, Activity Editor or Clubhouse until the owner directs it.
- Protect current behavior and invariants, not bug history or implementation details. Before adding a test, find the existing invariant/oracle in the task index: extend its input domain or data table when possible. Merge redundant checks; retain distinct boundary cases, independent oracles, and actual user-entry verification. Prefer fixture reuse, exact memoization within one run, deterministic bounded workloads and short failure-focused output. Never optimize by silently skipping failing checks.
- Neither circumvent constraints nor weaken checks to make a failing change pass. A deliberate exception or contract change requires an explicit documented decision and owner awareness.
- Demonstrate a feature through the actual user-facing browser entry point; be honest about unverified behavior and performance.
- Avoid bespoke code for individual assets: content is editable data, and reusable geometry is loaded by a shared tool.

- Keep active documentation a concise description of the current contracts and workflow; prior experiments belong in Git history, not an ever-growing changelog. Record current reproducible performance evidence separately.
