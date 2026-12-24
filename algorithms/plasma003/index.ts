import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 60
const DENSITY = 2

type Rgb = [number, number, number]
type Planet = { x: number; y: number; r: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let job: Generator<void, void, unknown> | null = null

	// Points are blended straight into the pixel buffer (one fillRect per point is far too slow)
	let image: ImageData | null = null
	let strokeRgb: Rgb = [255, 255, 255]
	let strokeAlpha = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(DENSITY)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const palette = await getColorPalette()
		colors = palette.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	p.draw = (): void => {
		if (!job) return
		const start = performance.now()
		while (performance.now() - start < FRAME_BUDGET) {
			if (job.next().done) {
				job = null
				closePixels()
				p.noLoop()
				ctx.canvas.dataset.done = "true"
				return
			}
		}
		closePixels()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		image = null
		ctx.globalCompositeOperation = "source-over"
		ctx.fillStyle = "#000"
		ctx.fillRect(0, 0, p.width, p.height)
		job = render()
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	const closePixels = (): void => {
		if (image) ctx.putImageData(image, 0, 0)
		image = null
	}

	const stroke = (c: Rgb, a: number): void => {
		strokeRgb = c
		strokeAlpha = p.constrain(a, 0, 255) / 255
	}

	// Processing point() with strokeWeight 1, blended with ADD
	const dot = (x: number, y: number): void => {
		if (!image) {
			image = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height)
		}
		const data = image.data
		const w = image.width
		const h = image.height
		const px = Math.floor(x * DENSITY - DENSITY * 0.5)
		const py = Math.floor(y * DENSITY - DENSITY * 0.5)
		const r = strokeRgb[0] * strokeAlpha
		const g = strokeRgb[1] * strokeAlpha
		const b = strokeRgb[2] * strokeAlpha
		for (let dy = 0; dy < DENSITY; dy++) {
			const yy = py + dy
			if (yy < 0 || yy >= h) continue
			for (let dx = 0; dx < DENSITY; dx++) {
				const xx = px + dx
				if (xx < 0 || xx >= w) continue
				const i = (yy * w + xx) * 4
				data[i] += r
				data[i + 1] += g
				data[i + 2] += b
			}
		}
	}

	const rcol = (): Rgb => colors[p.floor(p.random(colors.length))]

	const getColor = (value: number): Rgb => {
		const v = Math.abs(value) % colors.length
		const c1 = colors[Math.floor(v) % colors.length]
		const c2 = colors[Math.floor(v + 1) % colors.length]
		const t = v % 1
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	function* render(): Generator<void, void, unknown> {
		// The Processing sketch was 960 px wide
		const size = p.min(p.width, p.height)

		const planets: Planet[] = []
		for (let i = 0; i < 100; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = size * p.random(0.1, 0.25)
			let add = true
			for (const q of planets) {
				if (p.dist(x, y, q.x, q.y) < (s + q.r) * 0.5) {
					add = false
					break
				}
			}
			if (add) planets.push({ x, y, r: s })
		}

		for (const pl of planets) {
			let col = rcol()
			let alp = p.random(100)
			const valp = p.random(0.2)
			const det = p.random(0.01)
			const des = p.random(1000)
			for (let k = 0; k < 500; k++) {
				let a1 = p.random(p.TWO_PI)
				let a2 = p.random(p.TWO_PI)
				const va1 = p.random(-0.05, 0.05)
				const va2 = p.random(-0.05, 0.05)
				for (let j = 0; j < 100; j++) {
					alp += valp
					a1 += va1
					a2 += va2
					const dx = Math.cos(a1) * Math.cos(a2) * pl.r
					const dy = Math.sin(a1) * Math.cos(a2)
					const dz = Math.sin(a2)
					col = getColor(
						p.noise(des + dx * det, des + dy * det, des + dz * det * 0.01) *
							colors.length *
							2,
					)
					stroke(col, (Math.cos(alp) * 0.5 + 0.5) * 110)
					// The z coordinate of Processing's point(x, y, z) is ignored in P2D
					dot(pl.x + dz * pl.r, pl.y + dy * pl.r)
				}
			}
			yield

			stroke(col, 180)
			for (let k = 0; k < 1000; k++) {
				const a = p.random(p.TWO_PI)
				dot(pl.x + Math.cos(a) * pl.r, pl.y + Math.sin(a) * pl.r)
			}

			col = rcol()
			stroke(col, 60)
			let a1 = p.random(p.TWO_PI)
			let a2 = p.random(p.TWO_PI)
			let va1 = p.random(-0.05, 0.05)
			let va2 = p.random(-0.05, 0.05)
			for (let k = 0; k < 10000; k++) {
				a1 += va1
				a2 += va2
				dot(
					pl.x + Math.cos(a1) * Math.cos(a2) * pl.r,
					pl.y + Math.sin(a1) * Math.cos(a2) * pl.r,
				)
			}

			va2 = 0
			va1 = p.random(100)
			for (let k = 0; k < 1000; k++) {
				a1 += va1
				a2 += va2
				dot(
					pl.x + Math.cos(a1) * Math.cos(a2) * pl.r,
					pl.y + Math.sin(a1) * Math.cos(a2) * pl.r,
				)
			}

			// Ring of points around the planet, flattened by amp and rotated
			const amp = p.random(1)
			const rot = p.random(p.TWO_PI)
			const cr = Math.cos(rot)
			const sr = Math.sin(rot)
			const cc = p.floor(p.random(3, 55))
			const da = p.TWO_PI / cc
			for (let k = 0; k < 4000; k++) {
				a1 += va1
				const a = a1 - (a1 % da) * 0.05
				const lx = Math.cos(a) * pl.r * 1.05
				const ly = Math.sin(a) * pl.r * 1.05 * amp
				dot(pl.x + lx * cr - ly * sr, pl.y + lx * sr + ly * cr)
			}
			yield
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "plasma003",
	})
}

new p5(sketch)
