# Generative Art Collection

A collection of generative art algorithms implemented in TypeScript using [p5.js](https://p5js.org/).

![Example Image](output/antipi/1.png)

## Algorithms

Many of these algorithms are p5.js versions of [Manoloide](https://github.com/manoloide)'s Processing sketches, from his [AllSketchs](https://github.com/manoloide/AllSketchs) repository (see [Credits](#credits)). Others are original pieces of this collection.

Each algorithm creates its own kind of visual pattern or composition, and draws a new variation from a random seed every time it runs. Each one lives in its own folder under `algorithms/`, with an `index.ts` entry point. Some folders also hold variants as other files (`algorithms/paper/paper_2.ts`).

[Browse all the algorithms in the gallery](docs/gallery/README.md). Each thumbnail is labeled with the name that runs it (see [Choosing an algorithm](#choosing-an-algorithm)).

## Getting Started

### Installation

You need [Bun](https://bun.sh/) and a modern web browser.

1. Clone the repository:
   ```bash
   git clone https://github.com/bolinocroustibat/generative-art.git
   cd generative-art
   ```

2. Install dependencies:
   ```bash
   bun install
   ```

3. Start the development server:
   ```bash
   bun run dev
   ```

4. Open your browser and navigate to the local URL shown in your terminal (typically `http://localhost:5173`). It opens the explorer: a random algorithm with a random palette, and a panel to choose both.

### Commands

- `bun run dev`: development server
- `bun run build`: production build in `dist/`
- `bun run fix`: format and lint with Biome, fixing what it can
- `bun run check`: check formatting, lint and types without changing files
- `bun run typecheck`: check types only, with TypeScript
- `bun scripts/smoke.ts <name>`: render an algorithm headless and save a thumbnail to `output/_smoke/`

### Exploring

The root page, `index.html`, is the explorer. Each load draws a random algorithm with a random palette and a random seed, and writes all three in the URL (`/?algo=paper/paper_2&palette=bauhaus&seed=1234`): a URL draws the same picture again, so it can be shared or bookmarked. Changing the palette keeps the seed; changing the algorithm draws a new one. Its panel searches the algorithms and the palettes, draws either at random, or goes back to the algorithm's own palette (`?palette=own`). Algorithms with fixed colors take no palette.

### Choosing an algorithm

`dev.html` shows the algorithm chosen in `settings.ts`, with its own palette. Set `CURRENT_ALGORITHM` in `settings.ts` to an algorithm folder, or to a file within one:

```typescript
export const CURRENT_ALGORITHM = "paper"        // algorithms/paper/index.ts
export const CURRENT_ALGORITHM = "paper/paper_2" // algorithms/paper/paper_2.ts
```

With the development server running, you can also add `?algorithm=<name>` to the URL (`http://localhost:5173/dev.html?algorithm=paper/paper_2`). It takes precedence over the setting. `&seed=<number>` draws a given picture again; without it, the page draws a seed and writes it in the URL.

A seed draws the same picture with the same version of the code. Animations that depend on time can drift from one load to the next.

### Keyboard controls

All algorithms support the following keyboard controls:
- **Space**: Generate a new variation: the page reloads with a new seed in the URL
- **S**: Save the current canvas as a PNG image in `output/<algorithm>/`
- **V**: Record an 8-second MP4 of the animation. The browser downloads it to your downloads folder, named like `paper_2026-12-24_10-33-17.mp4` (`<algorithm>_<variant>_<time>` for a variant). It needs a browser that can encode MP4 video (WebCodecs); while it records, a counter shows progress and the other keys are ignored.

### Deployment

The CI (`.github/workflows/ci.yaml`) checks every push on `main` and every pull request. Pushing a tag deploys the site: it builds with the tag as the version, shown at the bottom of the explorer's panel, and copies `dist/` to the server with rsync.

```bash
git tag 1.0.0
git push origin 1.0.0
```

## Configuration

### Canvas dimensions

By default the canvas takes the size of the browser window, and the page reloads when the window is resized. Above 1500 x 960 pixels, sketches draw at pixel density 1 instead of 2, so a large screen doesn't slow them down.

For a fixed size, for example for a print, uncomment the constants in `settings.ts`:

```typescript
export const CANVAS_WIDTH = 1500
export const CANVAS_HEIGHT = 960
```

### Color palettes

Each algorithm draws with its own palette, from `data/palettes/algorithms/<algorithm>.ts`. A variant uses the palette named after its file (`eyes2017/eyes001` uses `eyes001` in `data/palettes/algorithms/eyes2017.ts`), or its algorithm's palette if it has none. An algorithm without a palette uses `default`, from `data/palettes/misc.ts`.

To use one palette everywhere on `dev.html`, set `COLOR_PALETTE` in `settings.ts`. It is commented out by default:

```typescript
// export const COLOR_PALETTE = "eyes2017/eyes001"
```

It can name any palette: a shared one from `data/palettes/art.ts`, `films.ts` or `misc.ts`, or any algorithm's palette by its id (`halftone`, or `word/halftone` for a variant's). A name that is not found locally is looked up in the movies palettes API (`MOVIES_PALETTES_API_URL` in `settings.ts`).

## Writing an algorithm

```
generative-art/
├── algorithms/              # One folder per algorithm
├── data/
│   ├── images/              # Images some algorithms draw from
│   ├── videos/              # Videos some algorithms draw from
│   └── palettes/
│       ├── algorithms/      # Each algorithm's own palettes, one file per folder
│       ├── art.ts           # Shared palettes after painters and art movements
│       ├── films.ts         # Shared palettes after films
│       └── misc.ts          # Other shared palettes, `default` included
├── helpers/                 # Code shared by several algorithms
│   ├── boxRenderer.ts       # Batched WebGL boxes for very large counts
│   ├── canvasDimensions.ts  # Canvas sizing utilities
│   ├── colorUtils.ts        # Color manipulation utilities
│   ├── curves.ts            # Catmull-Rom curve points
│   ├── delaunay.ts          # Delaunay triangulation
│   ├── index.ts             # Central export file for all helpers
│   ├── keyboardControls.ts  # Keyboard interaction utilities
│   ├── loadAlgorithm.ts     # Loads an algorithm by id, in dev and in the build
│   ├── loopTime.ts          # Loop period of moving versions and length of the MP4
│   ├── moviesPalettesApi.ts # Palettes from the movies palettes API
│   ├── outputPath.ts        # File names for saved images and videos
│   ├── pageSeed.ts          # The page's seed (?seed=), which seeds Math.random
│   ├── palettes.ts          # Loads every palette from data/palettes/
│   ├── processingShader.ts  # Processing texture shaders as p5 filters
│   ├── recordAnimation.ts   # MP4 recording of an animation
│   ├── saveImage.ts         # Image saving utilities
│   ├── simplexNoise.ts      # Simplex noise matching toxiclibs
│   ├── webgl.ts             # Shader compiling and matrix utilities for raw WebGL
│   └── …                    # Shapes, textures and palettes shared by a few algorithms
├── scripts/                 # Checks, smoke test, rendering and the daily story
├── tools/                   # Python tools (gallery, color and still extraction)
├── docs/                    # Gallery and plans
├── public/                  # Icons and the social preview image
├── settings.ts              # Global settings (algorithm selection, canvas dimensions, palette)
├── main.ts                  # Entry point of dev.html: loads the algorithm chosen in settings.ts
├── dev.html                 # Page that shows the algorithm chosen in settings.ts
├── index.html               # The explorer: random algorithm and palette, with a panel
├── explorer.ts              # Entry point of the explorer
├── explorer.css             # Styles of the explorer's panel
├── vite.config.mts          # Vite config: algorithm list, dev proxies, build
├── vite-env.d.ts            # Types of the values vite.config.mts provides (algorithm list, version)
└── style.css                # Global styles
```

A new algorithm is a folder `algorithms/<name>/` with an `index.ts` shaped like this:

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
		// Draw with getRandomColor(p, colors)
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

Then run `bun run fix` and `bun run check`.

## Credits

Most algorithms are based on [AllSketchs](https://github.com/manoloide/AllSketchs) by [Manoloide](https://github.com/manoloide), released under the MIT License:

```
MIT License

Copyright (c) 2020 Manolo ide

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
