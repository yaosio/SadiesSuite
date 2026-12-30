# Reusable object files without bespoke code

Save a joined group as its own editable portable project, then add that file to another creation as an independently editable copy. This is distinct from opening/replacing a whole project.

- `extractGroupDocument` copies only the selected group's pieces into a standalone validated model, recenters them as practical without changing relative transforms, allocates canonical new IDs and removes unrelated work. Use the existing named portable envelope and download/native share path.
- `insert-object` accepts a nonempty validated source document, remaps unique IDs, and inserts all source pieces as a fresh independent group (one piece remains ungrouped). Imported multiple groups flatten into one object, preserving each individual piece. It rejects newly completely enclosed pieces, oversized documents and out-of-bounds positions. One insertion is one undo.
- Imported objects have the actual union directional support of all pieces. The placement preview derives the new parts from the same pure command as committed insertion, then displays every ghost part. The real pieces are created only when the child releases the pointer at a valid position.
- Save object is contextual for a selected group. It opens the same name/download/Send To panel as a creation, without changing the creation's name or saved state. Add object from file is distinct from Open saved file. No scripts, external dependencies or user credentials in object files.
- A library of in-app saved thumbnails, named kits, and linked instances can follow if useful. This release intentionally provides the reusable portable foundation first.
