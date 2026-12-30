# Portable project files and a path to private cloud saves

Update: the optional Firebase implementation is described in [private cloud autosaving](firebase-cloud-save.md); this earlier decision records the initial research and portable-file design.
Current priority: the child's creations must not be trapped in a particular browser. The Workshop remains usable offline with no account. Grouping will build on the same document format, not a separate uneditable mesh export.

## Local first
- Keep the existing validated model and browser autosave. Make local save status visible, including failure rather than silently stating success.
- The existing Workshop mascot/brand opens a compact creation menu; no new permanent toolbar.
- A portable `.sadie.json` file is a named, versioned envelope containing the full editable document. It preserves IDs, transforms, sizes, colors and finishes. Import is bounded, parsed as data, and validated through the model; old raw JSON is supported. Never execute imported files.
- Save file starts a browser download; Send to offers native file sharing when supported. If the native share mechanism accepts text but not JSON files, send the same validated data as .sadie.txt (still importable). The receiving application and user choose the actual destination. Cancelling the native dialog does not unexpectedly start a download.
- Opening or starting a creation first stores the previous one as a single local recovery copy. An invalid import leaves the original untouched; if local recovery cannot be written, do not silently overwrite the current creation. Files saved separately remain independent.
- Local browser storage can be cleared or run out of space. It is not a cross-device backup. A downloadable project file is the reliable portable fallback.

## True cloud autosave (proposal; not implemented)
A static GitHub Pages app cannot write unattended to a person's cloud drive solely through the operating system's Share dialog. That dialog requires user interaction ([Web Share API](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share)). The File System Access picker can sometimes grant a writable file, but support is not everywhere, and renewed permissions may require interaction ([save picker](https://developer.mozilla.org/en-US/docs/Web/API/Window/showSaveFilePicker), [permissions](https://developer.mozilla.org/en-US/docs/Web/API/FileSystemHandle/queryPermission)). It must not be the only save path on mobile. Google Drive's browser-only authorization can require a new user gesture when tokens expire; unattended renewal is a backend responsibility ([Google authorization models](https://developers.google.com/identity/oauth2/web/guides/choose-authorization-model)).

A promising optional route is a parent-owned Firebase project on the no-billing Spark plan. Firestore offers 1 GiB storage and a daily no-cost quota (check the [pricing page](https://firebase.google.com/pricing/) before setup); the browser SDK can maintain a persistent sign-in ([auth persistence](https://firebase.google.com/docs/auth/web/auth-state-persistence)). The parent can set up or sign in once, while the child just builds. This is a proposal, not a provisioned service or a guarantee of permanent login.

Before implementing cloud:
- Obtain the owner's choice/authorization for a hosted project and its access rules. Never commit private keys, user tokens, or service-account credentials. No anonymous public-write database.
- Store only private creation documents under an authorized account, with deny-by-default per-owner [rules](https://firebase.google.com/docs/firestore/security/rules-conditions); prevent one user reading/writing another's objects. Do not add tracking, advertising, or a child's personal data.
- Use the validated portable envelope. Keep local saving available when disconnected, queue/debounce writes only after committed edits, and display truthful Local / Syncing / Cloud saved / Offline or error states. Cloud conflicts must preserve both versions rather than silently overwriting creations.
- Proof of the feature: reopen on another browser/device using the parent's chosen login; simulate offline edits and reconnect; reject unauthorized reads/writes; enforce quotas; provide an explicit export and delete path. No billing enabled without owner approval.
- Do not couple drawing, editing, or the model to a cloud provider; the storage adapter is replaceable later.
