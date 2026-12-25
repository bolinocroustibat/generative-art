import p5 from "p5"
import { HeightField } from "../../helpers/heightField.ts"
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
	let field: HeightField | null = null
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
		const ox = p.random(1000)
		const oy = p.random(1000)
		const det = p.random(0.0012, 0.0025) / u
		const warp = p.random(80, 260) * u
		field = new HeightField(p.width, p.height, 2 * u, (x, y) => {
			const wx = x + simplexNoise(ox + x * det * 0.7, oy + y * det * 0.7) * warp
			const wy = y + simplexNoise(oy + x * det * 0.7, ox + y * det * 0.7) * warp
			let h = 0
			let amp = 1
			let f = det
			for (let o = 0; o < 4; o++) {
				h += simplexNoise(ox + wx * f, oy + wy * f, o * 10) * amp
				amp *= 0.5
				f *= 2.1
			}
			return h * 0.5 + 0.5
		})
		bands = p.floor(p.random(7, 16))
		shift = p.random(10)

		total = Math.round(320000 * (p.width / p.height))
		done = 0
		context.canvas.dataset.done = "false"
		p.loop()
	}

	p.draw = (): void => {
		if (!buffer || !field) return
		const sample = field.sample.bind(field)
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
