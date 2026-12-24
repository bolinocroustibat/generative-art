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
	let palette: Rgb[] = []
	let colors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let job: Generator<void, void, unknown> | null = null

	// Points are blended straight into the pixel buffer (one fillRect per point is far too slow)
	let image: ImageData | null = null
	let strokeRgb: Rgb = [0, 0, 0]
	let strokeAlpha = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(DENSITY)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const hexes = await getColorPalette()
		palette = hexes.map((hex): Rgb => {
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
		// Like the original, the hue rotation is drawn before the seed is set
		const hr = p.random(360)
		colors = palette.map((c) => rotateHue(c, hr))

		p.randomSeed(seed)
		p.noiseSeed(seed)
		image = null
		ctx.globalCompositeOperation = "source-over"
		ctx.fillStyle = "rgb(252,252,252)"
		ctx.fillRect(0, 0, p.width, p.height)
		job = render()
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	// Processing's colorMode(HSB) has a hue range of 255: (hue + hr) % 360 is clamped to 255
	const rotateHue = (c: Rgb, hr: number): Rgb => {
		const r = c[0] / 255
		const g = c[1] / 255
		const b = c[2] / 255
		const max = Math.max(r, g, b)
		const min = Math.min(r, g, b)
		const delta = max - min
		let h = 0
		if (delta > 0) {
			if (max === r) h = ((g - b) / delta + 6) % 6
			else if (max === g) h = (b - r) / delta + 2
			else h = (r - g) / delta + 4
		}
		const s = max === 0 ? 0 : delta / max
		const hue = Math.min(((h / 6) * 255 + hr) % 360, 255) / 255
		const v = max
		const i = Math.floor(hue * 6)
		const f = hue * 6 - i
		const pp = v * (1 - s)
		const q = v * (1 - f * s)
		const t = v * (1 - (1 - f) * s)
		const rgb: [number, number, number][] = [
			[v, t, pp],
			[q, v, pp],
			[pp, v, t],
			[pp, q, v],
			[t, pp, v],
			[v, pp, q],
		]
		const [rr, gg, bb] = rgb[i % 6]
		return [rr * 255, gg * 255, bb * 255]
	}

	const closePixels = (): void => {
		if (image) ctx.putImageData(image, 0, 0)
		image = null
	}

	const css = (c: Rgb, a: number): string =>
		`rgba(${c[0]},${c[1]},${c[2]},${p.constrain(a, 0, 255) / 255})`

	const stroke = (c: Rgb, a: number): void => {
		strokeRgb = c
		strokeAlpha = p.constrain(a, 0, 255) / 255
	}

	// Processing point() with strokeWeight 1, alpha blended
	const dot = (x: number, y: number): void => {
		if (!image) {
			image = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height)
		}
		const data = image.data
		const w = image.width
		const h = image.height
		const px = Math.floor(x * DENSITY - DENSITY * 0.5)
		const py = Math.floor(y * DENSITY - DENSITY * 0.5)
		const [r, g, b] = strokeRgb
		const a = strokeAlpha
		for (let dy = 0; dy < DENSITY; dy++) {
			const yy = py + dy
			if (yy < 0 || yy >= h) continue
			for (let dx = 0; dx < DENSITY; dx++) {
				const xx = px + dx
				if (xx < 0 || xx >= w) continue
				const i = (yy * w + xx) * 4
				data[i] += (r - data[i]) * a
				data[i + 1] += (g - data[i + 1]) * a
				data[i + 2] += (b - data[i + 2]) * a
			}
		}
	}

	const line = (x1: number, y1: number, x2: number, y2: number): void => {
		closePixels()
		ctx.strokeStyle = css(strokeRgb, strokeAlpha * 255)
		ctx.beginPath()
		ctx.moveTo(x1, y1)
		ctx.lineTo(x2, y2)
		ctx.stroke()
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
		// The Processing sketch was 960 x 960 with a 40 px grid
		const size = p.min(p.width, p.height)
		const grid = size / 24
		ctx.lineWidth = 1

		stroke([0, 0, 0], 4)
		for (let y = 0; y < p.height; y += grid) line(0, y, p.width, y)
		for (let x = 0; x < p.width; x += grid) line(x, 0, x, p.height)

		stroke([0, 0, 0], 30)
		for (let y = 0; y < p.height; y += grid) {
			for (let x = 0; x < p.width; x += grid) dot(x + 0.5, y + 0.5)
		}

		const planets: Planet[] = []
		for (let i = 0; i < 1000; i++) {
			let x = p.random(p.width)
			let y = p.random(p.height)
			x -= x % grid
			y -= y % grid
			const s = size * p.random(0.04, 0.7)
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
			if (p.random(1) < 0.6) continue
			const r = pl.r
			let amp = p.random(0.4, 1.2)
			let col = rcol()
			const detC = p.random(2) * p.random(0.6, 1)
			const desC = p.random(1000)
			const detD = p.random(2)
			const desD = p.random(1000)
			let cc = r * r * p.PI * p.random(0.4, 0.5) * 8
			const desSize = p.random(0.45, 0.75)
			for (let k = 0; k < cc; k++) {
				p.random(p.TWO_PI)
				p.random(p.PI)
				const a1 = p.random(p.TWO_PI)
				const a2 = p.random(p.PI)
				let dx = Math.cos(a1) * Math.cos(a2)
				let dy = Math.sin(a1) * Math.cos(a2)
				let dz = Math.sin(a2)
				const mr =
					desSize +
					(p.constrain(
						p.noise(desD + dx * detD, desD + dy * detD, desD + dz * detD),
						0.5,
						1,
					) -
						0.5)
				dx *= mr * amp
				dy *= mr * amp
				dz *= mr * amp
				col = getColor(
					p.noise(desC + dx * detC, desC + dy * detC, desC + dz * detC) *
						colors.length *
						2,
				)
				stroke(col, p.random(140))
				dot(pl.x + dx * r, pl.y + dy * r)
				if (k % 5000 === 4999) yield
			}

			col = rcol()
			stroke(col, 60)
			let a1 = p.random(p.PI)
			p.random(p.TWO_PI)
			const va1 = p.random(-0.05, 0.05) * p.random(1000)
			p.random(-0.05, 0.05)
			p.random(1000)

			if (p.random(1) < 0.2) {
				amp = p.random(1)
				const rot = p.random(p.TWO_PI)
				const cr = Math.cos(rot)
				const sr = Math.sin(rot)
				cc = p.floor(p.random(3, 55))
				const da = p.TWO_PI / cc
				for (let k = 0; k < 4000; k++) {
					a1 += va1
					const a = a1 - (a1 % da) * 0.05
					const lx = Math.cos(a) * r * 1.05
					const ly = Math.sin(a) * r * 1.05 * amp
					dot(pl.x + lx * cr - ly * sr, pl.y + lx * sr + ly * cr)
				}
			}

			closePixels()
			ctx.fillStyle = css(rcol(), p.random(200))
			ctx.strokeStyle = css(strokeRgb, strokeAlpha * 255)
			ctx.beginPath()
			ctx.ellipse(pl.x, pl.y, r * 0.05, r * 0.05, 0, 0, p.TWO_PI)
			ctx.fill()
			ctx.stroke()
			yield
		}

		for (let i = 0; i < planets.length * p.random(0.3, 0.4); i++) {
			const p1 = planets[p.floor(p.random(planets.length))]
			const p2 = planets[p.floor(p.random(planets.length))]
			if (p.random(1) < 0.5) {
				stroke(rcol(), p.random(256))
				line(p1.x, p1.y, p2.x, p2.y)
			} else {
				// Faint quarter disc from p1 towards p2
				const dis = p.dist(p1.x, p1.y, p2.x, p2.y)
				const a = Math.atan2(p2.y - p1.y, p2.x - p1.x)
				ctx.fillStyle = css(rcol(), 4)
				ctx.beginPath()
				ctx.moveTo(p1.x, p1.y)
				ctx.arc(p1.x, p1.y, dis * 0.5, a, a + p.HALF_PI)
				ctx.closePath()
				ctx.fill()
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "plasma005",
	})
}

new p5(sketch)
