import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Rect = { x: number; y: number; w: number; h: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(250)

		// Processing sketch was 960 px with a 10 px grid; the grid keeps 96 cells on the short side
		const unit = p.min(p.width, p.height) / 960
		const sep = 10 * unit
		const cw = p.floor(p.width / sep)
		const ch = p.floor(p.height / sep)
		p.noStroke()
		const des1 = p.random(100000)
		const det1 = p.random(0.01)
		for (let j = 0; j <= ch; j++) {
			for (let i = 0; i <= cw; i++) {
				const x = i * sep
				const y = j * sep
				p.fill(220, 40)
				p.rect(x - 2 * unit, y - 2 * unit, 4 * unit, 4 * unit)
				const n = p.noise(des1 + i * 10 * det1, des1 + j * 10 * det1)
				p.fill(alpha(getInterpolatedColor(p, colors, n * colors.length), 20))
				p.rect(x - unit, y - unit, 2 * unit, 2 * unit)
			}
		}

		const rects: Rect[] = [{ x: 1, y: 1, w: cw - 2, h: ch - 2 }]
		const sub = p.floor(p.random(4000) * p.random(1) * p.random(1))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			p.random(1) // a random split direction the original overrides
			const hor = r.w > r.h
			if (hor && r.w >= 2) {
				const nw = p.floor(prandom(1, r.w - 1))
				rects.push({ x: r.x, y: r.y, w: nw, h: r.h })
				rects.push({ x: r.x + nw, y: r.y, w: r.w - nw, h: r.h })
				rects.splice(ind, 1)
			}
			if (!hor && r.h >= 2) {
				const nh = p.floor(prandom(1, r.h - 1))
				rects.push({ x: r.x, y: r.y, w: r.w, h: nh })
				rects.push({ x: r.x, y: r.y + nh, w: r.w, h: r.h - nh })
				rects.splice(ind, 1)
			}
		}

		// Links between neighboring cells
		p.noStroke()
		for (let i = 0; i < rects.length; i++) {
			const r1 = rects[i]
			const cx1 = (r1.x + r1.w * 0.5) * sep
			const cy1 = (r1.y + r1.h * 0.5) * sep
			for (let j = i; j < rects.length; j++) {
				const r2 = rects[j]
				const cx2 = (r2.x + r2.w * 0.5) * sep
				const cy2 = (r2.y + r2.h * 0.5) * sep
				const dis = p.dist(cx1, cy1, cx2, cy2)
				if (dis < p.min(p.min(r1.w, r1.h), p.min(r2.w, r2.h)) * sep * 1.8) {
					p.fill(rcolAlpha(250))
					ll(cx1, cy1, cx2, cy2)
				}
			}
		}

		const des = p.random(10000)
		const det = p.random(0.01)
		for (const r of rects) {
			const bb = p.min(r.w, r.h) * sep * 0.5
			if (p.random(1) < 0.5) {
				p.noStroke()
				p.fill(rcolAlpha(255))
			} else {
				p.stroke(0)
				p.strokeWeight(unit)
				const c = rcol()
				p.fill(c[0], c[1], c[2], p.random(40))
			}
			p.rect(
				r.x * sep + unit,
				r.y * sep + unit,
				r.w * sep - 2 * unit,
				r.h * sep - 2 * unit,
				p.random(bb),
				p.random(bb),
				p.random(bb),
				p.random(bb),
			)

			const cx = (r.x + r.w * 0.5) * sep
			const cy = (r.y + r.h * 0.5) * sep
			if (p.random(1) < 0.1) {
				p.noStroke()
				p.fill(rcolAlpha(255))
				p.beginShape()
				p.vertex(r.x * sep + unit, cy)
				p.vertex(cx, r.y * sep + unit)
				p.vertex((r.x + r.w) * sep - 2 * unit, cy)
				p.vertex(cx, (r.y + r.h) * sep - 2 * unit)
				p.endShape(p.CLOSE)
			}
			const ss = p.min(r.w, r.h) * sep * 0.5
			const n = p.noise(des + det * r.x, des + det * r.y)
			p.fill(alpha(getInterpolatedColor(p, colors, n * colors.length * 2), 8))
			p.stroke(0, 20)
			p.strokeWeight(unit)
			p.ellipse(cx, cy, ss, ss)
			p.noStroke()
			arc2(cx, cy, ss, ss * 2, rcol(), 50, 0)
			arc2(cx, cy, ss, ss * 1.4, rcol(), 20, 0)
			arc2(cx, cy, ss, ss * 0.2, rcol(), 20, 0)
			rcol() // a last fill the original never uses
		}
	}

	// Capsule linking two centers, its radius a fraction of their distance
	const ll = (x1: number, y1: number, x2: number, y2: number): void => {
		const ang = Math.atan2(y2 - y1, x2 - x1)
		const dd = p.dist(x1, y1, x2, y2)
		const rr = dd * 0.06
		if (rr <= 0) return
		const res = p.floor(p.max(4, p.PI * rr))
		const aa = 0.95
		p.beginShape()
		for (let i = 0; i <= res; i++) {
			const a = p.map(i, 0, res, p.PI * aa, -p.PI * aa)
			p.vertex(x1 + p.cos(ang + a + p.PI) * rr, y1 + p.sin(ang + a + p.PI) * rr)
		}
		for (let i = 0; i <= res; i++) {
			const a = p.map(i, 0, res, p.PI * aa, -p.PI * aa)
			p.vertex(x2 + p.cos(ang + a) * rr, y2 + p.sin(ang + a) * rr)
		}
		p.endShape(p.CLOSE)
	}

	// Ring whose alpha fades from alp1 at diameter s1 to alp2 at diameter s2
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: Rgb,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const inner = Math.min(r1, r2)
		const outer = Math.max(r1, r2)
		if (outer <= inner) return
		const gradient = ctx.createRadialGradient(x, y, inner, x, y, outer)
		gradient.addColorStop(0, rgba(col, r1 < r2 ? alp1 : alp2))
		gradient.addColorStop(1, rgba(col, r1 < r2 ? alp2 : alp1))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, outer, 0, p.TAU)
		ctx.arc(x, y, inner, p.TAU, 0, true)
		ctx.fill()
	}

	const rgba = (col: Rgb, a: number): string =>
		`rgba(${col[0]},${col[1]},${col[2]},${a / 255})`

	const alpha = (col: p5.Color, a: number): p5.Color => {
		col.setAlpha(a)
		return col
	}

	const rcol = (): Rgb => rgbColors[p.floor(p.random(rgbColors.length))]

	const rcolAlpha = (a: number): p5.Color => {
		const c = rcol()
		return p.color(c[0], c[1], c[2], a)
	}

	// Processing's random(low, high) returns low when high is not above it
	const prandom = (low: number, high: number): number => {
		return low >= high ? low : p.random(low, high)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "barab",
	})
}

new p5(sketch)
