# Normalize algorithm names

Status: in progress. Done: steps 1-4, 6-9. Left: 5, which waits for the user's list of reworked ports and compares them with the upstream sketches on GitHub.

## Context

The ~1,020 algorithm ids mostly come from Processing sketch names. Most of them are fine: year suffixes (`spiral2017`) and numbered folders (`plasma002`, `mosaic02`) keep apart sketches that share a name, and we keep them. The plan fixes the real defects and sets rules for the future:

- **Duplicate ports.** `circulos/circulos2`, `circulos/circulosdentrocirculos`, `circulos/circulosdentrocirculos2`, `circulos/circulosdete` and `circulos/circulosFormas` port the same sketches as the top-level folders `circulos2`, `circulosdentrocirculos`… (same code, older style). There may be more: `minim/arcos` vs `arcos`, `eyes/spiral` vs `spiral`. Also `minim` is `skipped` in the manifest but present in `algorithms/`.
- **Animations as top-level folders**, against the rule in AGENTS.md: `burbujas_ani`, `quadis_ani`, `capasani`, `quadflotantesanimados`, `datatata_animation`, `prueba2video`.
- **Variant file names** that break snake_case: `circulos/circulosFormas`, `eyes/crt-screens`.
- **Origin.** Today `nu_` marks the original pieces. The originals will grow while the ports are a closed set (906 targets in `scripts/port-manifest.json`), so the prefix ends up on what will become the majority. Decision: **drop `nu_`**. The origin comes from the existing manifest: a folder that is a `ported` target in `scripts/port-manifest.json` is a port; any other folder is an original, including a port reworked enough to become its own piece (`reworked` in the manifest). No new metadata file. Checked: no `nu_x` → `x` rename collides with an existing folder.
- **Versions and styles**: keep the folder layout. A piece is a folder, and a version or style is `<folder>/<stem>.ts` with a snake_case stem.

The project has hardly been published and links have not circulated yet, so old ids get **no aliases**: a rename is a plain rename. The `<stem>Motion` compatibility in `helpers/loadAlgorithm.ts` goes as well.

## Approach

For every rename or move, one script in the scratchpad does all of it, so nothing is left with an old id:
- `git mv` of the folder or file, and `algorithmName` in it;
- `data/palettes/<folder>.ts`: file name and key;
- `scripts/smoke-results.json`: the key. The folder's path is part of the fingerprint, so `--changed` tests the renamed ids again. Such a test drops a `note` (kept only while the fingerprint matches; 9 notes today): the script keeps the notes of renamed ids aside and puts them back after the test when the failure they explain still happens;
- `scripts/port-manifest.json`: the `target`;
- `output/<folder>/`: the saved PNGs, tracked in git for some folders (`git mv`); `output/_smoke/<id>.png`: the thumbnail, ignored by git (plain `mv`);
- references in `README.md`, `AGENTS.md`, `docs/plans/`, `settings.ts` and the other algorithms' comments: `git grep -w` the old id, then the folder name alone;
- `docs/gallery/`: regenerated at the end (step 8), not edited by hand.

### 1. Remove the old-link compatibility
- `helpers/loadAlgorithm.ts`: drop `OLD_MOTION_ID` and `canonicalAlgorithmId`, and their calls (`grep -rn canonicalAlgorithmId`).
- AGENTS.md: drop "Old `<stem>Motion` ids in links still load".

### 2. Keep the trace of every port
Every rename below relies on the manifest to keep a port's origin, so it comes first.
- Add the missing entries: the ports from before the bulk port (`mondrian`, `nipponflower`, `op_prob1`, `order/order2`…`order4`, `paper/paper2`, `eyes/*`, `iii/*`, `circulos/*`), with their `source` found in `processing/`.
- Point the manifest at the upstream repository, not at the local clone: it becomes `{ upstream: { repo: "https://github.com/manoloide/AllSketchs", commit: "69bdd85" }, entries: [...] }`, and each `source` loses its `processing/` prefix (`2018/Generativos/aakk`). `repo/tree/<commit>/<source>` is then the sketch's link. Update the readers of the manifest (`scripts/build-manifest.ts`, `scripts/check-names.ts`, anything `git grep port-manifest` finds).
- `scripts/check-names.ts`: every `ported` or `reworked` target is an existing id, so a rename that forgets the manifest fails `bun run check`.
- Renames use `git mv`, so `git log --follow` also finds the old name.

### 3. Defects (about 15 ids)
- **Duplicates**: for each pair, keep the better port (usually the top-level folder, which has the newer header comments and the `_motion` variants) and delete the other. Compare thumbnails before deciding. Check `minim/arcos` vs `arcos` and `eyes/spiral` vs `spiral` the same way, and fix the `minim` status in the manifest. Leave `nipponflower` to its own plan (`docs/plans/nipponflower-flowers.md`).
- **Animation folders**: move each one into the folder of its still. If the same seed gives the same picture as the still (same random calls in the same order), name it `<stem>_motion.ts`; otherwise give it a snake_case variant name (`burbujas/burbujas_flow`). Merge its palette into the still's palette file, under its variant file name.
- **Variant stems**: `eyes/crt-screens` → `eyes/crt_screens`, and any other entry stem with capitals or a hyphen. Modules such as `forms/formsTiles.ts` are not ids and stay.

### 4. Drop `nu_` (67 ids, ~60 folders)
- A script in the scratchpad does it, run once over every `algorithms/nu_*` folder (the renames listed above).
- README line 11: the originals are the algorithms not listed in `scripts/port-manifest.json`. Name a few (`turing`, `truchet`).

### 5. Reworked ports
Some ports were changed deeply enough to count as original pieces. Probably only a few, and git history does not find them: the churn per folder comes from bulk passes (shared helpers, lint, formatting), and only "rework circulos" names a rework.
- The user lists the candidates. For each one, compare the port with its sketch on GitHub (`<repo>/tree/<commit>/<source>` from the manifest) and confirm the rework.
- A confirmed one gets a name of its own: rename its folder (same steps as any rename), and set its manifest entry to `status: "reworked"`, with `target` the new id, `formerTarget` the old one, and a one-line `reason` saying what changed. The entry keeps `source`, so the piece's origin stays on record. The README's credit to Manoloide still covers it.

### 6. Problem names
Ports keep Manoloide's titles, obscure ones included (`pelolos`, `tratra`, `griddssssdsd`): they are his work, and the manifest tells where each comes from. Only the worst cases are renamed.
- Candidates: names broken by a lost character (`ba_o`, probably "baño"), names that differ only in the number format of an unrelated sketch (`mosaic02` vs `mosaic002`), and the names we made up to keep sketches apart when they are confusing (`spiral` vs `spiral2` vs `spiral2017`).
- Propose the list with a new name for each, and rename only what the user approves. Same rename steps as above; the manifest's `source` keeps the original title.
- Done: `ba_o` → `bano`, `mosaic02` → `mosaic_dots`, `mosaic002` → `mosaic_shards`, `mosaic2019` → `mosaic_fans`, `spiral2` → `spiral_twist`, `spiral2017` → `spiral_square`, `caritas002` → `caritas_mosaic`, `caritas2019` → `caritas_frames`, `caritas2015` → `caritas_smileys`, `celular2` → `celular_dense`, `celular2016` → `celular_dots`; `helpers/rectMosaic2019.ts` → `helpers/rectMosaic.ts`.

### 7. Rules in `scripts/check-names.ts` (part of `bun run check`)
- Folder names and entry stems: `^[a-z0-9]+(_[a-z0-9]+)*$`.
- No folder named `*_ani`, `*ani`, `*animados`, `*_animation` or `*video`: a moving version is `<stem>_motion.ts` or a variant.
- An original (a folder that is not a `ported` target in the manifest, reworked pieces included) does not reuse the name of a `skipped` target or the old name of a `reworked` one.
- Print `originals: N / total (P%)` to track the 50% goal.
- New numbered versions: `<folder>/<folder>_<NNN>` (`plasma/plasma_002`), and a named style takes a word (`word/halftone`). This goes in AGENTS.md only: existing stems (`order/order2`, `tesse/tesse001`) are not renamed.

### 8. Documentation and memory
- AGENTS.md "Algorithms": the naming rules above, the origin rule (manifest, `reworked` included), and no `nu_` prefix on new pieces.
- Update the memory `nu-share-goal`: the originals are the folders that are not ported targets in the manifest.
- Regenerate the gallery: `uv run --project tools tools/gallery/main.py`.

### 9. Remove the local Processing clone
Done, before step 5, which reads the sketches on GitHub instead (the porting is done: every `Generativos` sketch is ported or skipped):
- Delete `processing/` and its line in `.gitignore`.
- (Done in step 2) `scripts/build-manifest.ts` is deleted: the manifest is a record kept by hand, checked by `scripts/check-names.ts`.
- AGENTS.md: replace the lines about `processing/` (the sources of the ports are in the manifest, linked to the upstream repository; the porting is done). A future port works from the upstream repository of the sketch it ports, cloned outside this repository.
- `docs/plans/nipponflower-flowers.md`: turn its `processing/…` paths into upstream paths.
- Keep the `port-processing` skill, for future ports.

## Critical files
- `helpers/loadAlgorithm.ts`, `explorer.ts`, `main.ts`
- `scripts/check-names.ts`, `scripts/port-manifest.json`, `scripts/build-manifest.ts`, `scripts/smoke-results.json`
- `algorithms/circulos/*`, `algorithms/nu_*`, the six animation folders, the `data/palettes/*.ts` files with the same names
- `README.md`, `AGENTS.md`, `docs/gallery/README.md`, `.gitignore`

## Verification
- `bun run check` passes (Biome, tsc, the new naming rules).
- `bun scripts/smoke.ts --changed` runs only on the renamed or moved ids (~80), because a folder's path is part of its fingerprint. No full run.
- `/?algo=turing&seed=1` on `bun run dev` matches `output/_smoke/nu_turing.png` from before the rename. The explorer's search lists `turing` and no `nu_` id, and the motion toggle still pairs the stills with their `_motion` files.
- `bun scripts/story.ts --algorithm turing` renders.
- `git grep -n "nu_"` matches nothing outside the manifest and git history; the same `git grep -w` on a sample of old ids (`circulos/circulosdete`, `burbujas_ani`, `eyes/crt-screens`) finds nothing.
- Every key of `scripts/smoke-results.json` is an existing id, and every renamed id has a fresh result.
- After step 9, `git grep -n "processing/"` finds no local path (p5.js links aside), and `bun run check` passes without the clone.
