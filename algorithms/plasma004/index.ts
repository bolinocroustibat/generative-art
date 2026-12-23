import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 60
const DENSITY = 2
const BACKGROUND = "#000F29"

type Rgb = [number, number, number]
type Planet = { x: number; y: number; r: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let job: Generator<void, void, unknown> | null = null

	// Everything is drawn with ADD, so the order does not matter: points accumulate
	// in their own pixel layer (one fillRect per point is far too slow), shapes go
	// straight to the canvas, and the layer is added on top at the end.
	let layer: ImageData | null = null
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
				addLayer()
				p.noLoop()
				ctx.canvas.dataset.done = "true"
				return
			}
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		ctx.globalCompositeOperation = "source-over"
		ctx.fillStyle = BACKGROUND
		ctx.fillRect(0, 0, p.width, p.height)
		layer = new ImageData(ctx.canvas.width, ctx.canvas.height)
		job = render()
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	const addLayer = (): void => {
		if (!layer) return
		const canvas = document.createElement("canvas")
		canvas.width = layer.width
		canvas.height = layer.height
		const layerCtx = canvas.getContext("2d")
		if (!layerCtx) return
		// Opaque black adds nothing
		const data = layer.data
		for (let i = 3; i < data.length; i += 4) data[i] = 255
		layerCtx.putImageData(layer, 0, 0)
		ctx.save()
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.globalCompositeOperation = "lighter"
		ctx.drawImage(canvas, 0, 0)
		ctx.restore()
	}

	const css = (c: Rgb, a: number): string =>
		`rgba(${c[0]},${c[1]},${c[2]},${p.constrain(a, 0, 255) / 255})`

	const stroke = (c: Rgb, a: number): void => {
		strokeRgb = c
		strokeAlpha = p.constrain(a, 0, 255) / 255
	}

	// Processing point() with strokeWeight 1, blended with ADD
	const dot = (x: number, y: number): void => {
		if (!layer) return
		const data = layer.data
		const w = layer.width
		const h = layer.height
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

	const line = (x1: number, y1: number, x2: number, y2: number): void => {
		ctx.strokeStyle = css(strokeRgb, strokeAlpha * 255)
		ctx.beginPath()
		ctx.moveTo(x1, y1)
		ctx.lineTo(x2, y2)
		ctx.stroke()
	}

	const ellipse = (x: number, y: number, s: number, fill: boolean): void => {
		ctx.strokeStyle = css(strokeRgb, strokeAlpha * 255)
		ctx.beginPath()
		ctx.ellipse(x, y, s * 0.5, s * 0.5, 0, 0, p.TWO_PI)
		if (fill) ctx.fill()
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
		// The Processing sketch was 960 x 960
		const size = p.min(p.width, p.height)
		ctx.globalCompositeOperation = "lighter"
		ctx.lineWidth = 1

		// Background dust, same density as on the original canvas
		const dust = p.round((10000 * p.width * p.height) / (size * size))
		for (let i = 0; i < dust; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			stroke(rcol(), p.random(100) * p.random(1))
			dot(x, y)
		}

		const planets: Planet[] = []
		for (let i = 0; i < 10000; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = size * p.random(0.04, 0.5)
			let add = true
			for (const q of planets) {
				if (p.dist(x, y, q.x, q.y) < (s + q.r) * 0.5) {
					add = false
					break
				}
			}
			if (add) planets.push({ x, y, r: s })
		}
		yield

		for (const pl of planets) {
			if (p.random(1) < 0.1) continue
			const r = pl.r
			let amp = p.random(0.4, 1.2)
			let col = rcol()
			const detC = p.random(2)
			const desC = p.random(1000)
			const detD = p.random(2)
			const desD = p.random(1000)
			let cc = r * r * p.PI * p.random(0.0055) * 8
			const desSize = p.random(0.45, 0.75)
			for (let k = 0; k < cc; k++) {
				p.random(p.TWO_PI)
				p.random(p.PI)
				for (let j = 0; j < 20; j++) {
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
				}
				if (k % 100 === 99) yield
			}

			// Antennas: short radial lines ending in a small circle
			cc = p.floor(p.random(-20, p.random(100)))
			for (let l = 0; l < cc; l++) {
				const a1 = p.random(p.TWO_PI)
				const a2 = p.random(p.PI)
				const dx = Math.cos(a1) * Math.cos(a2)
				const dy = Math.sin(a1) * Math.cos(a2)
				const r2 = r * p.random(1.05, 1.2)
				line(pl.x + dx * r, pl.y + dy * r, pl.x + dx * r2, pl.y + dy * r2)
				ellipse(pl.x + dx * r2, pl.y + dy * r2, 3, false)
			}

			col = rcol()
			stroke(col, 60)
			let a1 = p.random(p.PI)
			let a2 = p.random(p.TWO_PI)
			let va1 = p.random(-0.05, 0.05) * p.random(1000)
			let va2 = p.random(-0.05, 0.05) * p.random(1000)
			cc = p.floor(p.random(20000))
			for (let k = 0; k < cc; k++) {
				a1 += va1
				a2 += va2
				// The z coordinate of Processing's point(x, y, z) is ignored in P2D
				dot(
					pl.x + Math.cos(a1) * Math.cos(a2) * r,
					pl.y + Math.sin(a1) * Math.cos(a2) * r,
				)
			}

			if (p.random(1) < 0.2) {
				va2 = 0
				va1 = p.random(100)
				for (let k = 0; k < 1000; k++) {
					a1 += va1
					a2 += va2
					dot(
						pl.x + Math.cos(a1) * Math.cos(a2) * r,
						pl.y + Math.sin(a1) * Math.cos(a2) * r,
					)
				}
			}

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

			ctx.fillStyle = css(rcol(), p.random(200))
			ellipse(pl.x, pl.y, r * 0.1, true)
			yield
		}

		for (let i = 0; i < planets.length * p.random(0.3, 0.4); i++) {
			const p1 = planets[p.floor(p.random(planets.length))]
			const p2 = planets[p.floor(p.random(planets.length))]
			stroke(rcol(), p.random(256))
			line(p1.x, p1.y, p2.x, p2.y)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "plasma004",
	})
}

new p5(sketch)
