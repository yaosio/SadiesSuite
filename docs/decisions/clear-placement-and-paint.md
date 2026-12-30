# Clear placement, enclosed-piece recovery, and one paint palette

After trying 0.3, Noah liked the way pieces move around one another, but reported unreliable overlapped-piece selection, uncertainty about when to place a piece, two color controls, and large pieces swallowing smaller ones.

- **Normal building does not create full containment.** The model rejects new add/move/resize/rotation commands if the logical, quarter-turn-aligned bounds of either affected piece completely contain the other. Face contact and partial overlap are still allowed, so freeform compositions can share seams. This is a simple conservative bounds rule, not an exact mesh-intersection solver. No special UI-only bypass.
- Existing documents can still load, be painted, and have enclosing pieces moved or deleted; never discard an old build because it predates the rule. Undo restores prior data.
- The placement preview and real movement/resize use the same validated command path as a committed edit. If a proposed movement is invalid, retain the last valid preview; show a short reason and never commit the invalid transform.
- The selection adapter keeps direct ray order, adding wholly enclosed pieces of a hit outer piece, even if the pointer ray misses their tiny geometry. A touching neighbor is not included. Tap again or use the stack badge to recover old hidden pieces.
- One Paint button opens one panel, with color swatches and a custom color picker. Brush is an explicit mode inside that panel; it changes color while preserving material. With a selected or to-be-placed piece, Texture offers separate surface finishes. No second global color button.
- Placement mode has a small contextual prompt, a clear ready/release state, and cancel.
- Direct browser regression reproduces the large-cube/cylinder case, tests normal drag and undo, and recovers an enclosed off-ray piece. The fast model checks cover atomic rejection and legacy recovery. The existing mobile/desktop smoke tests include a landscape phone.
