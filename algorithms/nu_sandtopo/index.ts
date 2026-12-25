import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import { gradientColor, paletteToRgb } from "../../helpers/paletteGradient.ts"
import { SplatBuffer } from "../../helpers/sandsea.ts"

// A topographic map made of sand. A warped noise height field is sampled on a grid; grains
// walk along its isolines (perpendicular to the slope) dropping faint points, so the sand
// gathers into terraces. Each height band takes a palette color, and grains close to a band
// edge are darker, drawing the contour lines. Drawn over many frames.

const DENSITY = 2
const PER_FRAME = 5000
const STEPS = 48

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let buffer: SplatBuffer | null = null
	let context: CanvasRenderingContext2D
	let total = 0
	let done = 0
	// Height field on a grid of `cell` canvas pixels
	let field = new Float32Array(0)
	let gw = 0
	let gh = 0
	let cell = 2
	let bands = 10
	let rgb: [number, number, number][] = []
	let ink: [number, number, number] = [0, 0, 0]
	let shift = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(DENSITY)
		context = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const luminance = (c: [number, number, number]): number =>
		c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const u = p.height / 960
		rgb = paletteToRgb(p, colors).sort((a, b) => luminance(b) - luminance(a))
		const paper = rgb[0]
		ink = rgb[rgb.length - 1]
		rgb = p.shuffle(rgb.slice(1))
		if (rgb.length === 0) rgb = [ink]
		buffer = new SplatBuffer(p.width * DENSITY, p.height * DENSITY, 0)
		// Paper background: a full-size, fully opaque point
		buffer.point(
			(p.width * DENSITY) / 2,
			(p.height * DENSITY) / 2,
			Math.max(p.width, p.height) * DENSITY,
			paper[0],
			paper[1],
			paper[2],
			1,
			false,
		)

		// Warped fractal noise, evaluated once per grid cell
		cell = 2 * u
		gw = Math.ceil(p.width / cell) + 2
		gh = Math.ceil(p.height / cell) + 2
		field = new Float32Array(gw * gh)
		const ox = p.random(1000)
		const oy = p.random(1000)
		const det = p.random(0.0012, 0.0025) / u
		const warp = p.random(80, 260) * u
		for (let j = 0; j < gh; j++) {
			for (let i = 0; i < gw; i++) {
				const x = i * cell
				const y = j * cell
				const wx =
					x + simplexNoise(ox + x * det * 0.7, oy + y * det * 0.7) * warp
				const wy =
					y + simplexNoise(oy + x * det * 0.7, ox + y * det * 0.7) * warp
				let h = 0
				let amp = 1
				let f = det
				for (let o = 0; o < 4; o++) {
					h += simplexNoise(ox + wx * f, oy + wy * f, o * 10) * amp
					amp *= 0.5
					f *= 2.1
				}
				field[j * gw + i] = h * 0.5 + 0.5
			}
		}
		bands = p.floor(p.random(7, 16))
		shift = p.random(10)

		total = Math.round(320000 * (p.width / p.height))
		done = 0
		context.canvas.dataset.done = "false"
		p.loop()
	}

	// Bilinear height and its gradient at a canvas position
	const sample = (x: number, y: number): [number, number, number] => {
		const fx = Math.min(gw - 2, Math.max(0, x / cell))
		const fy = Math.min(gh - 2, Math.max(0, y / cell))
		const i = Math.floor(fx)
		const j = Math.floor(fy)
		const tx = fx - i
		const ty = fy - j
		const a = field[j * gw + i]
		const b = field[j * gw + i + 1]
		const c = field[(j + 1) * gw + i]
		const d = field[(j + 1) * gw + i + 1]
		const h = (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty
		const dx = (b - a) * (1 - ty) + (d - c) * ty
		const dy = (c - a) * (1 - tx) + (d - b) * tx
		return [h, dx, dy]
	}

	p.draw = (): void => {
		if (!buffer) return
		const toDevice = DENSITY
		const end = Math.min(total, done + PER_FRAME)
		for (; done < end; done++) {
			let x = p.random(p.width)
			let y = p.random(p.height)
			const dir = p.random(1) < 0.5 ? 1 : -1
			const [h0] = sample(x, y)
			const level = h0 * bands
			const band = Math.floor(level)
			const edge = Math.min(level - band, 1 - (level - band))
			let col = gradientColor(rgb, band * 0.5 + shift, 2)
			let alpha = 0.05
			// Near a band edge: contour ink
			if (edge < 0.06) {
				col = ink
				alpha = 0.09
			}
			const size = p.random(0.6, 1.4) * toDevice
			for (let k = 0; k < STEPS; k++) {
				const [, dx, dy] = sample(x, y)
				const m = Math.hypot(dx, dy) || 1
				// Along the isoline, with a little jitter
				x += (-dy / m) * dir * 1.2 + p.random(-0.3, 0.3)
				y += (dx / m) * dir * 1.2 + p.random(-0.3, 0.3)
				if (x < 0 || y < 0 || x > p.width || y > p.height) break
				buffer.point(
					x * toDevice,
					y * toDevice,
					size,
					col[0],
					col[1],
					col[2],
					alpha,
					false,
				)
			}
		}
		buffer.flush(context)
		if (done >= total) {
			p.noLoop()
			context.canvas.dataset.done = "true"
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_sandtopo",
	})
}

new p5(sketch)
