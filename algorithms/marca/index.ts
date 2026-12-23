import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Point = { x: number; y: number }

const sketch = (p: p5) => {
	let seed: number
	let palette: Rgb[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const colors = await getColorPalette()
		palette = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		const w = p.width
		const h = p.height
		// The Processing sketch was 960 x 960
		const span = p.min(w, h)
		const unit = span / 960

		ctx.fillStyle = "rgb(25,25,25)"
		ctx.fillRect(0, 0, w, h)
		ctx.lineWidth = unit
		ctx.lineJoin = "round"

		const black: Rgb = [0, 0, 0]
		for (let i = 0; i < 50; i++) {
			const x = p.random(w)
			const y = p.random(h)
			const s = span * p.random(0.02, 0.4)

			const c1 = rcolIndex()
			let c2 = rcolIndex()
			let guard = 0
			while (sameColor(c1, c2) && guard++ < 100) c2 = rcolIndex()

			arc2(x, y, s, s * 3, black, 10, 0)
			arc2(x, y, s, s * 1.8, rcol(), 20, 0)
			cgrad(x, y, s * 0.8, s, palette[c1], palette[c2], 0.25)
			cgrad(x, y, s * 0.6, s * 0.8, palette[c2], palette[c1], 0.25)
			poly(x, y, s * 0.4, p.floor(p.random(3, 7)), p.random(p.TAU), palette[c1])
		}
	}

	// Regular polygon made of triangles, outer corners in random colors, center in c1
	const poly = (
		x: number,
		y: number,
		s: number,
		seg: number,
		a: number,
		c1: Rgb,
	): void => {
		const r = s * 0.5
		const da = p.TWO_PI / seg
		for (let i = 0; i < seg; i++) {
			const a1 = da * i + a
			const a2 = a1 + da
			const p1 = { x: x + Math.cos(a1) * r, y: y + Math.sin(a1) * r }
			const p2 = { x: x + Math.cos(a2) * r, y: y + Math.sin(a2) * r }
			const col1 = rcol()
			const col2 = rcol()
			shadedTriangle(p1, p2, { x, y }, col1, col2, c1)
			ctx.strokeStyle = "rgba(255,255,255,0.04)"
			ctx.beginPath()
			ctx.moveTo(p1.x, p1.y)
			ctx.lineTo(p2.x, p2.y)
			ctx.lineTo(x, y)
			ctx.closePath()
			ctx.stroke()
		}
	}

	// Approximates Processing's per-vertex colors: a gradient along the p1-p2 edge,
	// then c3 fading in toward p3
	const shadedTriangle = (
		p1: Point,
		p2: Point,
		p3: Point,
		c1: Rgb,
		c2: Rgb,
		c3: Rgb,
	): void => {
		const path = (): void => {
			ctx.beginPath()
			ctx.moveTo(p1.x, p1.y)
			ctx.lineTo(p2.x, p2.y)
			ctx.lineTo(p3.x, p3.y)
			ctx.closePath()
		}
		const edge = ctx.createLinearGradient(p1.x, p1.y, p2.x, p2.y)
		edge.addColorStop(0, rgba(c1, 255))
		edge.addColorStop(1, rgba(c2, 255))
		ctx.fillStyle = edge
		path()
		ctx.fill()

		const ex = p2.x - p1.x
		const ey = p2.y - p1.y
		const len2 = ex * ex + ey * ey
		if (len2 === 0) return
		const t = ((p3.x - p1.x) * ex + (p3.y - p1.y) * ey) / len2
		const fx = p1.x + ex * t
		const fy = p1.y + ey * t
		const apex = ctx.createLinearGradient(fx, fy, p3.x, p3.y)
		apex.addColorStop(0, rgba(c3, 0))
		apex.addColorStop(1, rgba(c3, 255))
		ctx.fillStyle = apex
		path()
		ctx.fill()
	}

	// Ring between diameters s1 and s2 whose color swings from c1 to c2 around the circle
	const cgrad = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		c1: Rgb,
		c2: Rgb,
		a: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const gradient = ctx.createConicGradient(0, x, y)
		const steps = 48
		for (let k = 0; k <= steps; k++) {
			const v = Math.cos((p.TAU * k) / steps + p.TAU * a) * 0.5 + 0.5
			gradient.addColorStop(k / steps, rgba(lerpRgb(c1, c2, v), 255))
		}
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, Math.max(r1, r2), 0, p.TWO_PI)
		ctx.arc(x, y, Math.min(r1, r2), p.TWO_PI, 0, true)
		ctx.fill("evenodd")
	}

	// Full ring between diameters s1 and s2, fading from alpha alp1 to alp2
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
		if (r1 === r2) return
		const inner = Math.min(r1, r2)
		const outer = Math.max(r1, r2)
		const gradient = ctx.createRadialGradient(x, y, inner, x, y, outer)
		gradient.addColorStop(0, rgba(col, r1 < r2 ? alp1 : alp2))
		gradient.addColorStop(1, rgba(col, r1 < r2 ? alp2 : alp1))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, outer, 0, p.TWO_PI)
		if (inner > 0) ctx.arc(x, y, inner, p.TWO_PI, 0, true)
		ctx.fill("evenodd")
	}

	const rgba = (col: Rgb, alpha: number): string => {
		const a = Math.min(Math.max(alpha, 0), 255) / 255
		return `rgba(${col[0]},${col[1]},${col[2]},${a})`
	}

	const lerpRgb = (a: Rgb, b: Rgb, t: number): Rgb => [
		a[0] + (b[0] - a[0]) * t,
		a[1] + (b[1] - a[1]) * t,
		a[2] + (b[2] - a[2]) * t,
	]

	const rcolIndex = (): number => p.floor(p.random(palette.length))

	const rcol = (): Rgb => palette[rcolIndex()]

	const sameColor = (i: number, j: number): boolean => {
		const a = palette[i]
		const b = palette[j]
		return a[0] === b[0] && a[1] === b[1] && a[2] === b[2]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "marca",
	})
}

new p5(sketch)
