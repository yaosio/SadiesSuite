# Generated building and path art

Art target: delicious fondant, soft silhouettes, purposeful detail, attractive at town scale, finished on all sides. Preserve free-form Sculpt, melding, real doors, floors, interiors, discovery and existing saves. Physical A36 is the target.

## Current isolated experiment

Editable `apps/workshop/nature-town.html?example=storybook-cottages` uses its own save key, three cottages, five authored Nature patches and ten connected paths. The normal recipe system chooses garden, square and trail surfaces. Normal Town now enables the treatment; use `storybook=0` for the original comparison.

- Actual generated cottage, villa and townhouse recipe pieces, not static house GLBs. `storybookFacade` in `packages/view3d/direct-render-parts.js` uses existing face ownership at every exterior/focus/warm preparation path. It preserves original checked size, pivot, transform, shape, ownership and art/geometry cache signatures. Unchanged actual door and opening geometry; the experiment changes **window relief only** for cottage/villa variants 0/1, rather than hiding a real rectangular door hole behind an arch.
- Shared arched relief mesh per face axis (116 triangles, all vertices inside the original checked window cuboid). Cream mullions use the existing atlas projected onto that mesh. Keep the arch shape in distant live view; no box substitution. Existing warp handles position, normal, UV and owner face; geometry works with CPU and GPU cage transforms, floor cuts, physical door anchors and source reuse. No new persistent state or collision shape.
- Shared fondant roof geometry changes normals only, exactly the same original pyramid/wedge hull vertices, retaining roof height/eave contact. Five small shared grayscale textures generated deterministically by `python tools/build-storybook-surfaces.py`: shingle, plaster, biscuit, rounded cobble and paving. Soft cream trim and alternating awning pigments; structural wall panels remain flush. Townhouse retains distinctive rectangular windows but shares soft plaster, roof and cream trim. No added stones or bespoke house models.
- All path widths, authored centerline, collision and activity rules unchanged. Texture uses existing mipmapped world-continuous shader; race recipe keeps its existing pigment/style. Path edges still use the existing low-triangle strip and cap.

## Verified fixes independent of visual mode

- `nature-context.js`: omit both caps only when endpoint coordinates exactly equal, exactly collinear opposing directions, two sufficiently long incident segments, and no interior intersection. Exact turns/branches own one shared join disc; distinct nearby endpoints retain half-caps. The previous dot threshold (-.985) could leave a visible wedge, or near-distinct endpoints could leave a slit. Test verifies actual transformed top triangle coverage for shallow turn, near-distinct, T, and short segments, not just join IDs.
- `pieces.js`: first render can upload the neutral 1px placeholder before JPEG decode; Three WebGL immutable storage cannot sub-upload a 256px image into that allocation. Discard the obsolete GPU allocation at successful decode before marking updated. Actual delayed (200ms) cold texture browser regression: first frame one red-channel value, decoded frame 31 distinct values, independently fresh renderer identical all 262,144 RGBA bytes and zero GL errors. Without fix the late frame stayed one value and ANGLE emitted GL_INVALID_VALUE. This restores previously missing real material surfaces.

## Verification

- `node --test tests/storybook-facade.test.mjs tests/nature-road-mesh.test.mjs` exact checked shell, door, geometry bounds and roof vertices, path triangle coverage and valid saved example.
- `CHROMIUM_PATH=… node tools/storybook-texture-browser.mjs` real delayed GL reload oracle.
- `CHROMIUM_PATH=… node tools/storybook-facade-browser.mjs` front/back, close, accepted GPU cage on 12-cell L/long building with eight-floor tower; cutaway fully furnished (36 visible pieces, zero visible roofs); real mobile growth/undo and separate editable example. The matched mixed cottage/villa/townhouse town uses 16,254→15,023 submitted triangles (72 calls unchanged), close 12,798→10,067 (51 calls unchanged). Physical A36 performance not yet measured.

## Next

Review the first cottage/path experiment on A36 before extending the skin to villa/townhouse, and before introducing more actual validated roof/door/corner solids. Improve geometry only with real shared edge/face ownership, no alternate copy of a whole static home. Further path visual detail should preserve width and use contextual markers rather than per-stone geometry; keep fuzzy Nature transformation rules. The asset hierarchy study remains separate from these mutable buildings.
