# Moving versions for every algorithm

Status: in progress (rounds 2 and 3 done; next: round 4, from "Later")

## Context

The project's main goal is a moving version for every algorithm where the motion is possible and makes sense (see "Not animated" for the families left out). This plan tracks it in rounds; each round adds its batches here instead of starting a new plan. Only after that comes a further, secondary goal: new original pieces, animated, until ports are a minority of the collection. On 2027-01-02, after round 2: 149 moving versions, 68 originals out of 986 stills.

Rounds so far:
- Round 1, an earlier plan under the same file name, gave the first 67 moving versions (deleted in 5c0550e, readable with `git show 5c0550e^:docs/plans/animated-variants.md`).
- Round 2 (batches 1 to 8, below) gave 82 more on 2027-01-02. Its candidates were picked like this: of the 919 stills without a moving version, sketches that already move, that draw over several frames (`dataset.done`), pixel work, text, failed smoke tests and the "Not animated" families were dropped, which left 531. Each was scored from its code and thumbnail on ease (1-3) and interest (1-3): 42 at 3/3, 41 at ease 2 and interest 3 (these made round 2), 62 at ease 3 and interest 2, and 41 at 2/2.
- Round 3 (batches 9 to 15, below) gave 65 more on 2027-01-02 (215 moving versions in all; flores dropped). It took the 62 at ease 3 and interest 2, plus five at 2/2 whose family helper can now move (`helpers/orderco.ts`, `helpers/qudes.ts`, `helpers/tesse.ts`). All 67 were checked on 2027-01-02: no moving version yet, last smoke test passed.

Scores and hints come from a quick skim. Before writing each variant, read its still properly. Drop it, and take one from "Later", if moving it changes its structure, costs too much, or shows no visible motion (interest 2 pieces are often sparse: check that something clear moves).

## Approach: one variant

Reference files: `algorithms/geogeo/geogeo_motion.ts` (the reference pace, sprite atlas), `algorithms/truchet/truchet_motion.ts` (stored tiles, canvas 2D layers), `algorithms/spiral/spiral_motion.ts`, `algorithms/circulosdentrocirculos2/circulosdentrocirculos2_motion.ts` (re-seeding each frame), `algorithms/vavo/vavo_motion.ts` (looping noise), `algorithms/montains/montains_motion.ts` (2D paths for speed). Helpers: `helpers/loopTime.ts` (`loopPhase`, `loopNoise`, `loopSpin`, `LOOP_SECONDS`), `helpers/spriteAtlas.ts` (`packSprites`: draw each shape once into atlas pages, then turn it with `drawImage` each frame, the usual way to keep thousands of shapes at 60 fps), `helpers/spinMesh.ts` (WebGL2 triangles with a colour per corner, each group turned about its centre in the vertex shader), `helpers/p5NoiseShader.ts` (p5 noise on the GPU), `helpers/boxRenderer.ts`, `helpers/webgl.ts` (`compileShader`, `linkProgram`). Family helpers shared by a few stills (`helpers/tesse.ts`, `helpers/qudes.ts`, `helpers/orderco.ts`) are imported directly; code shared by one family goes there, not in a new file.

1. New file `algorithms/<folder>/<stem>_motion.ts`, a copy of the still. Never import from the still.
2. `build()` spends the random calls in the still's order and stores the shapes. Random values used only by the motion are drawn after all of the still's. `p.draw` redraws from the stored shapes plus time.
3. Time comes only from `loopPhase(p)`, and the motion loops over 8 s:
   - Rotations: whole turns, or whole symmetry steps.
   - Swings: `(sin(loop + φ) − sin(φ))·amp`, which is 0 at t = 0.
   - Noise: sampled along a circle that starts at the still's point.
   - Avoid a motion whose frame at 4 s equals the frame at 0: a plain `sin(loop)` swing of the whole picture, or a turn of exactly one symmetry step per half loop. `(1 − cos(loop)) / 2` peaks at 4 s.
   - Something clearly visible must move: the check counts a pixel as changed only above a gray difference of 40, so a motion of faint shapes alone reads as 0 % (ciscis was dropped for this).
   - Slow motion is preferred: `algorithms/geogeo/geogeo_motion.ts` has the reference pace (swings of 0.3 to 0.6 rad per loop for large shapes; a whole turn per loop only for small ones).
4. `p.pixelDensity(1)` (2, like the still, with a comment, when its lines are finer than a pixel and density 1 makes still vs 0 s differ by more than about 5 %: noiiiii, fabri, lains, espirales, circlesincircles), `p.frameRate(30)`, `algorithmName` set to the moving version's id (its still's id followed by `_motion`: `spiral_motion`, `op/op_11_motion`), a header comment that describes the motion, and `new p5(sketch)` at the end.
5. Speed: cache what doesn't move (offscreen canvas, `buildGeometry`, precomputed noise), and use canvas 2D paths for many vertices. Lower the sampling only as a last resort.
6. A bug found in a still is fixed in the still, in the same commit as its variant. A frequent one: `p.fill(c)` is skipped when `c` equals the last `p.fill`, so after a gradient set straight on `ctx.fillStyle` the shape takes that gradient (fixed in laditos and cocirco; datitos keeps it, barely visible).
7. Shared code stays shared. `orderco03` is built by `helpers/orderco.ts`, so add a time parameter to that helper instead of copying it. Its picture at t = 0 must not change.

## Batches

### Round 2: done

Each batch is about 10 variants grouped by kind of motion, with one commit per batch (`feat: animate <ids>`).

**Batch 1: rings and discs that turn (3/3)**: done
arcos/thin, circles003, circulosdete, maja, studio, linesrects, moley, op/op_11, colcha, gradcity, baclares

**Batch 2: shapes turning in their tiles (3/3)**: done
arcoscampestres, cosolenguajeana, mmggmm, rhombus, rectis, trastos, triangulargradient, geogeo, marca, funester, linescirculares

**Batch 3: noise moving along a circle (3/3)**: done
blue, daaa, polos, popote, ordercurve, orderlines, qudes, tristris, noiiiii, juice

**Batch 4: a parameter that swings (3/3)**: done
tesse (swing the skew aw/ah), tesse/tesse_5, spiral_square (twist rt), insitu (lerp ratio), fabri (wave phase), laditos (columns slide), quadshadow (the light turns), esferitas (terminator swings), tristin (3D turn). Dropped: ciscis (only faint wireframes move, the check sees no motion)

**Batch 5: rotations that need some work (2/3)**: done
arc (boxRenderer), boxes (cached hex layers), circlescirclescircles, circlesincircles, cocirco, datitos, nipon, nodines, ostras, patopato

**Batch 6: rotations and swings that need some work (2/3)**: done
piso (cache the background arcs), plasma006, plasma007, radigrafff, virus, caramel (the shadows sweep), trisintris, lains (rings zoom outward), espirales, datido, fieeee (camera in the tunnel)

**Batch 7: warps and noise fields (2/3)**: done
ailan, bluevel, flat, gtgt, lelex, peligths, razones, rosas, sphhhh, shards, tesse/tesse_2, tesse/tesse_4, op/op_16

**Batch 8: heavy, needs performance work (2/3)**: done
linesordernoise (66k noise samples per frame: GPU noise or a precomputed grid), lissapack, lulu, martol (about 1M vertices), op/op_15, opena, orderco03 (via `helpers/orderco.ts`)

### Round 3: done

**Batch 9: shapes turning in place (3/2)**: done
triangulosss, tritt, tteett (whole turns), thepaper (200 marks, whole turns), rots (80 rects swing about their centres), mmmta (polygons inside their rectangles), labial (squares and dots inside each rectangle), luces (triangles a third of a turn; crosses pulse), mmxxmm (diamonds a quarter turn; stars twinkle), moscas (starbursts one segment per loop), datata (triangulated disc, one turn, same triangulation)

**Batch 10: tiles that flip or swing (3/2)**: done
arccir, arcttt (quarter discs and fans swing about their corner pivots, phase from the grid), cirpo (quarter shapes flip in a noise wave), esquinas (corner tiles quarter turns, staggered), popop (bars and corners flip one tile at a time), troil, troilo (corner-shape fractions swing: cells open and close), valval (fan angles open and close), pecuce (nested-square offsets breathe), vaop (concentric-square amplitudes pulse by checker cell), playstop (dots pulse, phases across the grid)

**Batch 11: sizes and glows that breathe or drift (3/2)**: done
circlesalpha (radii breathe by position), dada (radial-gradient rings breathe), traer, traera (additive circles pulse in size and alpha), cells, circir, diez, humo (glows drift on small loops), perurumrum (spheres float in the lit room), minimal (shadow stripes turn, radii breathe). Dropped: flores (the flower is so pale on white that even a large motion reads as 0 % on half the seeds)

**Batch 12: stripes and bars that slide (3/2)**: done
linetextures, linetextures2 (dash rows slide in alternate directions), op/op_12, op/op_13 (grid slides diagonally over the checkerboard), hori01 (stripes slide vertically), hsbsdde (capsules slide along their direction and back), toys (bars slide along their 45° axes), remove (concentric stripes scroll inward), temor (strokes tremble along their axis), gradients (colour offset cycles one palette length), gradgrad (band angles swing), circlesandgrids (stripes slide one period; central rings turn)

**Batch 13: noise fields on a loop circle (3/2)**: done
llgg, moisai (noise colour flows across the mosaics), nabta (Delaunay mesh colours flow), culebra (dot sizes breathe), damino (band widths breathe), eyes2017/eyes001 (stripe twist winds and unwinds around the eye), circulos (rings drift and turn in their clipped tiles), gradienteees (conic-gradient balls turn; cubes stay)

**Batch 14: 3D turns and camera sways (3/2)**: done
bbnn (box geometry built once, tumbles), cuadris (cluster turns about its random axis), conitos (cones spin; tilt swings), muritos (wall grid turns about the view axis), ojosss (sphere cloud turns), floripanos (dandelion sphere, one turn), pelines3d (camera swings around the stored flow lines), pirisporis (disc constellation turns, small tilt), balcon (camera sways in the room)

**Batch 15: families whose helper now moves (2/2)**: done
orderco, ordercurveop (`ordercoWarpPoint(warp, x, y, time)` and `ORDERCO_WARP_GLSL` in `helpers/orderco.ts`, as `orderco03_motion` uses them), razon (the warp field from `createWarp(...).field()` in `helpers/qudes.ts`, as `razones_motion`), tesse/tesse_1, tesse/tesse_3 (`walkLine` and `morphLine` in `helpers/tesse.ts`, as `tesse_2_motion`)

### Round 4: to plan

**Later (2/2, 36 left)**
apollorings, bab, balls, bano, bbballs, blobs, caramelo, circle_quad, circulosformas, ciscis002, crayon, cuda, datatata, design, fibra, fields2017, fil, flowwers2019, grill, huevo, lilililinn, miedo, ostracity02, pipi, pirisporisto, quaddiag, reretete, reretete3, rositas, rotaciones, rotsnoise, saturnos, sha, subbox, subdivivi, torta. Hints for each are in the round 2 scoring notes; score them again from their code before starting. Beyond them: the ~380 stills scored below 2, and the ~210 that draw over several frames, never sorted.

## Speed

- `algorithms/geogeo/geogeo_motion.ts` has the pace the user likes: large shapes swing 0.3 to 0.6 rad over the loop. On 2027-01-02, among the 129 moving versions ranked by the share of pixels that change in 0.5 s, it came 96th.
- The ten liveliest were slowed by about 1.5 that day, keeping their 8 s loop: starmod (every group one turn), arcos (inner rings two turns, not three), rayos (one third of a turn), nomaten (one ray period), moire, telfi and fieldop (smaller circles), cubegrid, moley and cybergrids (out and back instead of a whole turn or period). The user asked not to slow others for now.
- A moving version of a variant takes its still's palette (`tesse/tesse_5_motion` draws with the `tesse_5` key): `algorithmPalette` in `helpers/colorUtils.ts`.

## Bookkeeping

- Tick off each batch here as it lands (`: done` after its title). Commit and push each batch; push a release tag (it deploys) only when the user asks for it. When a round is done, replace its candidates and batches with the next round's. Delete the plan and its row in `README.md` only when every algorithm that can move has a moving version, or when the goal is dropped.

## Verification (per batch)

- `bun run fix`, then `bun run check` (names, motion pairs, `algorithmName`).
- `bun scripts/motion-check.ts --fps <still id>_motion ...` (`spiral_motion`, `op/op_11_motion`) checks each variant. Still vs 0 s should be near 0 %. 0 vs 4 s should be above 0 (a low share is fine for slow motions). 0 vs 8 s should be 0 %. The page should hold ≥ 30 fps at 1500 x 960. Look at the frames in `output/_motion/`.
- `bun scripts/smoke.ts --changed`, which covers the new variants and their stills, since the folder fingerprint changes (while other work is in progress in the tree, name the ids instead). If `helpers/orderco.ts` changes, also run every algorithm that imports it (`grep -rl orderco algorithms`). Commit only those entries of `scripts/smoke-results.json`.
- After each batch: `uv run --project tools tools/gallery/main.py`, then commit.

## Not animated

These families get no moving version; do not sort them again:

- Pixels, grain, watercolour, layered painting (`loadPixels`, `drawingContext` dots, `createGraphics` stacks): acid, bluurrr, dondon*, magik2-5, naif*, sogri*, texturas*, venas*, marbling, turing, dither, pixelsort…
- Simulations and slow accumulation, whose interest is the end state: dla, growth, cracks, rivers, physarum, pelotas, the lavita family…
- Figurative scenes and text: caritas*, cuerpos, persons02/03, ukiyo, word, tokioo, sol…
- Dense subdivisions and collages whose interest is fine detail: quadis*, qqqud*, mosaic*, buibui*, carto*, subdivisionrect…
- Trees, fur and hair: arbolito*, arboles, bolaspeludas…
- Sketches that draw over several frames (`canvas.dataset.done`, about 210): not sorted in this plan.
