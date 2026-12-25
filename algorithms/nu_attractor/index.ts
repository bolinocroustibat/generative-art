import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	gradientColor,
	paletteToRgb,
	type Rgb,
} from "../../helpers/paletteGradient.ts"

// A strange attractor: a point jumps by a fixed map (Clifford's or De Jong's, with random
// coefficients) tens of millions of times, and every device pixel counts its visits.
// Coefficients are drawn again until a short trial run spreads over enough of the plane.
// Each pixel also averages the direction of the jumps that land on it, which picks its
// color along the palette; the visit count, on a log scale, sets how far that color
// covers the paper. Drawn over frames.

const PER_FRAME = 1500000
type MapFn = (x: number, y: number) => [number, number]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D
	let width = 0
	let height = 0
	let counts = new Float32Array(0)
	let hues = new Float32Array(0)
	let jump: MapFn = (x, y) => [x, y]
	// Attractor space to device pixels
	let scale = 1
	let offsetX = 0
	let offsetY = 0
	let px = 0.1
	let py = 0.1
	let done = 0
	let total = 0
	let paper: Rgb = [0, 0, 0]
	let inks: Rgb[] = []
	let image: ImageData | null = null
	let contrast = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		context = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11

	const makeMap = (): MapFn => {
		const a = p.random(-2.2, 2.2)
		const b = p.random(-2.2, 2.2)
		const c = p.random(-2.2, 2.2)
		const d = p.random(-2.2, 2.2)
		if (p.random(1) < 0.5) {
			// Clifford
			return (x, y) => [
				Math.sin(a * y) + c * Math.cos(a * x),
				Math.sin(b * x) + d * Math.cos(b * y),
			]
		}
		// De Jong
		return (x, y) => [
			Math.sin(a * y) - Math.cos(b * x),
			Math.sin(c * x) - Math.cos(d * y),
		]
	}

	// Share of a coarse grid over the trial run's bounds that the run visits
	const trial = (
		fn: MapFn,
	): { spread: number; bounds: [number, number, number, number] } => {
		let x = 0.1
		let y = 0.1
		const points: [number, number][] = []
		for (let i = 0; i < 20000; i++) {
			;[x, y] = fn(x, y)
			if (i > 100) points.push([x, y])
		}
		let minX = Number.POSITIVE_INFINITY
		let minY = Number.POSITIVE_INFINITY
		let maxX = Number.NEGATIVE_INFINITY
		let maxY = Number.NEGATIVE_INFINITY
		for (const [qx, qy] of points) {
			minX = Math.min(minX, qx)
			minY = Math.min(minY, qy)
			maxX = Math.max(maxX, qx)
			maxY = Math.max(maxY, qy)
		}
		const w = maxX - minX
		const h = maxY - minY
		if (!(w > 0.5 && h > 0.5)) return { spread: 0, bounds: [0, 0, 1, 1] }
		const cells = new Set<number>()
		for (const [qx, qy] of points) {
			cells.add(
				Math.floor(((qx - minX) / w) * 99) * 100 +
					Math.floor(((qy - minY) / h) * 99),
			)
		}
		return { spread: cells.size / 10000, bounds: [minX, minY, maxX, maxY] }
	}

	const generate = (): void => {
		p.randomSeed(seed)
		width = context.canvas.width
		height = context.canvas.height
		counts = new Float32Array(width * height)
		hues = new Float32Array(width * height)
		image = new ImageData(width, height)

		let bounds: [number, number, number, number] = [-2, -2, 2, 2]
		for (let attempt = 0; attempt < 200; attempt++) {
			const fn = makeMap()
			const result = trial(fn)
			if (result.spread > 0.12 && result.spread < 0.75) {
				jump = fn
				bounds = result.bounds
				break
			}
		}
		const [minX, minY, maxX, maxY] = bounds
		const margin = 0.08
		scale = Math.min(
			(width * (1 - 2 * margin)) / (maxX - minX),
			(height * (1 - 2 * margin)) / (maxY - minY),
		)
		offsetX = width / 2 - ((minX + maxX) / 2) * scale
		offsetY = height / 2 - ((minY + maxY) / 2) * scale

		const sorted = paletteToRgb(p, colors).sort(
			(c1, c2) => luminance(c1) - luminance(c2),
		)
		const dark = p.random(1) < 0.6
		paper = dark ? sorted[0] : sorted[sorted.length - 1]
		inks = p.shuffle(dark ? sorted.slice(1) : sorted.slice(0, -1))
		if (inks.length === 0) inks = [dark ? [255, 255, 255] : [0, 0, 0]]
		contrast = p.random(0.5, 0.9)

		// The first jumps lead onto the attractor and are left out
		px = 0.1
		py = 0.1
		for (let i = 0; i < 1000; i++) [px, py] = jump(px, py)
		done = 0
		total = Math.round((30000000 * (width * height)) / (3000 * 1920))
		context.canvas.dataset.done = "false"
		p.loop()
	}

	const render = (): void => {
		if (!image) return
		let max = 0
		for (let k = 0; k < counts.length; k++) max = Math.max(max, counts[k])
		const logMax = Math.log1p(max)
		const out = image.data
		const span = inks.length
		for (let k = 0, o = 0; k < counts.length; k++, o += 4) {
			const n = counts[k]
			let r = paper[0]
			let g = paper[1]
			let b = paper[2]
			if (n > 0) {
				const t = (Math.log1p(n) / logMax) ** contrast
				// Mean jump direction, 0 to 1, spread along the palette
				const c = gradientColor(inks, (hues[k] / n) * span, 1)
				r += (c[0] - r) * t
				g += (c[1] - g) * t
				b += (c[2] - b) * t
			}
			out[o] = r
			out[o + 1] = g
			out[o + 2] = b
			out[o + 3] = 255
		}
		context.save()
		context.setTransform(1, 0, 0, 1, 0, 0)
		context.putImageData(image, 0, 0)
		context.restore()
	}

	p.draw = (): void => {
		if (!image) return
		const end = Math.min(total, done + PER_FRAME)
		let x = px
		let y = py
		for (; done < end; done++) {
			const [nx, ny] = jump(x, y)
			const sx = Math.floor(nx * scale + offsetX)
			const sy = Math.floor(ny * scale + offsetY)
			if (sx >= 0 && sy >= 0 && sx < width && sy < height) {
				const k = sy * width + sx
				counts[k] += 1
				hues[k] += Math.atan2(ny - y, nx - x) / (2 * Math.PI) + 0.5
			}
			x = nx
			y = ny
		}
		px = x
		py = y
		if (done >= total) {
			render()
			p.noLoop()
			context.canvas.dataset.done = "true"
		} else if (p.frameCount % 3 === 0) {
			render()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_attractor",
	})
}

new p5(sketch)
