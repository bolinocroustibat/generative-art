# Dependency upgrades: minor JS updates, Python tools

Status: todo

## Context

Several dependencies are behind (`bun outdated`, `uv lock --upgrade --dry-run --project tools`).
This plan covers the low-risk ones. Left out on purpose:

- `p5` 2.3.4 → 2.4.0: a minor p5 release can change some pictures, and checking that means
  smoke-testing many sketches: see [p5-2-4.md](p5-2-4.md).
- `mp4-muxer`: deprecated in favor of Mediabunny: see [mediabunny.md](mediabunny.md).

### Minor JS updates

| Package | Current → latest | Note |
|---|---|---|
| `vite` | 8.3.4 → 8.4.6 | dev server and build |
| `@biomejs/biome` | 2.5.15 → 2.6.12 | `biome.json` `$schema` points to 2.5.15; formatting may shift slightly |
| `@types/bun` | 1.4.2 → 1.5.0 | types only |
| `chroma-js` | 3.2.0 | imported nowhere: remove it |

### Python tools (`tools/`)

Direct dependencies get minor updates (pandas 3.0.6 → 3.1.2, opencv-python 5.0 → 5.1,
ruff 0.17.0 → 0.17.8, tqdm). Two major jumps: `ty` 0.0.86 → 1.5.0 (may report new diagnostics) and
`pillow` 12 → 13 (transitive, through matplotlib).

## Approach

Run the steps once no other agent is running Vite or the smoke check in the main tree (`bun add`
rewrites `node_modules`), or in a worktree merged afterwards. One commit per step.

1. **Minor JS updates.**
   - `bun remove chroma-js`.
   - `bun add vite@^8.4.6 && bun add -d @biomejs/biome@^2.6.12 @types/bun@latest`.
   - `bunx biome migrate --write` (updates `$schema` and any renamed option), then `bun run check`.
     If it reformats files, commit that separately so the diff stays readable.
2. **Python tools.**
   - `uv lock --upgrade --project tools`.
   - `uv run --project tools ruff check tools` and `uv run --project tools ty check tools`; fix
     what `ty` 1.x reports, or note it here if it is large.

## Verification

- `bun run typecheck` → 0 errors.
- `bun run check`: no new errors (the tree already has unused-variable lint errors in some
  algorithms).
- `bun run dev`: a sketch loads, `s` saves a PNG, `v` records an MP4.
- `bun run build` succeeds.
- `bun scripts/smoke.ts paper oleone/oleoneMotion order/order3Motion` (a few names only, not all).
- `uv run --project tools tools/gallery/main.py` regenerates the gallery without error;
  `tools/extract-dominant-colors` runs on one image from `data/images`.
