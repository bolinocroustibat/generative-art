import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 x 960; everything is drawn in those units and scaled to the canvas
const REF = 960
// Draw the white bevel on the bottom and right edge of each block
const BEVEL = true

type Rgb = [number, number, number]
type Point = [number, number]
type Rect = { x: number; y: number; w: number; h: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D
	const rgbCache = new Map<string, Rgb>()

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(0)

		const unit = p.min(p.width, p.height) / REF
		const W = p.width / unit
		const H = p.height / unit

		p.push()
		p.scale(unit)
		// Processing defaults
		p.stroke(0)
		p.strokeWeight(1)

		const rects: Rect[] = [{ x: 0, y: 0, w: W, h: H }]
		const sub = p.floor(p.random(20) * p.random(0.1, 1))
		const max = 20
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(rects.length * p.random(1)))
			const r = rects[ind]
			const mw = p.floor(r.w * p.random(0.3, 0.7))
			const mh = p.floor(r.h * p.random(0.3, 0.7))
			if (mw < max || mh < max || r.w - mw < max || r.h - mh < max) continue
			rects.push({ x: r.x, y: r.y, w: mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y, w: r.w - mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y + mh, w: r.w - mw, h: r.h - mh })
			rects.push({ x: r.x, y: r.y + mh, w: mw, h: r.h - mh })
			rects.splice(ind, 1)
		}

		const p1 = p.random(1) * p.random(1) * 0.2
		const p2 = p.random(1) * p.random(1) * 0.2
		const p3 = p.random(1) * p.random(1) * 0.2
		const p4 = p.random(1) * p.random(1) * 0.2
		for (const r of rects) {
			p.fill(rcol())
			p.ellipse(r.x + r.w * 0.5, r.y + r.h * 0.5, r.w, r.h)
			const rects2: Rect[] = [{ x: r.x, y: r.y, w: r.w, h: r.h }]
			const max2 = 4
			const sub2 = p.floor(p.random(400) * p.random(1))
			for (let i = 0; i < sub2; i++) {
				const ind = p.floor(p.random(rects2.length) * p.random(1))
				const r2 = rects2[ind]
				const mw = p.floor(r2.w * p.random(0.3, 0.7))
				const mh = p.floor(r2.h * p.random(0.3, 0.7))
				if (mw < max2 || mh < max2 || r2.w - mw < max2 || r2.h - mh < max2) {
					continue
				}
				if (p.random(1) > p1) rects2.push({ x: r2.x, y: r2.y, w: mw, h: mh })
				if (p.random(1) > p2) {
					rects2.push({ x: r2.x + mw, y: r2.y, w: r2.w - mw, h: mh })
				}
				if (p.random(1) > p3) {
					rects2.push({
						x: r2.x + mw,
						y: r2.y + mh,
						w: r2.w - mw,
						h: r2.h - mh,
					})
				}
				if (p.random(1) > p4) {
					rects2.push({ x: r2.x, y: r2.y + mh, w: mw, h: r2.h - mh })
				}
				if (rects2.length > 1) rects2.splice(ind, 1)
			}

			p.noStroke()
			for (const r2 of rects2) {
				const xx = r2.x + 1
				const yy = r2.y + 1
				const ww = r2.w - 2
				const hh = r2.h - 2
				rect2(xx, yy, ww, hh, rcol(), rcol())

				p.fill(rcol())
				const ss = 1
				p.rect(xx, yy, ss, ss)
				p.rect(xx + ww - ss, yy, ss, ss)
				p.rect(xx + ww - ss, yy + hh - ss, ss, ss)
				p.rect(xx, yy + hh - ss, ss, ss)
			}
		}
		p.pop()
	}

	// Block with a two-color gradient, horizontal or vertical
	const rect2 = (
		x: number,
		y: number,
		w: number,
		h: number,
		c1: string,
		c2: string,
	): void => {
		const hor = p.random(1) < 0.5
		const alp = p.random(256)
		if (hor) {
			shadeQuad(
				[
					[x, y],
					[x + w, y],
					[x + w, y + h],
					[x, y + h],
				],
				rgba(c1, alp),
				rgba(c2, alp),
			)
		} else {
			shadeQuad(
				[
					[x + w, y],
					[x + w, y + h],
					[x, y + h],
					[x, y],
				],
				rgba(c1, alp),
				rgba(c2, alp),
			)
		}

		if (!BEVEL) return
		const bb = p.min(w, h) * 0.1
		shadeQuad(
			[
				[x, y + h],
				[x + w, y + h],
				[x + w - bb, y + h - bb],
				[x, y + h - bb],
			],
			"rgba(255,255,255,1)",
			"rgba(255,255,255,0)",
		)
		shadeQuad(
			[
				[x + w, y],
				[x + w, y + h],
				[x + w - bb, y + h - bb],
				[x + w - bb, y],
			],
			"rgba(255,255,255,1)",
			"rgba(255,255,255,0)",
		)
	}

	// Quad shaded from its first edge (`from`) to the opposite, parallel edge (`to`)
	const shadeQuad = (
		quad: [Point, Point, Point, Point],
		from: string,
		to: string,
	): void => {
		const [a, b, c, d] = quad
		const ex = b[0] - a[0]
		const ey = b[1] - a[1]
		const len = Math.hypot(ex, ey) || 1
		const nx = -ey / len
		const ny = ex / len
		const dist = (c[0] - a[0]) * nx + (c[1] - a[1]) * ny
		const gradient = ctx.createLinearGradient(
			a[0],
			a[1],
			a[0] + nx * dist,
			a[1] + ny * dist,
		)
		gradient.addColorStop(0, from)
		gradient.addColorStop(1, to)
		ctx.save()
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.moveTo(a[0], a[1])
		ctx.lineTo(b[0], b[1])
		ctx.lineTo(c[0], c[1])
		ctx.lineTo(d[0], d[1])
		ctx.closePath()
		ctx.fill()
		ctx.restore()
	}

	const rgba = (hex: string, alpha: number): string => {
		let rgb = rgbCache.get(hex)
		if (!rgb) {
			const c = p.color(hex)
			rgb = [p.red(c), p.green(c), p.blue(c)]
			rgbCache.set(hex, rgb)
		}
		return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha / 255})`
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "citydatacity",
	})
}

new p5(sketch)
