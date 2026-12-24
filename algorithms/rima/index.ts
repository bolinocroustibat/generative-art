import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
	triangulatePoints,
} from "../../helpers/index.ts"
import {
	createProgressive,
	getColorAt,
	mix,
	type Rgb,
	rgba,
	SPACE,
	toRgb,
} from "../../helpers/sansa.ts"

type Rect = { x: number; y: number; w: number; h: number }
type Point = { x: number; y: number }

const sketch = (p: p5) => {
	let seed: number
	let palette: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	const start = createProgressive(p, () => ctx)

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		palette = toRgb(p, await getColorPalette())
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): Rgb => palette[p.floor(p.random(palette.length))]
	const getColor = (v: number): Rgb => getColorAt(palette, v)

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.noiseDetail(4, 0.5)
		start(paint)
	}

	function* paint(): Generator<void> {
		ctx.fillStyle = rgba(rcol())
		ctx.fillRect(0, 0, SPACE, SPACE)

		// Quartered rectangles; their centers are triangulated
		const rects: Rect[] = [
			{ x: -SPACE * 0.5, y: -SPACE * 0.5, w: SPACE, h: SPACE },
		]
		const sub = p.floor(p.random(800, 1600) * p.random(0.6))
		for (let i = 0; i < sub; i++) {
			const index = p.floor(p.random(rects.length * 0.5))
			const r = rects[index]
			const mw = r.w * 0.5
			const mh = r.h * 0.5
			rects.push({ x: r.x, y: r.y, w: mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y, w: r.w - mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y + mh, w: r.w - mw, h: r.h - mh })
			rects.push({ x: r.x, y: r.y + mh, w: mw, h: r.h - mh })
			rects.splice(index, 1)
		}
		const points: Point[] = rects.map((r) => ({
			x: SPACE * 0.5 + (r.x + r.w * 0.5) * 0.99,
			y: SPACE * 0.5 + (r.y + r.h * 0.5) * 0.99,
		}))

		// Each triangle shrinks toward its center in black and white bands,
		// or in two palette colors
		for (const [a, b, c] of triangulatePoints(points)) {
			const cx = (a.x + b.x + c.x) / 3
			const cy = (a.y + b.y + c.y) / 3
			const sb = p.random(1) < 0.2
			const perimeter =
				p.dist(a.x, a.y, b.x, b.y) +
				p.dist(b.x, b.y, c.x, c.y) +
				p.dist(c.x, c.y, a.x, a.y)
			let ccc = 2 + p.floor(p.random(perimeter) * p.random(0.3) * p.random(1))
			if (sb) ccc = 2
			let pwr = p.random(1, 3)
			if (p.random(1) < 0.5) pwr = 1 / pwr
			for (let j = 0; j < ccc; j++) {
				const v = p.map(j, 0, ccc, 0, 1) ** pwr
				ctx.fillStyle = sb ? rgba(rcol()) : j % 2 === 0 ? "#000" : "#fff"
				ctx.beginPath()
				ctx.moveTo(p.lerp(a.x, cx, v), p.lerp(a.y, cy, v))
				ctx.lineTo(p.lerp(b.x, cx, v), p.lerp(b.y, cy, v))
				ctx.lineTo(p.lerp(c.x, cx, v), p.lerp(c.y, cy, v))
				ctx.closePath()
				ctx.fill()
			}
		}
		yield

		// Non-overlapping spots, each the start of a noise-driven ribbon
		const spots: { x: number; y: number; s: number }[] = []
		for (let i = 0; i < 30; i++) {
			const x = p.random(SPACE)
			const y = p.random(SPACE)
			const s = SPACE * p.random(0.02, 0.12)
			if (spots.every((o) => p.dist(x, y, o.x, o.y) >= (s + o.s) * 0.5)) {
				spots.push({ x, y, s })
			}
		}

		ctx.lineWidth = 0.2
		const segment = (
			ax: number,
			ay: number,
			bx: number,
			by: number,
			style: string,
		): void => {
			ctx.strokeStyle = style
			ctx.beginPath()
			ctx.moveTo(ax, ay)
			ctx.lineTo(bx, by)
			ctx.stroke()
		}
		for (const spot of spots) {
			const amp = p.random(0.01)
			let x1 = spot.x + p.random(-spot.s, spot.s) * amp
			let y1 = spot.y + p.random(-spot.s, spot.s) * amp
			let x2 = spot.x + p.random(-spot.s, spot.s) * amp
			let y2 = spot.y + p.random(-spot.s, spot.s) * amp
			const det1 = p.random(0.2) * p.random(1) * p.random(1)
			const des1 = p.random(1000)
			const det2 = p.random(0.2) * p.random(1) * p.random(1)
			const des2 = p.random(1000)

			x1 = p.lerp(x1, x2, 0.92)
			x2 = p.lerp(x2, x1, 0.92)
			y1 = p.lerp(y1, y2, 0.92)
			y2 = p.lerp(y2, y1, 0.92)

			const amp1 = p.random(10)
			const amp2 = p.random(10)
			const ic = p.random(palette.length)
			const dc =
				p.random(0.006) * p.random(0.1, 1) * p.random(0.1, 1) * p.random(0.1, 1)
			p.noiseDetail(1, 0.5)
			const vel = 0.071 * p.random(0.5, 2)
			const lar = p.random(1000, 10000)

			for (let i = 0; i < lar; i++) {
				const shade = Math.cos(i * Math.PI * 0.1) * 0.04 + 0.04
				segment(
					x1,
					y1,
					x2,
					y2,
					rgba(mix(getColor(ic + dc * i), [0, 0, 0], shade)),
				)
				const ang1 =
					simplexNoise(des1 + x1 * det1, des1 + y1 * det1) * p.TWO_PI * amp1
				const ang2 =
					simplexNoise(des2 + x2 * det2, des2 + y2 * det2) * p.TWO_PI * amp2
				const ax1 = x1
				const ay1 = y1
				const ax2 = x2
				const ay2 = y2
				x1 += Math.cos(ang1) * vel
				y1 += Math.sin(ang1) * vel
				x2 += Math.cos(ang2) * vel
				y2 += Math.sin(ang2) * vel
				if (i < lar - 2) {
					segment(ax1, ay1, x1, y1, "rgba(255,255,255,0.98)")
					segment(ax2, ay2, x2, y2, "rgba(0,0,0,0.157)")
				}
				if (i % 500 === 0) yield
			}
		}

		// Concentric fans whose radius wobbles with noise
		const cx = SPACE / 2
		const cy = SPACE / 2
		const det = p.random(0.002)
		const des = p.random(1000)
		ctx.lineWidth = 0.5
		for (let i = 0; i < 10; i++) {
			const r = SPACE * p.map(i, 0, 10, 1, 0) * 0.9
			const res = p.floor(Math.max(4, r * Math.PI * 0.5))
			const da = p.TWO_PI / res
			const ic = p.random(palette.length)
			p.random(palette.length)
			for (let j = 0; j < res; j++) {
				const a1 = j * da
				const a2 = j * da + da
				const d1 = p.noise(
					des + Math.cos(a1) * r * det,
					des + Math.sin(a1) * r * det,
				)
				const d2 = p.noise(
					des + Math.cos(a2) * r * det,
					des + Math.sin(a2) * r * det,
				)
				const x1 = cx + Math.cos(a1) * r * d1
				const y1 = cy + Math.sin(a1) * r * d1
				const x2 = cx + Math.cos(a2) * r * d2
				const y2 = cy + Math.sin(a2) * r * d2
				const gradient = ctx.createLinearGradient(x1, y1, x2, y2)
				gradient.addColorStop(0, rgba(getColor(ic + d1 * 4)))
				gradient.addColorStop(1, rgba(getColor(ic + d2 * 4)))
				ctx.fillStyle = gradient
				ctx.strokeStyle = gradient
				ctx.beginPath()
				ctx.moveTo(x1, y1)
				ctx.lineTo(x2, y2)
				ctx.lineTo(cx, cy)
				ctx.closePath()
				ctx.fill()
				ctx.stroke()
			}
			yield
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "rima",
	})
}

new p5(sketch)
