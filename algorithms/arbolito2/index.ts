import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Depth of each tree's recursion
const TOTAL_ITE = 18
// Time spent drawing trees per frame, in milliseconds
const FRAME_BUDGET = 50
// Stroke widths are rounded to 1 / WIDTH_STEPS px
const WIDTH_STEPS = 16

type Rgb = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let treeCount = 0
	let cursor = 0
	// Processing sketch was 960 px tall
	let unit = 1
	// Quantization of palette positions and stroke widths for batched strokes
	const COLOR_RESOLUTION = 16
	let colorSteps = 16

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		colorSteps = colors.length * COLOR_RESOLUTION
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	// Trees are drawn back to front over several frames; the random state carries over
	p.draw = (): void => {
		if (cursor >= treeCount) {
			// Forest finished: stop the loop so captures can tell the image is complete
			if (p.isLooping()) {
				p.noLoop()
				// Marks the canvas so captures can wait for the complete image
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		const start = performance.now()
		while (cursor < treeCount && performance.now() - start < FRAME_BUDGET) {
			const val = cursor / treeCount
			const cx = p.random(p.width)
			const cy = p.lerp(-p.height * 0.1, p.height * 1.3, val ** 1.2)
			const s = (500 - 60 * (1 - val)) * unit * p.random(0.6, 1)
			arbol(cx, cy, s)
			cursor++
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)
		unit = p.height / 960
		// 1800 trees on a 960 x 960 canvas, same density on any aspect ratio
		treeCount = p.round((1800 * p.width) / p.height)
		cursor = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	// Segments of the current tree, grouped by quantized stroke width and color
	const buckets = new Map<number, number[]>()

	const arbol = (x: number, y: number, size: number): void => {
		const a = p.PI * 1.5
		const s = size / 5
		const det = 0.005 / unit
		const c = p.noise(x * det, y * det) * colors.length
		const ms = p.noise(x * det + 400, y * det + 40)
		buckets.clear()
		rama(x, y, a, s * ms, c, TOTAL_ITE)
		// Widest branches first, so the trunk sits under the twigs
		const keys = [...buckets.keys()].sort((k1, k2) => k2 - k1)
		for (const key of keys) {
			const segments = buckets.get(key)
			if (!segments) continue
			const widthStep = Math.floor(key / colorSteps)
			const lineWidth = Math.max(widthStep, 0.5) / WIDTH_STEPS
			ctx.lineWidth = lineWidth
			// Caps only show on strokes wider than a pixel, and butt caps are much cheaper
			ctx.lineCap = lineWidth >= 1 ? "round" : "butt"
			ctx.strokeStyle = getColor((key % colorSteps) / COLOR_RESOLUTION)
			ctx.beginPath()
			for (let i = 0; i < segments.length; i += 4) {
				ctx.moveTo(segments[i], segments[i + 1])
				ctx.lineTo(segments[i + 2], segments[i + 3])
			}
			ctx.stroke()
		}
	}

	const rama = (
		x: number,
		y: number,
		a: number,
		size: number,
		c: number,
		iteration: number,
	): void => {
		const nx = x + Math.cos(a) * size
		const ny = y + Math.sin(a) * size
		const width = 8 * size * 0.01
		const v = Math.abs(c) % colors.length
		const key =
			Math.round(width * WIDTH_STEPS) * colorSteps +
			(Math.round(v * COLOR_RESOLUTION) % colorSteps)
		let segments = buckets.get(key)
		if (!segments) {
			segments = []
			buckets.set(key, segments)
		}
		// Segments outside the canvas are skipped, the random calls below still run
		const margin = width
		const outside =
			(x < -margin && nx < -margin) ||
			(y < -margin && ny < -margin) ||
			(x > p.width + margin && nx > p.width + margin) ||
			(y > p.height + margin && ny > p.height + margin)
		if (!outside) segments.push(x, y, nx, ny)
		const s = size * p.random(p.random(0.6, 0.8), 0.95)
		const ite = iteration - 1
		if (ite > 0) {
			if (p.random(1) < 0.8) {
				rama(nx, ny, a - p.random(0.2, 0.4), s, c + p.random(0.2), ite)
			}
			if (p.random(1) < 0.8) {
				rama(nx, ny, a + p.random(0.2, 0.4), s, c + p.random(0.2), ite)
			}
		}
	}

	// Palette position interpolated between two neighbor colors, alpha 240
	const getColor = (value: number): string => {
		const n = rgbColors.length
		const v = Math.abs(value) % n
		const c1 = rgbColors[Math.floor(v) % n]
		const c2 = rgbColors[Math.floor(v + 1) % n]
		const t = v % 1
		const r = c1[0] + (c2[0] - c1[0]) * t
		const g = c1[1] + (c2[1] - c1[1]) * t
		const b = c1[2] + (c2[2] - c1[2]) * t
		return `rgba(${r | 0},${g | 0},${b | 0},0.941)`
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "arbolito2",
	})
}

new p5(sketch)
