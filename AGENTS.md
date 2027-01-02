# Generative art

TypeScript sketches with p5.js. One piece per folder under `algorithms/`. Shared utilities live in `helpers/`. The sketch on screen is `CURRENT_ALGORITHM` in `settings.ts` (`"paper"` loads `algorithms/paper/index.ts`, `"paper/paper_2"` loads `algorithms/paper/paper_2.ts`).

## Commands

- `bun install`
- `bun run dev` — Vite dev server. `/` is the explorer (`index.html`, `explorer.ts`): a random algorithm and palette, chosen with `?algo=<name>&palette=<name>` (`?algorithm=` still works) (`own` = the algorithm's own palette). `/dev.html` is the test page (`main.ts`): `CURRENT_ALGORITHM`, overridden by `?algorithm=<name>`. On both pages `?seed=<n>` draws the same picture again: `helpers/pageSeed.ts` replaces `Math.random` with a seeded generator before the algorithm loads (p5 falls back to `Math.random` when not seeded), and writes a drawn seed in the URL when there is none. Space (`generateFn` in `setupKeyboardControls`) reloads with a new seed instead of calling `generateFn`; in the explorer it does what "Paint again" does (`setNewArtworkHandler`): a new algorithm, seed and palette, except what the panel's locks keep. Algorithms load through `helpers/loadAlgorithm.ts`, which `vite build` can bundle; never import one from a computed path.
- `bun run fix` — format and lint with Biome, fixing what it can (`biome check --write .`)
- `bun run check` — Biome without writing, the type check, then `scripts/check-names.ts` (snake_case names, numbered versions, motion pairs, `algorithmName`, manifest targets, palette files and keys; prints the share of original pieces); exits non-zero on any error
- `bun run typecheck` — the type check alone (`tsc --noEmit`)
- `bun scripts/smoke.ts <name> [<name> ...]` — renders each algorithm headless in a 1500 x 960 window (the canvas takes the window's size unless `CANVAS_WIDTH` and `CANVAS_HEIGHT` are set in `settings.ts`), fails on page errors or a blank canvas, and writes a thumbnail to `output/_smoke/`. Run it on the algorithms you changed; `bun scripts/smoke.ts --changed` picks the ones whose files changed since their last test.
- `bun scripts/motion-check.ts [--seed <n>] [--fps] <still id>_motion ...` — checks moving versions against their stills with the clock driven by the script: prints the share of differing pixels between the still and the frame at 0 s (near 0 %), between 0 and 4 s (above 0: it moves), and between 0 and 8 s (0 %: it loops), and writes the frames to `output/_motion/`. `--fps` also measures the page frame rate at 1500 x 960 in a Chromium with the GPU.
- Python tools live in `tools/` (own `pyproject.toml`): `uv run --project tools tools/<tool>/main.py` from the repository root. Ruff runs with its defaults (import sorting included).

Compiler flags live in `tsconfig.json`. Do not copy them into instructions.

## Language

Code, comments, names, and commit messages are in English.

## Algorithms

- Entry file: `algorithms/<name>/index.ts`.
- Import shared helpers from that file's relative path to `helpers` (often `../../helpers`): `getCanvasDimensions`, `getColorPalette`, `getRandomColor`, `setupKeyboardControls`.
- `index.ts` is the main port. A variant, including an animation, is another file in the same folder (`order/order_3_motion.ts`). Do not add a new top-level folder for an animation (`bun run check` fails on `*_ani`, `*animados`, `*_animation`, `*video` folders). An animated sketch that does not draw its still's picture is a variant with a name of its own (`burbujas/burbujas_ani`). A moving version is named `<stem>_motion.ts`, after the file it animates (`spiral/spiral_motion.ts` for `spiral/index.ts`, `order/order_3_motion.ts` for `order/order_3.ts`): its id is its still's id followed by `_motion` (`spiral_motion`, `order/order_3_motion`; `helpers/algorithmId.ts` maps ids to files, and no folder name ends with `_motion`). The explorer pairs them and shows a button to switch between the two with the same palette and seed, and `bun run check` fails on a `_motion` file without its still. It spends its random calls in the same order as the still, so the same seed gives the same picture, and it uses `helpers/loopTime.ts` to loop over the 8-second MP4 where the motion allows.
- `scripts/port-manifest.json` records every Processing sketch of Manoloide's AllSketchs (`upstream`: repository and commit) and what became of it: `ported` to `target`, `skipped` with a `reason`, or `reworked` (changed enough to be a piece of its own: `target` is its new id, `formerTarget` the old one). A folder that holds a `ported` target is a port; any other folder is an original piece. New pieces take a plain name, with no prefix. Renaming a port means updating its `target`: `bun run check` fails on a target that is not an algorithm. The porting is done: the sketches are read on GitHub (`<repo>/tree/<commit>/<source>`), with no local copy. A future port works from the upstream repository of the sketch it ports, cloned outside this repository; do not copy a `.pde` into `algorithms/`.
- Only generative art is ported: the `Generativos` folders of each year of AllSketchs. Games, interfaces, tools, and visuals made for other projects stay out.
- Folder names and entry file names are snake_case: lowercase letters and digits, words joined by single underscores (`cactus2d`, `walking_gradient`), with no capitals or hyphens. A piece is a folder; a version or style is another file in it: a numbered version is `<folder>_<N>`, with no leading zero (`tesse/tesse_2`, `forms/forms_2b`), a named style takes a word (`word/halftone`). `algorithmName` in `setupKeyboardControls` equals the algorithm's id: the folder name for `index.ts`, `<folder>/<file>` for a variant (`paper/paper_2`), `<folder>_motion` for the moving version of `index.ts`, as in `CURRENT_ALGORITHM`.
- An entry file must end with `new p5(sketch)`; a file that only exports the sketch never starts.
- Code used by more than one algorithm goes in `helpers/`. Do not copy it between folders, and do not import from another algorithm's folder.
  Already shared: `triangulate` and `triangulatePoints` (Delaunay), `curvePoint` (Catmull-Rom), `simplexNoise`, `compileShader`, `linkProgram`, and `multiplyMat4` (raw WebGL), and `helpers/boxRenderer.ts` (batched boxes). A sketch keeps its own copy only when the shared one changes its picture.
- Comments describe the code as it is, not the Processing original (write "drawn in a 960 x 960 space", not "the Processing sketch was 960 x 960"). The goal is a repository with no Processing left in it.

Colors come from `getColorPalette()` in setup and `getRandomColor(p, colors)` while drawing. Without an argument, `getColorPalette()` returns `COLOR_PALETTE` if `settings.ts` sets it (commented out by default), else the palette of the algorithm on screen from `data/palettes/algorithms/<folder>.ts` (key: the variant's file name, then the folder name), else `default` (from `data/palettes/misc.ts`). Give each algorithm its palette under its own name in its own file. An alternative palette (one the sketch does not draw with, such as a commented-out palette of the original) goes to `data/palettes/alternatives.ts` as `alt_<N>`, unless an identical palette is already there or elsewhere in `data/palettes/`: the explorer offers every palette, and a copy is drawn more often. Elsewhere (`?palette=`, `COLOR_PALETTE`, the explorer), an algorithm's palette is named by its id: `halftone` for the key named after the folder, `word/halftone` for any other key of `data/palettes/algorithms/word.ts`. When an algorithm is removed or renamed, remove or rename its palette too: `data/palettes/algorithms/<folder>.ts` for a folder, its key for a variant. `bun run check` fails on a palette file or key that matches no algorithm. Every sketch follows this shape:

```typescript
import p5 from "p5"
import { getCanvasDimensions, getColorPalette, getRandomColor, setupKeyboardControls } from "../../helpers"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[]

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)

		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "yourAlgorithm",
	})
}

new p5(sketch)
```

## p5.js 2.x pitfalls

- In instance mode, `image.set(x, y, color)` with a `p5.Color` throws `p5 is not defined`. Write `image.pixels` directly between `loadPixels()` and `updatePixels()`.
- Hundreds of thousands of `p.ellipse()` calls block the page for seconds. Draw such dots on `p.drawingContext` (2D canvas) instead.
- Integer division in Java (`cant / 2` on ints) must become `Math.trunc(cant / 2)`; plain `/` changes the result.
- `p.color(c)` with a `p5.Color` can return the same object, so `setAlpha` on the "copy" changes the original too. Build a new color from the channels (`p.color(p.red(c), p.green(c), p.blue(c))`) before changing it.
- A picture that takes more than a few seconds draws over several frames and sets `canvas.dataset.done` when finished; the smoke check waits for that flag.

## Checking a change

- Avoid rerunning the smoke check on every algorithm: a full run of about 960 sketches takes about an hour. Test only what changed, as far as possible.
- `scripts/smoke-results.json` records each algorithm's last test: `status`, `reason`, `testedAt`, `commit`, and a `fingerprint` of its folder and its `data/palettes/algorithms/<folder>.ts`. An algorithm whose fingerprint still matches does not need a new test; `--changed` skips it. Commit the file with the change it records.
- The fingerprint does not cover `helpers/`, `main.ts`, or p5 itself. After changing a helper, test the algorithms that import it (`grep -rl <helper> algorithms`). Run everything only after a change that reaches every sketch, such as a p5 upgrade or a change to `getColorPalette`.
- A `note` in `scripts/smoke-results.json` explains a known failure (a sparse picture flagged as blank, a sketch too slow for the default waits) and is kept until the algorithm's files change. Read it before debugging that failure.
- The smoke check refuses to run while `COLOR_PALETTE` is set in `settings.ts`: thumbnails and results must use each algorithm's own palette.
- The smoke check flags sparse pictures as blank (below 0.5% foreground pixels). Look at the thumbnail before treating it as a bug.
- Under load the smoke check can time out or report "Element is not attached". Rerun the failing names alone before debugging.
- To prove a refactor does not change a picture, render before and after with `Math.random` replaced by a fixed-seed generator (Playwright `page.addInitScript`) and compare the PNGs. Render the baseline twice: a sketch that differs between two baseline runs cannot be compared this way.

## Output and documentation

- `s` saves a PNG through the dev server into `output/<folder>/`; `v` records an 8-second MP4 that the browser downloads as `<folder>_<time>.mp4`.
- The README talks about the algorithms only: no years, no porting. It links to the gallery, `docs/gallery/README.md`: one page with every algorithm sorted by name, without years or porting. After adding algorithms, smoke-test them and run `uv run --project tools tools/gallery/main.py`, which needs a thumbnail in `output/_smoke/` for every algorithm.
- The README credits Manoloide's AllSketchs and quotes its MIT license in full. Keep both: the license requires the notice.
- Plans of work to do live in `docs/plans/`, one file per plan, indexed with their status in `docs/plans/README.md`. It is the project's TODO list: update a plan's status when work on it starts, and delete the plan when it is done.

## Daily Instagram story

- `.github/workflows/story.yaml` posts a random algorithm as an Instagram story every day. It has no `schedule` trigger (GitHub never ran it): a systemd timer on the web host starts it at 07:00 UTC through the `workflow_dispatch` API, with a fine-grained token limited to this repository ("Actions: Read and write"). The timer, its script and the token are managed in the infrastructure repository, not here. The workflow's run list shows whether the day's run started. A manual run takes `algorithm` (empty for a random one), `mode` (`motion` or `mixed`, empty for the `STORY_MODE` variable) and `dry_run` (render, upload and create the media container, but do not publish): `gh workflow run story.yaml -f dry_run=true -f mode=mixed`.
- `bun scripts/story.ts [--mode motion|mixed] [--algorithm <id>] [--still] [--site <url>]` renders the 1080 x 1920 story to `output/_story/<date>.<ext>`, with a band at the bottom ("Algorithm of the day #N" and the explorer URL). The mode comes from `--mode`, else `STORY_MODE`, else `motion`. In `motion` mode it draws a moving version whose last smoke test passed and records it; a failed recording moves on to another one, up to three different ones, and the script fails when none records (no story that day). In `mixed` mode it draws a still whose last smoke test passed; when that still has a moving version that passed too, the story is an 8-second MP4 of it. An MP4 is recorded at 1080 x 1920 frame by frame with its clock pinned (`stepAnimation` in `helpers/recordAnimation.ts`, reached through `window.__stepAnimation`) and encoded to H.264 by `ffmpeg`, which must be installed. In `mixed` mode, a still without a moving version, or whose recording fails, gives a JPEG of the still rendered at 540 x 960 with a device scale factor of 2. `--still` keeps to the JPEG. `START_DATE` in the script is the day of story #1. `scripts/render.ts` holds the headless rendering shared with the smoke check.
- Instagram does not take an uploaded file: it downloads it from a public URL. The workflow copies the JPEG or MP4 to the site's `/stories/` with rsync and deletes files older than 7 days. The deploy's rsync in `ci.yaml` excludes `/stories/`: keep the exclude, or each deploy deletes the images.
- `scripts/publish-story.ts` publishes through the Instagram API with Unified Login (`graph.facebook.com`): `POST /<IG_USER_ID>/media` with `media_type=STORIES` and `image_url` or `video_url`, wait for `FINISHED`, then `POST /<IG_USER_ID>/media_publish`. The API takes neither a link sticker nor a caption on a story, so the text is drawn into the image.
- Meta setup: the app's "Instagram API" use case with Unified Login (the Instagram Login setup is closed to new apps). The app belongs to a business portfolio (no business verification needed), stays in Development mode (no App Review: it only posts to its owner's account), and the account has the Instagram tester role. The token, generated in the dashboard ("Generate access tokens"), is a system user access token that never expires. Check it with `GET https://graph.facebook.com/v27.0/me/assigned_instagram_accounts?access_token=<token>`, which returns the account id.
- GitHub: secrets `IG_ACCESS_TOKEN` and `IG_USER_ID`, variable `SITE_URL` (the site's root URL, no trailing slash), optional variable `STORY_MODE` (`motion` when unset, `mixed` to draw stills too: `gh variable set STORY_MODE --body mixed`), and the deploy's `SSH_PRIVATE_KEY`, `SSH_HOST`, `SSH_USER` and `SERVER_PATH`. A local copy of the token, if any, goes in `.env` (ignored by git), never in a tracked file.

## Shell

The default shell is zsh: an unquoted `$VAR` holding several words is not split into arguments. Use an array, `$(...)`, or `bash -c` before passing a list to `cp`, `rm`, or `git`.

## Skills

On-demand procedures live in `.agents/skills/`. Read the matching skill before that work:

- `typescript` — types, imports, and Biome style when editing TypeScript
- `port-processing` — Processing to p5.js WEBGL (origin, Y axis, camera, scale)
