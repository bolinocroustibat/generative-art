import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Point = [number, number]

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const palette = await getColorPalette()
		colors = palette.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.background("#F1EDEA")
		p.randomSeed(seed)
		p.noiseSeed(seed)

		// Each polygon joins points along the edges of the previous one
		const polys: Point[][] = [
			[
				[0, 0],
				[p.width, 0],
				[p.width, p.height],
				[0, p.height],
			],
		]

		p.noStroke()
		const sub = p.floor(p.random(80))
		const max = p.random(0.5)
		for (let i = 0; i < sub; i++) {
			const poly = polys[polys.length - 1]
			const mix = p.random(0.5 - max, 0.5 + max)
			const next: Point[] = poly.map((a, j): Point => {
				const b = poly[(j + 1) % poly.length]
				return [p.lerp(a[0], b[0], mix), p.lerp(a[1], b[1], mix)]
			})
			polys.push(next)
		}

		p.rectMode(p.CENTER)
		for (const poly of polys) {
			rcol()
			show(poly)
		}
		p.rectMode(p.CORNER)
	}

	const show = (points: Point[]): void => {
		let cx = 0
		let cy = 0
		for (const point of points) {
			cx += point[0]
			cy += point[1]
		}
		cx /= points.length
		cy /= points.length

		const s1 = p.dist(points[0][0], points[0][1], points[1][0], points[1][1])
		const s2 = p.dist(points[1][0], points[1][1], points[2][0], points[2][1])

		fillRgb(getColor())
		p.beginShape()
		for (const point of points) p.vertex(point[0], point[1])
		p.endShape(p.CLOSE)

		const min = p.min(s1, s2)
		const max = p.min(s1, s2)

		const amp = p.random(min)

		const corners: Point[] = [
			[cx - max, cy - max],
			[cx + max, cy - max],
			[cx + max, cy + max],
			[cx - max, cy + max],
		]
		for (const [x, y] of corners) {
			srect(x, y, amp * 0.9, amp * 0.9, amp * 0.6, [0, 0, 0], 10, 0)
		}
		fillRgb(getColor())
		for (const [x, y] of corners) p.rect(x, y, amp, amp)

		fillRgb(rcol())
		p.ellipse(cx, cy, min, min)

		arc2(cx, cy, min, min * 1.6, rcol(), 60, 0)
	}

	// Soft frame around a rectangle: alp1 on its border, alp2 at distance s
	const srect = (
		x: number,
		y: number,
		w: number,
		h: number,
		s: number,
		col: Rgb,
		alp1: number,
		alp2: number,
	): void => {
		const mw = w * 0.5
		const mh = h * 0.5
		const sw = mw + s
		const sh = mh + s
		const outer: Point[] = [
			[x - sw, y - sh],
			[x + sw, y - sh],
			[x + sw, y + sh],
			[x - sw, y + sh],
		]
		const inner: Point[] = [
			[x - mw, y - mh],
			[x + mw, y - mh],
			[x + mw, y + mh],
			[x - mw, y + mh],
		]
		for (let i = 0; i < 4; i++) {
			const j = (i + 1) % 4
			gradientQuad(
				outer[i],
				outer[j],
				inner[j],
				inner[i],
				rgba(col, alp2),
				rgba(col, alp1),
			)
		}
	}

	// Quad with its first two vertices in colorA and its last two in colorB
	const gradientQuad = (
		a0: Point,
		a1: Point,
		b0: Point,
		b1: Point,
		colorA: string,
		colorB: string,
	): void => {
		const mx = (a0[0] + a1[0]) * 0.5
		const my = (a0[1] + a1[1]) * 0.5
		const bx = (b0[0] + b1[0]) * 0.5
		const by = (b0[1] + b1[1]) * 0.5
		let nx = -(a1[1] - a0[1])
		let ny = a1[0] - a0[0]
		const len = Math.hypot(nx, ny)
		if (len === 0) return
		nx /= len
		ny /= len
		const d = (bx - mx) * nx + (by - my) * ny
		if (Math.abs(d) < 1e-6) return
		const gradient = ctx.createLinearGradient(mx, my, mx + nx * d, my + ny * d)
		gradient.addColorStop(0, colorA)
		gradient.addColorStop(1, colorB)
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.moveTo(a0[0], a0[1])
		ctx.lineTo(a1[0], a1[1])
		ctx.lineTo(b0[0], b0[1])
		ctx.lineTo(b1[0], b1[1])
		ctx.closePath()
		ctx.fill()
	}

	// Ring between diameters s1 and s2, fading from alpha alp1 to alp2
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
		const gradient = ctx.createRadialGradient(x, y, r1, x, y, r2)
		gradient.addColorStop(0, rgba(col, alp1))
		gradient.addColorStop(1, rgba(col, alp2))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, r2, 0, p.TAU)
		ctx.arc(x, y, r1, p.TAU, 0, true)
		ctx.fill()
	}

	const fillRgb = (col: Rgb): void => {
		p.fill(col[0], col[1], col[2])
	}

	const rgba = (col: Rgb, alpha: number): string => {
		return `rgba(${col[0]},${col[1]},${col[2]},${alpha / 255})`
	}

	const rcol = (): Rgb => {
		return colors[p.floor(p.random(colors.length))]
	}

	const getColor = (): Rgb => {
		const value = p.random(colors.length) % colors.length
		const c1 = colors[Math.floor(value) % colors.length]
		const c2 = colors[Math.floor(value + 1) % colors.length]
		const t = value % 1
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "insitu",
	})
}

new p5(sketch)
