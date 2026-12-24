import p5 from "p5"
import {
	curvePoint,
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to the canvas
const BASE = 960
// Samples per curve segment
const CURVE_STEPS = 12

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const getColor = (value: number): p5.Color => {
		const n = colors.length
		const v = Math.abs(value) % n
		const c1 = p.color(colors[Math.floor(v) % n])
		const c2 = p.color(colors[Math.floor(v + 1) % n])
		return p.lerpColor(c1, c2, (v % 1) ** 0.8)
	}

	const withAlpha = (c: p5.Color, a: number): p5.Color =>
		p.color(p.red(c), p.green(c), p.blue(c), a)

	// Filled Catmull-Rom blob through five points; only the three middle points are reached
	const blob = (xs: number[], ys: number[], cols: p5.Color[]): void => {
		p.beginShape()
		for (let s = 1; s < 3; s++) {
			for (let t = 0; t < CURVE_STEPS; t++) {
				const u = t / CURVE_STEPS
				p.fill(p.lerpColor(cols[s], cols[s + 1], u))
				p.vertex(
					curvePoint(xs[s - 1], xs[s], xs[s + 1], xs[s + 2], u),
					curvePoint(ys[s - 1], ys[s], ys[s + 1], ys[s + 2], u),
				)
			}
		}
		p.fill(cols[3])
		p.vertex(xs[3], ys[3])
		p.endShape(p.CLOSE)
	}

	const snap = (v: number, grid: number): number => v - (v % grid)

	const pickGrid = (a: number, b: number, c: number): number =>
		p.random(1) < 0.5 ? (p.random(1) < 0.5 ? a : b) : c

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.blendMode(p.BLEND)
		p.noTint()
		p.background(rcol())

		const unit = Math.min(p.width, p.height) / BASE
		p.push()
		p.scale(unit)
		p.translate(-BASE / 2, -BASE / 2)
		const W = BASE
		const H = BASE

		p.noStroke()
		p.fill(255)
		p.beginShape(p.TRIANGLES)
		const sub = p.floor(p.random(60, 100) * 2)
		const ar = p.random(0.25, 0.5)
		const rad = (Math.hypot(p.width, p.height) * 0.5) / unit
		const cx = W * 0.5
		const cy = H * 0.5
		const da = p.TWO_PI / sub
		for (let i = 0; i < sub; i++) {
			const a1 = i * da
			const a2 = a1 + da * ar
			p.vertex(cx, cy)
			p.vertex(cx + p.cos(a1) * rad, cy + p.sin(a1) * rad)
			p.vertex(cx + p.cos(a2) * rad, cy + p.sin(a2) * rad)
		}
		p.endShape()

		const dc = 0.02

		for (let k = 0; k < 30; k++) {
			const x = snap(W * p.random(-0.1, 0.1), 64)
			const y = snap(H * ((30 - k) * p.random(0.01, 0.015) - 0.6) * 0.8, 64)
			const amp = k * 0.0125
			p.random(colors.length)
			const cc = p.floor(p.random(7, 16))
			for (let j = 0; j < cc; j++) {
				p.lerpColor(rcol(), p.color(255), 0.5)
				const col = p.random(1) < 0.95 ? p.color(0) : p.color(255)
				const xs: number[] = []
				const ys: number[] = []
				const cols: p5.Color[] = []
				for (let i = 0; i < 5; i++) {
					const xx = x + p.random(0.2 + amp, 0.8 - amp) * W
					const yy = y + p.random(0.2 + amp, 0.8 - amp) * H
					const grid = pickGrid(20, 60, 30)
					xs.push(snap(xx, grid))
					ys.push(snap(yy, grid))
					cols.push(col)
				}
				blob(xs, ys, cols)
			}
		}

		for (let k = 0; k < 40; k++) {
			const x = snap(W * p.random(-0.15, 0.15), 64)
			const y = snap(H * ((40 - k) * p.random(0.01, 0.015) * 2 - 0.8) * 0.8, 64)
			const amp = k * 0.015
			const ic = p.random(colors.length)
			const cc = p.floor(p.random(2, p.random(10, 30)))
			for (let j = 0; j < cc; j++) {
				rcol()
				const xs: number[] = []
				const ys: number[] = []
				const cols: p5.Color[] = []
				for (let i = 0; i < 5; i++) {
					const xx = x + p.random(0.1 + amp, 0.9 - amp) * W
					const yy = y + p.random(0.1 + amp, 0.9 - amp) * H
					const grid = pickGrid(20, 60, 30)
					xs.push(snap(xx, grid))
					ys.push(snap(yy, grid))
					cols.push(getColor(ic + dc * i + p.random(2) * p.random(1)))
				}
				blob(xs, ys, cols)
			}
		}

		for (let k = 0; k < 20; k++) {
			let x = W * p.random(-0.1, 1.1)
			let y = H * p.random(-0.1, 1.1)
			x = snap(p.lerp(x, W * 0.5, p.random(0.7)), 16)
			y = snap(p.lerp(y, H * 0.5, p.random(0.7)), 16)

			p.fill(withAlpha(rcol(), 20))
			p.circle(x, y, 128)
			p.fill(withAlpha(rcol(), 50))
			p.circle(x, y, 96)

			const amp = k * 0.0015
			const ic = p.random(colors.length)
			const cc = p.floor(p.random(2, p.random(10, 20)))
			for (let j = 0; j < cc; j++) {
				rcol()
				const xs: number[] = []
				const ys: number[] = []
				const cols: p5.Color[] = []
				for (let i = 0; i < 5; i++) {
					const xx = x + p.random(-0.1 + amp, 0.1 - amp) * W * 0.4
					const yy = y + p.random(-0.1 + amp, 0.1 - amp) * H * 0.4
					const grid = pickGrid(16, 4, 8)
					xs.push(snap(xx, grid))
					ys.push(snap(yy, grid))
					cols.push(getColor(ic + dc * i + p.random(2) * p.random(1)))
				}
				blob(xs, ys, cols)
			}
		}
		p.pop()

		grade()
	}

	// Color grading with per-pixel grain, added back over the image at half strength
	const grade = (): void => {
		const render = p.get()
		render.loadPixels()
		const px = render.pixels
		const rnd = Math.random
		for (let i = 0; i < px.length; i += 4) {
			let r = (px[i] / 255) ** 1.1 * 255
			r = Math.min(255, (r + r * 0.4) * 0.86)
			const g = (px[i + 1] / 255) ** 0.68 * 255
			let b = (px[i + 2] / 255) ** 0.6 * 255
			b = Math.min(255, (b + b * 0.6) * 0.85)
			const bri = Math.max(r, g, b) / 256
			const grey = rnd() * 255 * rnd() * rnd()
			const t = (1 - bri * 0.6) * 0.35 + rnd() * 0.15
			px[i] = r + (grey - r) * t
			px[i + 1] = g + (grey - g) * t
			px[i + 2] = b + (grey - b) * t
			px[i + 3] = 255
		}
		render.updatePixels()
		p.blendMode(p.ADD)
		p.tint(255, 130)
		p.image(render, -p.width / 2, -p.height / 2, p.width, p.height)
		p.noTint()
		p.blendMode(p.BLEND)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "chicos",
	})
}

new p5(sketch)
