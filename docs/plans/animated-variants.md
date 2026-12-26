# Animated variants for more algorithms

Status: in progress (batches 0 to 4 done; a look in a real browser and a few checks remain)

## Context

An algorithm can have a moving version, `<stem>_motion.ts` next to the file it animates (`spiral/spiral_motion.ts` for `spiral/index.ts`). There are 54 today: the 18 that existed before this plan, reworked in batch 0, and 36 added by batches 1 to 4. Up to 67 with the "later" list. About 90 other algorithms already move or draw over several frames. The rest stay static, and some families are excluded on purpose (see "Not animated").

The candidates come from a sort of the gallery sheets (`docs/gallery/`) with a look at their code, scored for ease and interest.

## What is in place

- **Naming and pairing**: `<stem>_motion.ts` pairs with `<stem>` (`index.ts` when `<stem>` is the folder). `vite.config.mts` (`listAlgorithms`) gives each entry `animated` and `counterpart` (`vite-env.d.ts`). The explorer shows "▶ Animated" or "■ Still" to switch between the two with the same palette and seed. `bun run check` runs `scripts/check-names.ts`, which fails on a `*Motion` file, on a `_motion` file without its still, and on an `algorithmName` that is not the id.
- **`helpers/loopTime.ts`**: `LOOP_SECONDS` (8, also the MP4's length), `loopPhase(p)` (0 to 2π, read from `p.millis()`, which recording pins), `loopNoise`, and `loopSpin` (a full turn or a swing, for shapes with no symmetry).
- **Every variant committed so far** gives its still's picture at time 0 (within a few % of pixels from antialiasing; cubegrid 10 to 16 %, its 1 px strokes at pixel density 1; candy 3.8 %, speckles drawn over circles the still paints over them), loops seamlessly over 8 s except montains (free drift), and keeps 30 fps at 1500 x 960 in Chromium with the GPU.
- **`helpers/p5NoiseShader.ts`**: p5's `noise()` in GLSL, from the same table as `p.noiseSeed`, for sketches that sample noise at hundreds of thousands of vertices a frame (ttttt, fieldop).
- **Stills fixed along the way**: tris and gusanos read `millis()` while generating (a seed was not one picture); mountain2 threw on a LINES band with an odd vertex count.

## Approach: one variant

Start from a reference: `spiral/spiral_motion.ts` (2D, stored shapes), `circulosdentrocirculos2/circulosdentrocirculos2_motion.ts` (re-seeding each frame), `vavo/vavo_motion.ts` (looping noise), `montains/montains_motion.ts` (canvas 2D paths for speed), `spiral2/spiral2_motion.ts` (WEBGL geometry built once).

1. Copy the still's logic into `<stem>_motion.ts`; never import from `index.ts` (it starts its own sketch).
2. `build()` spends the random calls in exactly the still's order and stores the shapes; motion-only random values (speeds, phases, directions) are drawn after all of the still's. `p.draw` redraws from the stored shapes plus a time term. Re-seeding with `p.randomSeed(seed)` every frame is fine when storing is impractical, as long as time is added after the random draws.
3. Time only through `loopPhase(p)`:
   - Rotations: whole turns per loop, or whole symmetry steps when the shape repeats after one, colours included. Swings `(sin(loop + φ) − sin(φ)) · amp` are zero at time 0.
   - Noise: move the sample along a circle that starts at the still's point, `p.noise(x + sin(loop)·r, y, (cos(loop) − 1)·r)` (p5's `noise(x, y)` is `noise(x, y, 0)`).
   - Avoid a motion whose frame at 4 s equals the one at 0 (a shift of exactly half a period), or it reads as standing still.
4. `p.pixelDensity(1)`, `p.frameRate(30)`, `algorithmName: "<folder>/<stem>_motion"`, a header comment that describes the motion, and `new p5(sketch)` at the end.
5. Speed: cache what does not move (`p.buildGeometry`, a framebuffer, typed arrays of noise that does not change), draw many vertices with canvas 2D paths instead of `vertex()`, and mix colours as numbers instead of building `p5.Color` objects. Lower the sampling only as a last resort, since it changes the picture.
6. A bug found in a still is fixed in the still, in the same commit as its variant.

## Verification (per batch)

- `bun run fix`, then `bun run check`.
- Still match and loop: render the still and the variant with `performance.now` driven by the test (Playwright `addInitScript`), capture the variant at 0, 4 and 8 s, and compare the PNGs: still vs 0 s near 0 %, 0 vs 4 s clearly above 0, 0 vs 8 s exactly 0 %. Look at the frames. `bun scripts/motion-check.ts --fps <ids>` does both this and the speed check below.
- Speed: page frame rate in a GPU Chromium (`--use-angle=metal`) at 1500 x 960, over a few seeds when the picture's size depends on the seed. The smoke check's software WebGL is too slow to judge.
- `bun scripts/smoke.ts` on the new variants and their stills (the folder's fingerprint changes). Commit only these entries of `scripts/smoke-results.json`.
- After the batch: `uv run --project tools tools/gallery/main.py`, and one commit per batch (`feat: animate <ids>`).

## Done

- **Batch 0** (the 18 existing variants): same picture as the still for spiral (gradient back), order3, cybergrids, forms, pliegues, oleone; loops for spiral, order3, cybergrids, forms, tris, pliegues, oleone, hexa, soles, cintas, rayos; cintas, montains, rayos and cybergrids sped up; pliegues' panel cuts slide.
- **Batch 1**: circulosdentrocirculos2, circulosdentrocirculos, spiral_twist, vavo, nomaten, el_arlequin_y_la_zebra, fachada, linesspacerects.
- **Batch 2**: tennis, mountain2, horizontes, ostracity, neonlights2017, neoncircles.
- **Batch 3**: arcos, arcss, discos, puntas, op, opop, taptap, gusanos, consta, patio, plasma, gricula, sand.
- **Batch 4**: cubegrid (the camera turns inside the cube), citys (the city turns, the camera swings), cilindros (stripes slide along the cylinders), escaleritas (the stack turns), starmod (each lattice group turns), ttttt (tile heights wave, on the GPU), fieldop (the moiré flows, on the GPU), toalla (the cloth ripples; repasador, almost the same sketch, stays still), moire (the screens circle).
- **Loops**: candy, diags, gotas, enredaderas, circity and planetes now loop through `loopPhase`; circity and enredaderas also start on the still's picture (their random order differed). cintas' lights fade in from zero.

## Remaining

### Later, if wanted

amoaluciana, cubenoises, circnoi, sheldon, spacee, violetica, telfi, popo, dricula, gridscircles, spiralquads, truchet, petalos.

### Follow-ups on the existing variants

- **Look in a real browser** at the variants whose motion measures small or has a known quirk, and decide if it is enough:
  - small motion: circulosdentrocirculos, horizontes (raise `LOOP_RADIUS` for more), tennis, neoncircles, consta, cilindros (only the stripes slide; the big plain cylinders stay still: kept as is for now);
  - quirks: escaleritas (around 4 s the walls turn away and the screen is mostly black), starmod (every group is half a turn round at 4 s, a visible beat), cintas (its lights lie in their ribbon's plane and flicker as stripes where they overlap);
  - two choices that differ from the first idea: arcos (a ripple through the radii on top of the rotation) and discos (half rings pulse instead of counter-rotating).
- **Frame rate over seeds**: consta (up to about 2,900 boxes for long spokes) and opop (50 to 60 fps depending on the seed) were measured on few seeds: `bun scripts/motion-check.ts --fps --seed <n>`.
- **p5 2.4**: linesspacerects, gricula, ttttt, fieldop and cilindros use p5 internals. Their checks are listed in `docs/plans/p5-2-4.md`.

## Not animated

These families get no motion variant; do not sort them again:

- Pixels, grain, watercolour, layered painting (`loadPixels`, `drawingContext` dots, `createGraphics` stacks): acid, bluurrr, dondon*, magik2-5, naif*, sogri*, texturas*, venas*, marbling, turing, dither, pixelsort…
- Simulations and slow accumulation, whose interest is the end state: dla, growth, cracks, rivers, physarum, pelotas, the lavita family…
- Figurative scenes and text: caritas*, cuerpos, persons02/03, ukiyo, word, tokioo, sol…
- Dense subdivisions and collages whose interest is fine detail: quadis*, qqqud*, mosaic*, buibui*, carto*, subdivisionrect…
- Trees, fur and hair: arbolito*, arboles, bolaspeludas…

Delete this plan when batch 4 and the follow-ups are done or dropped.
