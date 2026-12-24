# Generative Art Collection

A collection of generative art algorithms implemented in TypeScript using [p5.js](https://p5js.org/).

![Example Image](output/antipi/1.png)

## Algorithms

Each algorithm creates its own kind of visual pattern or composition, and draws a new variation from a random seed every time it runs. Each one lives in its own folder under `algorithms/`, with an `index.ts` entry point. Some folders also hold variants as other files (`algorithms/paper/paper2.ts`).

[Browse all the algorithms on the canvas](https://claude.ai/artifact/CWKGhcd1wArLSgRzLmgsaP). Each thumbnail is labeled with the name that runs it (see [Choosing an algorithm](#choosing-an-algorithm)).

## Getting Started

### Installation

You need [Bun](https://bun.sh/) and a modern web browser.

1. Clone the repository:
   ```bash
   git clone https://github.com/yourusername/generative-art.git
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

4. Open your browser and navigate to the local URL shown in your terminal (typically `http://localhost:5173`)

### Choosing an algorithm

Set `CURRENT_ALGORITHM` in `settings.ts` to an algorithm folder, or to a file within one:

```typescript
export const CURRENT_ALGORITHM = "paper"        // algorithms/paper/index.ts
export const CURRENT_ALGORITHM = "paper/paper2" // algorithms/paper/paper2.ts
```

With the development server running, you can also add `?algorithm=<name>` to the URL (`http://localhost:5173/?algorithm=paper/paper2`). It takes precedence over the setting.

### Keyboard controls

All algorithms support the following keyboard controls:
- **Space**: Generate a new variation with a random seed
- **S**: Save the current canvas as a PNG image in `output/<algorithm>/`

## Configuration

### Canvas dimensions

You can set canvas dimensions by modifying the constants in `settings.ts`:

```typescript
// Canvas dimensions
export const CANVAS_WIDTH = 960
export const CANVAS_HEIGHT = 960
```

If these constants are commented out, the canvas will use the window dimensions.

### Color palettes

The color palette is independent from the algorithm. Set the palette to use with the `COLOR_PALETTE` value in `settings.ts`:

```typescript
// Color palette to use
export const COLOR_PALETTE = "op_prob1"
```

Hand-made palettes are in `data/colorsPalettes.ts`, and each algorithm's own palettes are in `data/palettes/<algorithm>.ts`. All of them can be used with any algorithm. A name that is not found locally is looked up in the movies palettes API (`MOVIES_PALETTES_API_URL` in `settings.ts`).

## Writing an algorithm

```
generative-art/
├── algorithms/              # One folder per algorithm
├── data/
│   ├── colorsPalettes.ts    # Hand-made color palettes
│   └── palettes/            # Each algorithm's own palettes
├── helpers/                 # Shared utility functions
│   ├── canvasDimensions.ts  # Canvas sizing utilities
│   ├── colorUtils.ts        # Color manipulation utilities
│   ├── index.ts             # Central export file for all helpers
│   ├── keyboardControls.ts  # Keyboard interaction utilities
│   └── saveImage.ts         # Image saving utilities
├── settings.ts              # Global settings (algorithm selection, canvas dimensions, palette)
├── main.ts                  # Main entry point that loads the selected algorithm
├── index.html               # Main HTML entry point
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

Run `bun run check` to format and lint with Biome.
