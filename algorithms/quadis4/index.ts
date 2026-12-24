import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Vec = { x: number; y: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const palette = await getColorPalette()
		colors = palette.map((hex): Rgb => {
			const c = p.color(hex)
			return [
				Math.round(p.red(c)),
				Math.round(p.green(c)),
				Math.round(p.blue(c)),
			]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): Rgb => colors[p.floor(p.random(colors.length))]

	const rgba = (c: Rgb, a: number): string =>
		`rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, Math.min(255, a)) / 255})`

	const polygon = (pts: Vec[]): void => {
		ctx.beginPath()
		ctx.moveTo(pts[0].x, pts[0].y)
		for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y)
		ctx.closePath()
	}

	// Fills a polygon whose vertex alphas vary linearly (a triangle or a parallelogram),
	// like Processing interpolates per-vertex fills: one linear gradient is exact
	const fillAffine = (pts: Vec[], c: Rgb, alphas: number[]): void => {
		const a = pts[0]
		const fa = Math.max(0, Math.min(255, alphas[0]))
		const fb = Math.max(0, Math.min(255, alphas[1]))
		const fc = Math.max(0, Math.min(255, alphas[2]))
		const e1x = pts[1].x - a.x
		const e1y = pts[1].y - a.y
		const e2x = pts[2].x - a.x
		const e2y = pts[2].y - a.y
		const det = e1x * e2y - e1y * e2x
		polygon(pts)
		if (Math.abs(det) < 1e-9) {
			ctx.fillStyle = rgba(c, (fa + fb + fc) / 3)
			ctx.fill()
			return
		}
		const gx = ((fb - fa) * e2y - e1y * (fc - fa)) / det
		const gy = (e1x * (fc - fa) - (fb - fa) * e2x) / det
		const g2 = gx * gx + gy * gy
		let fmin = Number.POSITIVE_INFINITY
		let fmax = Number.NEGATIVE_INFINITY
		for (const q of pts) {
			const f = fa + gx * (q.x - a.x) + gy * (q.y - a.y)
			fmin = Math.min(fmin, f)
			fmax = Math.max(fmax, f)
		}
		if (g2 < 1e-12 || fmax - fmin < 1e-6) {
			ctx.fillStyle = rgba(c, fa)
			ctx.fill()
			return
		}
		const gradient = ctx.createLinearGradient(
			a.x + ((fmin - fa) * gx) / g2,
			a.y + ((fmin - fa) * gy) / g2,
			a.x + ((fmax - fa) * gx) / g2,
			a.y + ((fmax - fa) * gy) / g2,
		)
		gradient.addColorStop(0, rgba(c, fmin))
		gradient.addColorStop(1, rgba(c, fmax))
		ctx.fillStyle = gradient
		ctx.fill()
	}

	const black: Rgb = [0, 0, 0]

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		// The Processing sketch was 960 x 960: draw in that unit
		const unit = p.min(p.width, p.height) / 960
		const width = p.width / unit
		const height = p.height / unit

		ctx.save()
		ctx.scale(unit, unit)
		ctx.fillStyle = rgba(rcol(), 255)
		ctx.fillRect(0, 0, width, height)

		for (let i = 0; i < 10000; i++) {
			const ss = 960 / 2 ** p.floor(p.random(4, 11))
			let x = p.random(width + ss)
			let y = p.random(height + ss)
			x -= x % ss
			y -= y % ss

			const dd = ss * p.random(1)

			// Shadows to the lower right, fading out
			fillAffine(
				[
					{ x: x + ss, y },
					{ x: x + ss, y: y + ss },
					{ x: x + ss + dd, y: y + ss + dd },
					{ x: x + ss + dd, y: y + dd },
				],
				black,
				[100, 100, 0],
			)
			fillAffine(
				[
					{ x, y: y + ss },
					{ x: x + ss, y: y + ss },
					{ x: x + ss + dd, y: y + ss + dd },
					{ x: x + dd, y: y + ss + dd },
				],
				black,
				[100, 100, 0],
			)

			ctx.fillStyle = rgba(rcol(), 255)
			ctx.fillRect(x, y, ss, ss)
		}

		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "quadis4",
	})
}

new p5(sketch)
