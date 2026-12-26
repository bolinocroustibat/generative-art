import p5 from "p5"
import {
	applyProcessingFilter,
	createProcessingFilter,
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import postSource from "./quadis_ani.frag?raw"

type Rgb = [number, number, number]
type Vec = { x: number; y: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let post: p5.Shader

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		// The original kept pixelDensity(2) commented out for the animation
		p.pixelDensity(1)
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
		post = createProcessingFilter(p, postSource)
		seed = p.floor(p.random(999999))
	}

	// Processing's random(low, high) returns low when high <= low
	const rnd = (low: number, high: number): number =>
		low >= high ? low : p.random(low, high)

	const rcol = (): Rgb => colors[p.floor(p.random(colors.length))]

	const rgba = (c: Rgb, a: number): string =>
		`rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, Math.min(255, a)) / 255})`

	const polygon = (pts: Vec[]): void => {
		ctx.beginPath()
		ctx.moveTo(pts[0].x, pts[0].y)
		for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y)
		ctx.closePath()
	}

	const fillShape = (pts: Vec[], c: Rgb, a = 255): void => {
		polygon(pts)
		ctx.fillStyle = rgba(c, a)
		ctx.fill()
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
	const white: Rgb = [255, 255, 255]

	// Processing splits a quad with per-vertex fills into a fan of triangles
	// from its first vertex: here only that vertex has alpha
	const cornerGlow = (pts: Vec[], c: Rgb, a: number): void => {
		for (let k = 1; k < pts.length - 1; k++) {
			fillAffine([pts[0], pts[k], pts[k + 1]], c, [a, 0, 0])
		}
	}

	const quad = (x: number, y: number, w: number, h: number): Vec[] => [
		{ x, y },
		{ x: x + w, y },
		{ x: x + w, y: y + h },
		{ x, y: y + h },
	]

	// One square tile casting a shadow to the lower right, with a grid of windows
	const tile = (x: number, y: number, ss: number, shadow: number): void => {
		const dd = ss * p.random(1)

		fillAffine(
			[
				{ x: x + ss, y },
				{ x: x + ss, y: y + ss },
				{ x: x + ss + dd, y: y + ss + dd },
				{ x: x + ss + dd, y: y + dd },
			],
			black,
			[shadow, shadow, 0],
		)
		fillAffine(
			[
				{ x, y: y + ss },
				{ x: x + ss, y: y + ss },
				{ x: x + ss + dd, y: y + ss + dd },
				{ x: x + dd, y: y + ss + dd },
			],
			black,
			[shadow, shadow, 0],
		)

		fillShape(quad(x, y, ss, ss), rcol())

		rcol()
		cornerGlow(
			[
				{ x: x + ss, y: y + ss },
				{ x, y: y + ss },
				{ x, y },
				{ x: x + ss, y },
			],
			black,
			10,
		)

		rcol()
		cornerGlow(quad(x, y, ss, ss), white, 10)

		if (ss > 10 && p.random(1) < 0.95) {
			const bb = ss * rnd(0.1, 0.1) * p.random(0.5, 1)
			const sb = 3

			const col = rcol()
			fillShape(
				[
					{ x: x + bb, y: y + bb },
					{ x: x + ss - bb, y: y + bb },
					{ x: x + ss - bb + sb, y: y + bb + sb },
					{ x: x + ss - bb + sb, y: y + ss - bb + sb },
					{ x: x + bb + sb, y: y + ss - bb + sb },
					{ x: x + bb, y: y + ss - bb },
				],
				black,
				12,
			)

			const cw = p.floor(p.random(2, 16))
			const ch = p.floor(p.random(2, 16))
			const dw = (ss - bb * 2) / cw + sb / (cw - 1)
			const dh = (ss - bb * 2) / ch + sb / (ch - 1)

			for (let j = 0; j < ch; j++) {
				for (let i = 0; i < cw; i++) {
					const cell = quad(x + bb + dw * i, y + bb + dh * j, dw - sb, dh - sb)
					fillShape(cell, col)
					cornerGlow(cell, white, 4)
				}
			}
		}
	}

	// One 960 x 960 tile of the city, from its own seed
	const generateTile = (tileSeed: number): void => {
		p.randomSeed(tileSeed)
		const width = 960
		for (let c = 0; c < 20; c++) {
			const ss = width / 2 ** p.floor(p.random(2, p.random(2, 9)))
			let x = p.random(width)
			let y = p.random(width)
			x -= x % ss
			y -= y % ss
			tile(x, y, ss, 50)
		}
	}

	p.draw = (): void => {
		if (colors.length === 0) return
		const time = p.millis() * 0.001

		// The Processing sketch was 960 px wide: draw in that unit
		const unit = p.width / 960
		const width = 960
		const height = p.height / unit

		p.randomSeed(seed)
		ctx.save()
		ctx.scale(unit, unit)
		ctx.fillStyle = rgba(rcol(), 255)
		ctx.fillRect(0, 0, width, height)

		// Tiles stacked vertically, scrolling down
		const dy = p.frameCount * 4
		const sy = Math.floor(dy / width)
		ctx.translate(0, (dy % width) - width * 2)
		generateTile(seed + sy + 1)
		ctx.translate(0, width)
		generateTile(seed + sy)
		ctx.translate(0, width)
		generateTile(seed + sy - 1)
		ctx.restore()

		applyProcessingFilter(p, post, { time })
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
		},
		algorithmName: "quadis/quadis_ani",
	})
}

new p5(sketch)
