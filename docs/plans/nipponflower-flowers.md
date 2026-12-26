# nipponflower: unused flower(), and a duplicate port

Status: todo

## Context

`algorithms/nipponflower/index.ts` defines `flower(x, y, s)`, which draws a flower of `petal()`s
with a center, but nothing calls it. `generate()` only draws 20,000 noise-colored dots, denser and
larger toward the bottom. Biome reports it: `flower` unused, and `petal`'s `dc1` / `dc2` parameters
unused. These are the last 3 warnings of `bun run check`.

It is not a porting gap: in the original ([`2018/Generativos/niponFLower/niponFLower.pde`](https://github.com/manoloide/AllSketchs/tree/69bdd85/2018/Generativos/niponFLower/niponFLower.pde)),
`flower()` is never called either.

### What is already known about where this port comes from

- There are **two ports of the same original**:
  - `algorithms/niponflower/` — made later through the port manifest. `scripts/port-manifest.json`
    (entry `2018/Generativos/niponFLower`, target `niponflower`) notes: "The flower and
    petalo functions are never called in the original, so they are not ported." It has its palette
    in `data/palettes/algorithms/niponflower.ts`.
  - `algorithms/nipponflower/` — an earlier hand port, added in `5f18465` (2025-05-12, "feat: add
    new algorithms", with 14 other algorithms) as `nippon-flower/`, renamed in `ee8519b`. It keeps
    the unused `flower()` / `petal()`, has no palette file of its own and isn't in the manifest.
    `nipponflower/variation1.ts` (100,000 dots, different noise detail) is an addition with no
    original.
- `algorithms/nipon/` is a different piece ([`2017/Generativos/nipon`](https://github.com/manoloide/AllSketchs/tree/69bdd85/2017/Generativos/nipon)).
- All of them appear in the gallery (`nipon`, `niponflower`, `nipponflower`,
  `nipponflower/variation1`).

## Approach

1. **Investigate before changing anything.**
   - Diff `niponflower/index.ts` and `nipponflower/index.ts` (and their smoke thumbnails): same
     picture, or does one differ from the original (dot count, sizes, colors)?
   - Look at the 14 other algorithms of `5f18465` (`arboles`, `cables`, `caretonga`, `circulos*`,
     `curdiculasdecuadrados`, `helados`, `oleone`, …): are some of them also ported a second time
     under another name through the manifest? Match each against `scripts/port-manifest.json` by
     `source` and against the upstream sketches by distinctive code.
   - Check whether the manifest build (`scripts/build-manifest.ts`) knows about those hand ports, and
     why it didn't detect `nipponflower` as an existing port of `niponFLower` (name spelled
     differently: double p, hyphen in the original folder name).
   - Write the findings in this plan, with one decision per duplicate.
2. **Then, for nipponflower** (likely outcome, to confirm with the investigation):
   - keep a single port of `niponFLower`: `niponflower`, which follows the manifest and has its
     palette; remove `nipponflower/index.ts` (and its thumbnail, then regenerate the gallery);
   - `nipponflower/variation1.ts`: keep it as a variant of the kept port
     (`niponflower/variation1.ts`, `algorithmName` updated, palette under its key) or drop it, as
     the user prefers;
   - this clears the 3 Biome warnings, since `flower()` / `petal()` go with the removed file.
3. **Optional: a flowers variant.** If the flowers are wanted, a variant
   `niponflower/<name>.ts` that draws the dots then a few flowers on top with `flower()` / `petal()`
   (copied from git history), `index.ts` staying the original picture.

## Verification

- `bun run check` with no warning, `bun run typecheck`.
- `bun scripts/smoke.ts` on the algorithms kept or moved; look at the thumbnails.
- `uv run --project tools tools/gallery/main.py`: the gallery lists each piece once.
- `grep -rn "nipponflower" .` (outside `node_modules/`) returns nothing left over
  if the folder is removed.
