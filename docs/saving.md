# Saving and portability

- **Little Town:** direct schema v3 is saved locally in the browser. V1/v2 saves migrate on opening; original keys are not erased. Every committed gesture persists its complete checked document. Undo is in-memory. The direct and example worlds have separate keys; older reference modes have separate saves. Browser storage is not a cross-device backup and may be cleared by the user or browser.
- **Advanced Workshop:** portable `.sadie.json` files contain the validated editable versioned document, not an opaque mesh. Import is bounded and atomic, earlier raw JSON is supported, and the previous local creation gets a recovery copy before replacement. Native Share or file download remains optional and under the user's control.
- **Optional advanced cloud saving:** an authorized parent account can sign in to the configured Firebase project. The local creation is authoritative while offline; sync debounces confirmed revisions and retains conflict copies rather than overwriting. See [private cloud setup and constraints](decisions/firebase-cloud-save.md). Cloud saving does not sync Little Town and no production credentials are committed.

Do not imply that local persistence is permanent, that browser-only data is cloud-backed, or that cloud writes succeeded until confirmed by the storage adapter.
