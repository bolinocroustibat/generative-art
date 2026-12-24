import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rect = { x: number; y: number; w: number; h: number }
type Point = [number, number]

// Button colors of the original, kept next to the background palette
const COLS1 = ["#223593", "#1B6B90", "#17838D", "#223593"]
const COLS2 = ["#DF603E", "#BC3820", "#810B0C"]

const sketch = (p: p5) => {
	let seed: number
	let back: string[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		back = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (cols: string[]): p5.Color => {
		return getInterpolatedColor(p, cols, p.random(cols.length))
	}

	const rgba = (col: p5.Color, alpha: number): string => {
		return `rgba(${p.red(col)},${p.green(col)},${p.blue(col)},${alpha / 255})`
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)

		const rects: Rect[] = [{ x: 0, y: 0, w: p.width, h: p.height }]
		const sub = p.floor(p.random(1000))
		for (let c = 0; c < sub; c++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			const cw = p.floor(p.random(1, 4))
			const ch = p.floor(p.random(1, 4))
			const ww = r.w / cw
			const hh = r.h / ch
			for (let j = 0; j < ch; j++) {
				for (let i = 0; i < cw; i++) {
					rects.push({ x: r.x + i * ww, y: r.y + j * hh, w: ww, h: hh })
				}
			}
			rects.splice(ind, 1)
		}

		p.noStroke()
		for (const r of rects) {
			const cx = r.x + r.w * 0.5
			const cy = r.y + r.h * 0.5
			p.fill(getRandomColor(p, back))
			p.rect(r.x, r.y, r.w, r.h)

			const rnd = p.floor(p.random(10))
			if (rnd === 0) {
				p.fill(getRandomColor(p, back))
				p.triangle(r.x, r.y, cx, cy, r.x + r.w, r.y)
				p.fill(getRandomColor(p, back))
				p.triangle(r.x + r.w, r.y, cx, cy, r.x + r.w, r.y + r.h)
				p.fill(getRandomColor(p, back))
				p.triangle(r.x + r.w, r.y + r.h, cx, cy, r.x, r.y + r.h)
				p.fill(getRandomColor(p, back))
				p.triangle(r.x, r.y + r.h, cx, cy, r.x, r.y)
			}

			const m = p.min(r.w, r.h)
			srect(cx, cy, r.w, r.h, m * 0.08, p.color(0), 20, 0)
			const s2 = m * p.random(0.6, 1.8)
			srect(cx, cy, r.w, r.h, s2, getRandomColor(p, back), 10, 0)
			const s3 = m * p.random(0.1, 0.8)
			srect(cx, cy, r.w, r.h, s3, getRandomColor(p, back), 30, 0)

			if (p.random(1) < 0.8) {
				const ss = m * p.random(0.6, 1) * p.random(0.8)
				const cols = p.random(1) < 0.5 ? COLS2 : COLS1

				p.fill(getColor(cols))
				p.ellipse(cx, cy, ss, ss)
				p.fill(getColor(cols))
				p.ellipse(cx, cy, ss * 0.05, ss * 0.05)

				ring(cx, cy, ss, ss * 2, getColor(cols), 60, 0)
			}
		}
	}

	// Annulus whose alpha fades from alp1 at diameter s1 to alp2 at diameter s2
	const ring = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: p5.Color,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		if (r2 <= r1) return
		const gradient = ctx.createRadialGradient(x, y, r1, x, y, r2)
		gradient.addColorStop(0, rgba(col, alp1))
		gradient.addColorStop(1, rgba(col, alp2))
		ctx.save()
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, r2, 0, Math.PI * 2)
		ctx.arc(x, y, r1, 0, Math.PI * 2, true)
		ctx.fill()
		ctx.restore()
	}

	// Quad whose alpha goes from `alpha1` on edge ab to `alpha2` on edge cd
	const fadeQuad = (
		[a, b, c, d]: [Point, Point, Point, Point],
		col: p5.Color,
		alpha1: number,
		alpha2: number,
	): void => {
		const gradient = ctx.createLinearGradient(
			(a[0] + b[0]) * 0.5,
			(a[1] + b[1]) * 0.5,
			(c[0] + d[0]) * 0.5,
			(c[1] + d[1]) * 0.5,
		)
		gradient.addColorStop(0, rgba(col, alpha1))
		gradient.addColorStop(1, rgba(col, alpha2))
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

	// Shadow frame around a rectangle, alp1 at the rectangle and alp2 at distance s
	const srect = (
		x: number,
		y: number,
		w: number,
		h: number,
		s: number,
		col: p5.Color,
		alp1: number,
		alp2: number,
	): void => {
		const mw = w * 0.5
		const mh = h * 0.5
		const sw = mw + s
		const sh = mh + s
		fadeQuad(
			[
				[x - sw, y - sh],
				[x + sw, y - sh],
				[x + mw, y - mh],
				[x - mw, y - mh],
			],
			col,
			alp2,
			alp1,
		)
		fadeQuad(
			[
				[x + sw, y - sh],
				[x + sw, y + sh],
				[x + mw, y + mh],
				[x + mw, y - mh],
			],
			col,
			alp2,
			alp1,
		)
		fadeQuad(
			[
				[x + sw, y + sh],
				[x - sw, y + sh],
				[x - mw, y + mh],
				[x + mw, y + mh],
			],
			col,
			alp2,
			alp1,
		)
		fadeQuad(
			[
				[x - sw, y + sh],
				[x - sw, y - sh],
				[x - mw, y - mh],
				[x - mw, y + mh],
			],
			col,
			alp2,
			alp1,
		)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "botons",
	})
}

new p5(sketch)
