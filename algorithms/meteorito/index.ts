import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Point = { x: number; y: number }
type Triangle = { a: Point; b: Point; c: Point }

// Bowyer-Watson Delaunay triangulation, replacing the sketch's Triangulator tab
const triangulate = (points: Point[]): Triangle[] => {
	if (points.length < 3) return []
	let minX = Number.POSITIVE_INFINITY
	let minY = Number.POSITIVE_INFINITY
	let maxX = Number.NEGATIVE_INFINITY
	let maxY = Number.NEGATIVE_INFINITY
	for (const point of points) {
		minX = Math.min(minX, point.x)
		minY = Math.min(minY, point.y)
		maxX = Math.max(maxX, point.x)
		maxY = Math.max(maxY, point.y)
	}
	const span = Math.max(maxX - minX, maxY - minY, 1) * 20
	const midX = (minX + maxX) / 2
	const midY = (minY + maxY) / 2
	const s1 = { x: midX - span, y: midY - span }
	const s2 = { x: midX + span, y: midY - span }
	const s3 = { x: midX, y: midY + span }

	type Cell = Triangle & { cx: number; cy: number; r2: number }
	const makeCell = (a: Point, b: Point, c: Point): Cell => {
		const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y))
		const a2 = a.x * a.x + a.y * a.y
		const b2 = b.x * b.x + b.y * b.y
		const c2 = c.x * c.x + c.y * c.y
		const cx = (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d
		const cy = (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d
		const r2 = (a.x - cx) ** 2 + (a.y - cy) ** 2
		return { a, b, c, cx, cy, r2 }
	}

	const ids = new Map<Point, number>()
	const idOf = (q: Point): number => {
		let id = ids.get(q)
		if (id === undefined) {
			id = ids.size
			ids.set(q, id)
		}
		return id
	}

	let cells: Cell[] = [makeCell(s1, s2, s3)]
	for (const point of points) {
		const bad: Cell[] = []
		const kept: Cell[] = []
		for (const cell of cells) {
			const d2 = (point.x - cell.cx) ** 2 + (point.y - cell.cy) ** 2
			if (d2 < cell.r2 * (1 - 1e-9)) bad.push(cell)
			else kept.push(cell)
		}
		// Boundary of the cavity: edges used by exactly one bad triangle
		const edges = new Map<string, [Point, Point, number]>()
		for (const cell of bad) {
			for (const [u, v] of [
				[cell.a, cell.b],
				[cell.b, cell.c],
				[cell.c, cell.a],
			] as const) {
				const iu = idOf(u)
				const iv = idOf(v)
				const key = iu < iv ? `${iu}-${iv}` : `${iv}-${iu}`
				const edge = edges.get(key)
				if (edge) edge[2]++
				else edges.set(key, [u, v, 1])
			}
		}
		for (const [u, v, count] of edges.values()) {
			if (count === 1) kept.push(makeCell(u, v, point))
		}
		cells = kept
	}
	return cells
		.filter(
			(cell) =>
				![cell.a, cell.b, cell.c].some((q) => q === s1 || q === s2 || q === s3),
		)
		.map(({ a, b, c }) => ({ a, b, c }))
}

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
