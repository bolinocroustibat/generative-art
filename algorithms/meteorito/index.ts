import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	triangulatePoints,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Point = { x: number; y: number }
type Triangle = { a: Point; b: Point; c: Point }

const triangulate = (points: Point[]): Triangle[] =>
	triangulatePoints(points).map(([a, b, c]) => ({ a, b, c }))

const sketch = (p: p5) => {
	let seed: number
	let palette: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let unit = 1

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
		unit = span / 960

		ctx.fillStyle = rgba(rcol(), 255)
		ctx.fillRect(0, 0, w, h)

		const ang = p.random(p.TWO_PI)
		const diag = p.max(w, h) * 1.42

		// Star dust
		const dust = Math.round((2000 * w * h) / (span * span))
		for (let i = 0; i < dust; i++) {
			const x = p.random(w)
			const y = p.random(h)
			const s = span * p.random(0.004) * p.random(1)
			const col = rcol()
			arc2(x, y, s, s * 1.2, col, 30, 0)
			ellipse(x, y, s, rgba(col, 255))
		}

		// Meteors from large and scattered to small and central, each with a trail
		const cc = 16
		for (let i = 0; i < cc; i++) {
			const da = p.map(i, 0, cc, 0.1, 0.3)
			const ss = span * p.random(da - 0.05, da + 0.05)
			const dd = p.map(i, 0, cc, 0.8, 0)
			const cx = w * p.random(0.5 - dd, 0.5 + dd)
			const cy = h * p.random(0.5 - dd, 0.5 + dd)

			baston(cx, cy, cx + Math.cos(ang) * diag, cy + Math.sin(ang) * diag, ss)
			meteor(cx, cy, ss)
		}
	}

	// Disc split into a Delaunay mosaic of random colors with shaded facets
	const meteor = (cx: number, cy: number, ss: number): void => {
		const black: Rgb = [0, 0, 0]
		ellipse(cx, cy, ss * 1.02, "rgba(0,0,0,0.031)")
		arc2(cx, cy, ss, ss * 1.3, black, 40, 0)
		rcol()

		const points: Point[] = []
		const r = ss * 0.5
		const ru = r / unit
		const cc = p.max(20, p.floor(p.PI * ru * ru * 2 * p.random(0.0001, 0.002)))
		for (let i = 0; i < cc; i++) {
			const s = p.random(2, 10) * unit
			let rr = r - s * 0.5
			rr = Math.sqrt(p.random(rr * rr))
			const a = p.random(p.TWO_PI)
			points.push({ x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr })
		}
		// The original sorts by x before triangulating
		points.sort((u, v) => u.x - v.x)

		for (const t of triangulate(points)) {
			if (p.dist(cx, cy, t.a.x, t.a.y) > ss * 0.5) continue
			ctx.fillStyle = rgba(rcol(), 255)
			trianglePath(t)
			ctx.fill()

			// Per-vertex alpha 0, 10, 50 is linear over the triangle: one linear gradient
			ctx.fillStyle = alphaGradient(t, [0, 10, 50])
			trianglePath(t)
			ctx.fill()
		}
	}

	// Gradient whose alpha matches the affine interpolation of vertex alphas
	const alphaGradient = (
		t: Triangle,
		alphas: [number, number, number],
	): CanvasGradient | string => {
		const { a, b, c } = t
		const ux = b.x - a.x
		const uy = b.y - a.y
		const vx = c.x - a.x
		const vy = c.y - a.y
		const det = ux * vy - uy * vx
		if (Math.abs(det) < 1e-9) return "rgba(0,0,0,0)"
		const fu = alphas[1] - alphas[0]
		const fv = alphas[2] - alphas[0]
		// Solve [ux uy; vx vy] g = [fu; fv]
		const gx = (fu * vy - fv * uy) / det
		const gy = (ux * fv - vx * fu) / det
		const g2 = gx * gx + gy * gy
		if (g2 === 0) return `rgba(0,0,0,${alphas[0] / 255})`
		const min = Math.min(...alphas)
		const max = Math.max(...alphas)
		// Start where the field is at its minimum, step along the gradient to its maximum
		const vertices = [a, b, c]
		const start = vertices[alphas.indexOf(min)]
		const k = (max - min) / g2
		const gradient = ctx.createLinearGradient(
			start.x,
			start.y,
			start.x + gx * k,
			start.y + gy * k,
		)
		gradient.addColorStop(0, `rgba(0,0,0,${min / 255})`)
		gradient.addColorStop(1, `rgba(0,0,0,${max / 255})`)
		return gradient
	}

	const trianglePath = (t: Triangle): void => {
		ctx.beginPath()
		ctx.moveTo(t.a.x, t.a.y)
		ctx.lineTo(t.b.x, t.b.y)
		ctx.lineTo(t.c.x, t.c.y)
		ctx.closePath()
	}

	// Rounded stick from (x1, y1) to (x2, y2), fading from c1 to transparent c2
	const baston = (
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		s: number,
	): void => {
		const r = s * 0.5
		const c1 = rcol()
		const c2 = rcol()
		const ang = Math.atan2(y2 - y1, x2 - x1)
		const dx = Math.cos(ang + p.HALF_PI) * r
		const dy = Math.sin(ang + p.HALF_PI) * r
		const alp1 = 240
		const alp2 = 0

		ctx.fillStyle = rgba(c1, alp1)
		ctx.beginPath()
		ctx.arc(x1, y1, r, ang + p.HALF_PI, ang + p.PI * 1.5)
		ctx.closePath()
		ctx.fill()

		const gradient = ctx.createLinearGradient(x1, y1, x2, y2)
		gradient.addColorStop(0, rgba(c1, alp1))
		gradient.addColorStop(1, rgba(c2, alp2))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.moveTo(x1 + dx, y1 + dy)
		ctx.lineTo(x1 - dx, y1 - dy)
		ctx.lineTo(x2 - dx, y2 - dy)
		ctx.lineTo(x2 + dx, y2 + dy)
		ctx.closePath()
		ctx.fill()
	}

	const ellipse = (x: number, y: number, d: number, style: string): void => {
		ctx.fillStyle = style
		ctx.beginPath()
		ctx.arc(x, y, Math.abs(d) * 0.5, 0, p.TWO_PI)
		ctx.fill()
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

	const rcol = (): Rgb => palette[p.floor(p.random(palette.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "meteorito",
	})
}

new p5(sketch)
