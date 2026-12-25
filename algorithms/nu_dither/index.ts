import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import { paletteToRgb, type Rgb } from "../../helpers/paletteGradient.ts"

// A noise field reduced to a few inks by dithering. The field is fractal noise warped by
// fractal noise, sometimes ridged, sometimes a handful of big soft shapes or bands of a
// gradient, stretched and turned at random and equalized so every ink shows. Three to five
// colors of the palette, in order of luminance, form a ramp; the field picks a place along it
// and a dithering method, chosen per seed, decides between the two nearest inks: error
// diffusion (Floyd-Steinberg, Atkinson, Jarvis-Judice-Ninke), an ordered Bayer matrix of
// 2, 4 or 8, a blue-noise mask, or halftone lines or dots. Pixels go from fine to chunky. On
// some seeds a second zone, cut out by a shape or a noise mask, gets its own method, its own
// pixel size and sometimes its own inks. Everything is computed in typed arrays and blitted
// through ImageData without smoothing.

type Method =
	| "floyd"
	| "atkinson"
	| "jarvis"
	| "bayer2"
	| "bayer4"
	| "bayer8"
	| "blue"
	| "lines"
	| "dots"
type Zone = {
	method: Method
	size: number
	ramp: Rgb[]
	angle: number
	period: number
	inside: ((x: number, y: number) => boolean) | null
}
type Diffusion = [number, number, number][]

const METHODS: Method[] = [
	"floyd",
	"atkinson",
	"jarvis",
	"bayer2",
	"bayer4",
	"bayer8",
	"blue",
	"lines",
	"dots",
]

// Neighbor offsets (dx, dy) and weights of each error-diffusion kernel
const KERNELS: Record<string, Diffusion> = {
	floyd: [
		[1, 0, 7 / 16],
		[-1, 1, 3 / 16],
		[0, 1, 5 / 16],
		[1, 1, 1 / 16],
	],
	atkinson: [
		[1, 0, 1 / 8],
		[2, 0, 1 / 8],
		[-1, 1, 1 / 8],
		[0, 1, 1 / 8],
		[1, 1, 1 / 8],
		[0, 2, 1 / 8],
	],
	jarvis: [
		[1, 0, 7 / 48],
		[2, 0, 5 / 48],
		[-2, 1, 3 / 48],
		[-1, 1, 5 / 48],
		[0, 1, 7 / 48],
		[1, 1, 5 / 48],
		[2, 1, 3 / 48],
		[-2, 2, 1 / 48],
		[-1, 2, 3 / 48],
		[0, 2, 5 / 48],
		[1, 2, 3 / 48],
		[2, 2, 1 / 48],
	],
}

// Bayer matrix of size n (a power of two), as thresholds in (0, 1), built by doubling
const bayer = (n: number): Float32Array => {
	let m = [0]
	let size = 1
	while (size < n) {
		const next = new Array<number>(4 * size * size)
		const w = size * 2
		for (let y = 0; y < size; y++) {
			for (let x = 0; x < size; x++) {
				const v = 4 * m[y * size + x]
				next[y * w + x] = v
				next[y * w + x + size] = v + 2
				next[(y + size) * w + x] = v + 3
				next[(y + size) * w + x + size] = v + 1
			}
		}
		m = next
		size = w
	}
	return Float32Array.from(m, (v) => (v + 0.5) / (n * n))
}

// A 64 x 64 blue-noise mask: cells are ranked by filling, one after another, the emptiest
// place, measured by a Gaussian energy on the torus
const BLUE_SIZE = 64
let blueMask: Float32Array | null = null
const blueNoise = (): Float32Array => {
	if (blueMask) return blueMask
	const n = BLUE_SIZE
	const energy = new Float32Array(n * n)
	const taken = new Uint8Array(n * n)
	const mask = new Float32Array(n * n)
	let state = 12345
	for (let i = 0; i < n * n; i++) {
		state = (state * 1103515245 + 12345) & 0x7fffffff
		energy[i] = (state / 0x7fffffff) * 1e-4
	}
	const radius = 6
	const kernel: number[] = []
	for (let dy = -radius; dy <= radius; dy++) {
		for (let dx = -radius; dx <= radius; dx++) {
			kernel.push(Math.exp(-(dx * dx + dy * dy) / (2 * 1.6 * 1.6)))
		}
	}
	for (let rank = 0; rank < n * n; rank++) {
		let best = -1
		let low = Infinity
		for (let i = 0; i < n * n; i++) {
			if (!taken[i] && energy[i] < low) {
				low = energy[i]
				best = i
			}
		}
		taken[best] = 1
		mask[best] = (rank + 0.5) / (n * n)
		const bx = best % n
		const by = (best / n) | 0
		let k = 0
		for (let dy = -radius; dy <= radius; dy++) {
			const row = ((by + dy + n) % n) * n
			for (let dx = -radius; dx <= radius; dx++) {
				energy[row + ((bx + dx + n) % n)] += kernel[k++]
			}
		}
	}
	blueMask = mask
	return mask
}

const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D
	let widthPx = 0
	let heightPx = 0
	// The field, sampled every GRID physical pixels
	const GRID = 3
	let gridW = 0
	let gridH = 0
	let field = new Float32Array(0)
	let fieldRow = 0
	let sample: (x: number, y: number) => number = () => 0
	let zones: Zone[] = []
	let equalize = 0
	let curve = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		context = p.drawingContext as CanvasRenderingContext2D
		context.canvas.dataset.done = "false"
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const fbm = (
		x: number,
		y: number,
		octaves: number,
		ridged: boolean,
	): number => {
		let sum = 0
		let amp = 0.5
		let norm = 0
		for (let o = 0; o < octaves; o++) {
			const n = simplexNoise(x, y)
			sum += (ridged ? 1 - Math.abs(n) * 2 : n) * amp
			norm += amp
			amp *= 0.5
			x = x * 2.03 + 17.1
			y = y * 2.03 - 9.7
		}
		return sum / norm
	}

	// A field over coordinates scaled to the canvas's shorter side
	const buildField = (): ((x: number, y: number) => number) => {
		const kind = p.random(["warp", "warp", "ridged", "shapes", "bands"])
		const ox = p.random(1000)
		const oy = p.random(1000)
		const scale = p.random(1) < 0.35 ? p.random(0.4, 1) : p.random(1, 2.6)
		const angle = p.random(Math.PI * 2)
		const ca = Math.cos(angle)
		const sa = Math.sin(angle)
		const stretch = p.random(1) < 0.4 ? p.random(1.5, 4) : 1
		const warp = p.random(0.5, 3.5)
		const octaves = p.floor(p.random(3, 6))
		// Turned and stretched coordinates
		const frame = (x: number, y: number): [number, number] => [
			((x * ca - y * sa) * scale) / stretch,
			(x * sa + y * ca) * scale,
		]

		if (kind === "warp" || kind === "ridged") {
			const ridged = kind === "ridged"
			const twice = p.random(1) < 0.6
			const bend = twice ? Math.min(warp, 2.5) : warp
			return (x, y) => {
				const [u, v] = frame(x, y)
				let qx = fbm(u + ox, v + oy, octaves, false)
				let qy = fbm(u + ox + 5.2, v + oy + 1.3, octaves, false)
				if (twice) {
					const rx = fbm(
						u + bend * qx + ox + 1.7,
						v + bend * qy + oy + 9.2,
						octaves,
						false,
					)
					const ry = fbm(
						u + bend * qx + ox + 8.3,
						v + bend * qy + oy + 2.8,
						octaves,
						false,
					)
					qx = rx
					qy = ry
				}
				return fbm(
					u + bend * qx + ox + 3.1,
					v + bend * qy + oy + 4.7,
					octaves,
					ridged,
				)
			}
		}
		if (kind === "shapes") {
			type Shape = {
				x: number
				y: number
				r: number
				v: number
				e: number
				a: number
			}
			const shapes: Shape[] = []
			const count = p.floor(p.random(2, 8))
			const aspect = p.width / p.height
			for (let i = 0; i < count; i++) {
				shapes.push({
					x: p.random(-0.1, Math.max(aspect, 1 / aspect) + 0.1),
					y: p.random(-0.1, 1.1),
					r: p.random(0.12, 0.6),
					v: p.random(-1, 1),
					e: p.random(0.4, 1.6),
					a: p.random(Math.PI),
				})
			}
			const softness = p.random(1.2, 4)
			const wobble = p.random(0.02, 0.15)
			return (x, y) => {
				const [u, v] = frame(x, y)
				const wx = x + fbm(u + ox, v + oy, 3, false) * wobble
				const wy = y + fbm(u + oy, v + ox, 3, false) * wobble
				let sum = 0
				for (const s of shapes) {
					const dx = wx - s.x
					const dy = wy - s.y
					const px = dx * Math.cos(s.a) + dy * Math.sin(s.a)
					const py = (-dx * Math.sin(s.a) + dy * Math.cos(s.a)) * s.e
					const d = Math.hypot(px, py) / s.r
					sum += s.v / (1 + d ** (2 * softness))
				}
				return sum + fbm(u * 3 + ox, v * 3 + oy, 2, false) * 0.08
			}
		}
		// Bands of a gradient, along a line or around a center, bent by noise
		const radial = p.random(1) < 0.4
		const cx = p.random(0.2, 1.3)
		const cy = p.random(0.1, 0.9)
		const repeats = p.random(0.6, 4)
		const bend = p.random(0.1, 0.8)
		return (x, y) => {
			const [u, v] = frame(x, y)
			const n = fbm(u + ox, v + oy, octaves, false) * bend
			const g = radial ? Math.hypot(x - cx, y - cy) : x * ca + y * sa
			const t = (g + n) * repeats
			return Math.abs(t - 2 * Math.floor(t / 2) - 1)
		}
	}

	// A mask splitting the canvas in two zones
	const buildMask = (): ((x: number, y: number) => boolean) => {
		const kind = p.random(["circle", "half", "band", "rect", "noise"])
		const aspect = p.width / p.height
		const x0 = p.random(0.2, aspect - 0.2)
		const y0 = p.random(0.2, 0.8)
		const angle = p.random(Math.PI * 2)
		const ca = Math.cos(angle)
		const sa = Math.sin(angle)
		if (kind === "circle") {
			const r = p.random(0.18, 0.42)
			return (x, y) => (x - x0) ** 2 + (y - y0) ** 2 < r * r
		}
		if (kind === "half") {
			return (x, y) => (x - x0) * ca + (y - y0) * sa > 0
		}
		if (kind === "band") {
			const w = p.random(0.08, 0.25)
			return (x, y) => Math.abs((x - x0) * ca + (y - y0) * sa) < w
		}
		if (kind === "rect") {
			const w = p.random(0.15, 0.45)
			const h = p.random(0.12, 0.35)
			return (x, y) => Math.abs(x - x0) < w && Math.abs(y - y0) < h
		}
		const ox = p.random(1000)
		const f = p.random(1, 3)
		const level = p.random(-0.15, 0.15)
		return (x, y) => fbm(x * f + ox, y * f, 3, false) > level
	}

	const pickRamp = (sorted: Rgb[]): Rgb[] => {
		const n = Math.min(sorted.length, p.floor(p.random(3, 6)))
		const chosen = p.shuffle([...sorted]).slice(0, n)
		chosen.sort((a, b) => luminance(a) - luminance(b))
		return chosen
	}

	const pixelSize = (): number => {
		const unit = heightPx / 1920
		const base = p.random([1, 2, 2, 3, 4, 4, 5, 6, 8, 10, 12, 16, 22])
		return Math.max(1, Math.round(base * unit))
	}

	const makeZone = (ramp: Rgb[], avoid: Method | null): Zone => {
		let method = p.random(METHODS) as Method
		while (method === avoid) method = p.random(METHODS) as Method
		return {
			method,
			size: pixelSize(),
			ramp,
			angle: p.random(Math.PI),
			period: p.random(3, 8),
			inside: null,
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		context.canvas.dataset.done = "false"
		const density = p.pixelDensity()
		widthPx = Math.round(p.width * density)
		heightPx = Math.round(p.height * density)
		gridW = Math.ceil(widthPx / GRID) + 2
		gridH = Math.ceil(heightPx / GRID) + 2
		field = new Float32Array(gridW * gridH)
		fieldRow = 0

		let sorted = paletteToRgb(p, colors)
		if (sorted.length < 2)
			sorted = [
				[20, 20, 28],
				[245, 242, 230],
			]
		sorted.sort((a, b) => luminance(a) - luminance(b))

		sample = buildField()
		equalize = p.random(0.4, 1)
		curve = p.random(0.7, 1.4)

		const main = makeZone(pickRamp(sorted), null)
		zones = [main]
		if (p.random(1) < 0.45) {
			const second = makeZone(
				p.random(1) < 0.35 ? pickRamp(sorted) : main.ramp,
				main.method,
			)
			if (second.size === main.size && p.random(1) < 0.6) {
				second.size = Math.max(1, main.size * p.random([2, 3, 4]))
			}
			second.inside = buildMask()
			zones.push(second)
		}
		p.loop()
	}

	// Equalizes the field into 0 to 1: a blend of its min-max range and its cumulative histogram
	const normalizeField = (): void => {
		let min = Infinity
		let max = -Infinity
		for (const v of field) {
			if (v < min) min = v
			if (v > max) max = v
		}
		const bins = 1024
		const histogram = new Float32Array(bins)
		const span = max - min || 1
		for (const v of field) {
			histogram[Math.min(bins - 1, Math.floor(((v - min) / span) * bins))]++
		}
		let acc = 0
		for (let i = 0; i < bins; i++) {
			acc += histogram[i]
			histogram[i] = acc / field.length
		}
		for (let i = 0; i < field.length; i++) {
			const linear = (field[i] - min) / span
			const cdf = histogram[Math.min(bins - 1, Math.floor(linear * bins))]
			const v = linear + (cdf - linear) * equalize
			field[i] = Math.min(1, Math.max(0, v)) ** curve
		}
	}

	// Field value at a physical pixel, interpolated between grid samples
	const fieldAt = (x: number, y: number): number => {
		const gx = Math.min(gridW - 1.001, Math.max(0, x / GRID))
		const gy = Math.min(gridH - 1.001, Math.max(0, y / GRID))
		const ix = gx | 0
		const iy = gy | 0
		const fx = gx - ix
		const fy = gy - iy
		const i = iy * gridW + ix
		const top = field[i] + (field[i + 1] - field[i]) * fx
		const bottom =
			field[i + gridW] + (field[i + gridW + 1] - field[i + gridW]) * fx
		return top + (bottom - top) * fy
	}

	const renderZone = (zone: Zone): void => {
		const size = zone.size
		const cols = Math.ceil(widthPx / size)
		const rows = Math.ceil(heightPx / size)
		const levels = zone.ramp.length - 1
		const minSide = Math.min(widthPx, heightPx)
		const values = new Float32Array(cols * rows)
		for (let y = 0; y < rows; y++) {
			for (let x = 0; x < cols; x++) {
				values[y * cols + x] =
					fieldAt((x + 0.5) * size, (y + 0.5) * size) * levels
			}
		}
		const index = new Uint8Array(cols * rows)
		const method = zone.method
		const kernel = KERNELS[method]
		if (kernel) {
			// Serpentine error diffusion over the ramp's positions
			for (let y = 0; y < rows; y++) {
				const reverse = (y & 1) === 1
				for (let step = 0; step < cols; step++) {
					const x = reverse ? cols - 1 - step : step
					const i = y * cols + x
					const v = values[i]
					const q = Math.min(levels, Math.max(0, Math.round(v)))
					index[i] = q
					const error = v - q
					for (const [dx, dy, w] of kernel) {
						const nx = reverse ? x - dx : x + dx
						const ny = y + dy
						if (nx < 0 || nx >= cols || ny >= rows) continue
						values[ny * cols + nx] += error * w
					}
				}
			}
		} else {
			let threshold: (x: number, y: number) => number
			if (method === "blue") {
				const mask = blueNoise()
				threshold = (x, y) =>
					mask[(y % BLUE_SIZE) * BLUE_SIZE + (x % BLUE_SIZE)]
			} else if (method === "lines" || method === "dots") {
				const ca = Math.cos(zone.angle)
				const sa = Math.sin(zone.angle)
				const period = zone.period
				if (method === "lines") {
					threshold = (x, y) => {
						const t = (x * ca + y * sa) / period
						return Math.abs(2 * (t - Math.floor(t)) - 1)
					}
				} else {
					threshold = (x, y) => {
						const u = ((x * ca + y * sa) / period) * Math.PI * 2
						const v = ((-x * sa + y * ca) / period) * Math.PI * 2
						return 0.5 - 0.25 * (Math.cos(u) + Math.cos(v))
					}
				}
			} else {
				const n = method === "bayer2" ? 2 : method === "bayer4" ? 4 : 8
				const matrix = bayer(n)
				threshold = (x, y) => matrix[(y % n) * n + (x % n)]
			}
			for (let y = 0; y < rows; y++) {
				for (let x = 0; x < cols; x++) {
					const i = y * cols + x
					const v = values[i]
					const base = Math.floor(v)
					const q = v - base > threshold(x, y) ? base + 1 : base
					index[i] = Math.min(levels, Math.max(0, q))
				}
			}
		}

		const image = new ImageData(cols, rows)
		const data = image.data
		for (let y = 0; y < rows; y++) {
			const ny = ((y + 0.5) * size) / minSide
			for (let x = 0; x < cols; x++) {
				const i = y * cols + x
				if (zone.inside && !zone.inside(((x + 0.5) * size) / minSide, ny))
					continue
				const c = zone.ramp[index[i]]
				data[i * 4] = c[0]
				data[i * 4 + 1] = c[1]
				data[i * 4 + 2] = c[2]
				data[i * 4 + 3] = 255
			}
		}
		const buffer = document.createElement("canvas")
		buffer.width = cols
		buffer.height = rows
		const bufferContext = buffer.getContext("2d")
		if (!bufferContext) return
		bufferContext.putImageData(image, 0, 0)
		context.save()
		context.setTransform(1, 0, 0, 1, 0, 0)
		context.imageSmoothingEnabled = false
		context.drawImage(buffer, 0, 0, cols * size, rows * size)
		context.restore()
	}

	p.draw = (): void => {
		if (zones.length === 0) return
		const minSide = Math.min(widthPx, heightPx)
		const start = performance.now()
		while (fieldRow < gridH && performance.now() - start < 80) {
			const y = (fieldRow * GRID) / minSide
			for (let x = 0; x < gridW; x++) {
				field[fieldRow * gridW + x] = sample((x * GRID) / minSide, y)
			}
			fieldRow++
		}
		if (fieldRow < gridH) return
		normalizeField()
		for (const zone of zones) renderZone(zone)
		zones = []
		p.noLoop()
		context.canvas.dataset.done = "true"
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_dither",
	})
}

new p5(sketch)
