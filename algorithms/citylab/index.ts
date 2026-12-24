import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 3250 x 3250; everything is drawn in those units and scaled to the canvas
const REF = 3250

type Rgb = [number, number, number]
type Point = [number, number]
type Rect = { x: number; y: number; w: number; h: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D
	const rgbCache = new Map<string, Rgb>()
	let W = REF
	let H = REF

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
		p.background(0)
		p.randomSeed(seed)
		p.noiseSeed(seed)

		const unit = p.min(p.width, p.height) / REF
		W = p.width / unit
		H = p.height / unit

		p.push()
		p.scale(unit)
		// Processing defaults
		p.stroke(0)
		p.strokeWeight(1)
		p.fill(255)

		grid2()
		balls(4000)
		grid1()
		vivoritas()
		balls(300)
		p.pop()
	}

	// Small rotated squares riding a cosine wave
	const vivoritas = (): void => {
		const cc = p.floor(p.random(10, 90))
		p.stroke(0, 30)
		p.rectMode(p.CENTER)
		for (let c = 0; c < cc; c++) {
			let x = p.random(-100, W)
			let y = p.random(-100, H)

			p.random(0.1) // det, unused in the original
			p.random(10000) // des, unused in the original

			const vx = p.random(8)
			const vy = p.random(8)

			const hh = p.random(9)
			const ss = p.random(4)

			for (let i = 0; i < 100; i++) {
				x += vx
				const ang = x * vy
				y += p.cos(ang) * hh
				p.fill(rcol())
				p.push()
				p.translate(x, y)
				p.rotate(ang)
				p.rect(0, 0, ss, ss)
				p.pop()
			}
		}
		p.rectMode(p.CORNER)
	}

	const balls = (c: number): void => {
		p.stroke(0)
		const det = p.random(0.01)
		const des = p.random(100000)
		const min = p.random(-0.5, 0.5) * p.random(1)
		const max = p.random(0.6, 10)
		const ss = p.random(1, 8)
		const cc = p.floor(p.random(c * 0.2, c))
		for (let i = 0; i < cc; i++) {
			const x = p.random(W)
			const y = p.random(H)
			const s =
				p.map(p.noise(x * det + des, y * det + des), 0, 1, min, max) * ss
			p.fill(rcol())
			p.ellipse(x, y, Math.abs(s), Math.abs(s))
			p.noStroke()
		}
	}

	const subdivide = (useX: boolean): Rect[] => {
		const rects: Rect[] = [{ x: 0, y: 0, w: W, h: H }]
		const sub = p.floor(p.random(1000))
		for (let c = 0; c < sub; c++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			const cw = p.floor(p.random(1, 6))
			const ch = p.floor(p.random(1, 6))
			const ww = r.w / cw
			// The original first grid divides r.x instead of r.h
			const hh = (useX ? r.x : r.h) / ch
			for (let j = 0; j < ch; j++) {
				for (let i = 0; i < cw; i++) {
					rects.push({ x: r.x + i * ww, y: r.y + j * hh, w: ww, h: hh })
				}
			}
			rects.splice(ind, 1)
		}
		return rects
	}

	const grid1 = (): void => {
		const rects = subdivide(true)
		for (const r of rects) {
			p.stroke(0)
			p.fill(rcol())
			p.rect(r.x, r.y, r.w, r.h)

			const rnd = p.floor(p.random(10))
			if (rnd === 0) {
				const cx = r.x + r.w * 0.5
				const cy = r.y + r.h * 0.5
				p.fill(rcol())
				p.triangle(r.x, r.y, cx, cy, r.x + r.w, r.y)
				p.fill(rcol())
				p.triangle(r.x + r.w, r.y, cx, cy, r.x + r.w, r.y + r.h)
				p.fill(rcol())
				p.triangle(r.x + r.w, r.y + r.h, cx, cy, r.x, r.y + r.h)
				p.fill(rcol())
				p.triangle(r.x, r.y + r.h, cx, cy, r.x, r.y)
			}

			p.noStroke()
			const cx = r.x + r.w * 0.5
			const cy = r.y + r.h * 0.5
			const m = p.min(r.w, r.h)
			srect(cx, cy, r.w, r.h, m * p.random(0.6, 1.8), rcol(), 10, 0)
			srect(cx, cy, r.w, r.h, m * p.random(0.1, 0.8), rcol(), 30, 0)
			srect(cx, cy, r.w, r.h, m * 0.05, "#000000", 50, 0)
		}
	}

	const grid2 = (): void => {
		const rects = subdivide(false)
		for (const r of rects) {
			p.fill(rcol())
			p.rect(r.x, r.y, r.w, r.h)
		}
	}

	// Shadow frame around a rect, fading from alp1 at the rect to alp2 at distance s
	const srect = (
		x: number,
		y: number,
		w: number,
		h: number,
		s: number,
		col: string,
		alp1: number,
		alp2: number,
	): void => {
		const mw = w * 0.5
		const mh = h * 0.5
		const sw = mw + s
		const sh = mh + s
		const outer = rgba(col, alp2)
		const inner = rgba(col, alp1)
		shadeQuad(
			[
				[x - sw, y - sh],
				[x + sw, y - sh],
				[x + mw, y - mh],
				[x - mw, y - mh],
			],
			outer,
			inner,
		)
		shadeQuad(
			[
				[x + sw, y - sh],
				[x + sw, y + sh],
				[x + mw, y + mh],
				[x + mw, y - mh],
			],
			outer,
			inner,
		)
		shadeQuad(
			[
				[x + sw, y + sh],
				[x - sw, y + sh],
				[x - mw, y + mh],
				[x + mw, y + mh],
			],
			outer,
			inner,
		)
		shadeQuad(
			[
				[x - sw, y + sh],
				[x - sw, y - sh],
				[x - mw, y - mh],
				[x - mw, y + mh],
			],
			outer,
			inner,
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
		const len = Math.hypot(ex, ey)
		if (len === 0) return
		const nx = -ey / len
		const ny = ex / len
		const dist = (c[0] - a[0]) * nx + (c[1] - a[1]) * ny
		if (dist === 0) return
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
		algorithmName: "citylab",
	})
}

new p5(sketch)
