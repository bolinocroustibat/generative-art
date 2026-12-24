import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Point = { x: number; y: number }
type Disc = Point & { z: number }
type Triangle = { a: Point; b: Point; c: Point }

// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 40

// Parameter checks slow the many p5 calls below to a crawl
p5.disableFriendlyErrors = true

// Bowyer-Watson Delaunay triangulation, replacing the org.processing.wiki.triangulate library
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
	let job: Generator<void> | null = null
	let unit = 1
	let detSize = 0
	let desSize = 0
	let detColor = 0
	let desColor = 0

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

	// Circle packing takes a while: it runs over several frames
	p.draw = (): void => {
		if (!job) return
		const start = performance.now()
		while (performance.now() - start < FRAME_BUDGET) {
			if (job.next().done) {
				job = null
				p.noLoop()
				ctx.canvas.dataset.done = "true"
				return
			}
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.noiseDetail(2, 0.45)
		ctx.canvas.dataset.done = "false"
		job = render()
		p.loop()
	}

	function* render(): Generator<void> {
		const w = p.width
		const h = p.height
		// The Processing sketch was 960 x 960
		const span = p.min(w, h)
		unit = span / 960

		ctx.fillStyle = "rgb(252,252,252)"
		ctx.fillRect(0, 0, w, h)

		const points: Disc[] = []
		const ptrian: Point[] = []
		const select: Disc[] = []
		const maxSelect = 40

		detSize = (p.random(0.004, 0.006) * 0.8) / unit
		desSize = p.random(1000)
		detColor = (p.random(0.004, 0.006) * 0.4) / unit
		desColor = p.random(1000)

		const maxSize = 360 * unit
		const pwrNoise = 2

		// Circle packing, with up to 40 large well-separated circles selected
		const tries = Math.round(
			(200000 * (w + 2 * maxSize) * (h + 2 * maxSize)) /
				((span + 2 * maxSize) * (span + 2 * maxSize)),
		)
		for (let i = 0; i < tries; i++) {
			const x = p.random(-maxSize, w + maxSize)
			const y = p.random(-maxSize, h + maxSize)
			const s =
				(p.noise(desSize + x * detSize, desSize + y * detSize) *
					p.random(0.6, 1)) **
					pwrNoise *
				maxSize
			const pt: Disc = { x, y, z: s }

			let add = true
			for (const o of points) {
				const dx = x - o.x
				const dy = y - o.y
				const limit = (s + o.z) * 0.5
				if (dx * dx + dy * dy < limit * limit) {
					add = false
					break
				}
			}

			if (add && select.length < maxSelect && s > 30 * unit) {
				let addSelect = true
				for (const o of select) {
					const dx = x - o.x
					const dy = y - o.y
					const limit = s + o.z
					if (dx * dx + dy * dy < limit * limit) {
						addSelect = false
						break
					}
				}
				if (addSelect) select.push({ ...pt })
			}

			if (add) {
				points.push(pt)
				if (s > 10 * unit) ptrian.push({ x, y })
			}
			if (i % 2000 === 0) yield
		}

		const n = palette.length
		for (const pt of points) {
			let style: string
			if (pt.z < 10 * unit) {
				const val = pt.z / (10 * unit)
				style = rgba(getColor(val * n * 10 + n - 1), val * 256)
			} else {
				style = rgba(getColor(p.map(pt.z, 0, maxSize, 0, n * 3)), 255)
			}
			ctx.fillStyle = style
			ctx.beginPath()
			ctx.arc(pt.x, pt.y, pt.z * 0.49, 0, p.TAU)
			ctx.fill()
		}
		yield

		tris(ptrian)
		yield

		// Network between the selected circles
		ctx.lineWidth = unit
		for (const t of triangulate(select)) {
			const col = rcol()
			const sel = p.floor(p.random(3))
			const alphas: [number, number, number] = [0, 0, 0]
			alphas[sel] = 20
			ctx.fillStyle = alphaGradient(t, col, alphas)
			trianglePath(t)
			ctx.fill()
			ctx.strokeStyle = "rgba(0,0,0,0.196)"
			ctx.stroke()

			const cx = (t.a.x + t.b.x + t.c.x) / 3
			const cy = (t.a.y + t.b.y + t.c.y) / 3
			ctx.fillStyle = "rgba(255,255,255,0.157)"
			ctx.beginPath()
			ctx.arc(cx, cy, 2.5 * unit, 0, p.TAU)
			ctx.fill()
			ctx.beginPath()
			ctx.arc(cx, cy, 4 * unit, 0, p.TAU)
			ctx.fill()

			connection(t.a, t.b)
			connection(t.b, t.c)
			connection(t.c, t.a)
		}
		yield

		for (const pt of select) {
			const cc = noiseColor(pt.x, pt.y)
			arc2(pt.x, pt.y, pt.z, pt.z * 2.2, cc, 120, 0)
			ctx.fillStyle = "rgba(255,255,255,0.157)"
			ctx.beginPath()
			ctx.arc(pt.x, pt.y, pt.z * 0.53, 0, p.TAU)
			ctx.fill()
			ctx.fillStyle = "#FFFFFF"
			ctx.beginPath()
			ctx.arc(pt.x, pt.y, pt.z * 0.5, 0, p.TAU)
			ctx.fill()
		}

		ctx.strokeStyle = "rgba(0,0,0,0.157)"
		for (const pt of ptrian) {
			ctx.fillStyle = rgba(noiseColor(pt.x, pt.y), 255)
			ctx.beginPath()
			ctx.arc(pt.x, pt.y, 1.5 * unit, 0, p.TAU)
			ctx.fill()
			ctx.stroke()
		}
	}

	const noiseColor = (x: number, y: number): Rgb =>
		getColor(
			p.noise(desColor + x * detColor, desColor + y * detColor) *
				palette.length,
		)

	// Ladder of short strokes across the segment, widest in the middle
	const connection = (p1: Point, p2: Point): void => {
		const dis = Math.hypot(p2.x - p1.x, p2.y - p1.y)
		const ang = Math.atan2(p2.y - p1.y, p2.x - p1.x)
		const sep = 4 * unit
		const ini = (dis % sep) * 0.5
		const a1 = ang + p.HALF_PI
		const a2 = ang - p.HALF_PI
		for (let i = ini; i < dis; i += sep) {
			const v = i / dis
			const x = p1.x + (p2.x - p1.x) * v
			const y = p1.y + (p2.y - p1.y) * v
			const noi = p.noise(desSize + x * detSize, desSize + y * detSize) ** 1.3

			const amp = Math.sin(v * p.PI) * dis * 0.04 * noi
			ctx.strokeStyle = rgba(noiseColor(x, y), 120)
			ctx.beginPath()
			ctx.moveTo(x + Math.cos(a1) * amp, y + Math.sin(a1) * amp)
			ctx.lineTo(x + Math.cos(a2) * amp, y + Math.sin(a2) * amp)
			ctx.stroke()
		}
	}

	// Faint white mesh, about one triangle in ten tinted
	const tris = (pts: Point[]): void => {
		const triangles = triangulate(pts)
		const detC = p.random(0.004, 0.006) * 2
		const desC = p.random(1000)
		const n = palette.length
		// The original swaps des and det here, which makes the tint close to random
		const tint = (q: Point): Rgb =>
			getColor(
				p.noise(detC + (q.x / unit) * desC, detC + (q.y / unit) * desC) * n,
			)

		ctx.lineWidth = unit
		ctx.strokeStyle = "rgba(0,0,0,0.157)"
		for (const t of triangles) {
			const col = p.random(1) < 0.1
			if (col) {
				shadedTriangle(t, tint(t.a), tint(t.b), tint(t.c), 70)
			} else {
				ctx.fillStyle = "rgba(255,255,255,0.157)"
				trianglePath(t)
				ctx.fill()
			}
			trianglePath(t)
			ctx.stroke()
		}
	}

	// Approximates Processing's per-vertex colors: a gradient along the a-b edge,
	// then c's color fading in toward c
	const shadedTriangle = (
		t: Triangle,
		ca: Rgb,
		cb: Rgb,
		cc: Rgb,
		alpha: number,
	): void => {
		const { a, b, c } = t
		const edge = ctx.createLinearGradient(a.x, a.y, b.x, b.y)
		edge.addColorStop(0, rgba(ca, 255))
		edge.addColorStop(1, rgba(cb, 255))
		ctx.save()
		ctx.globalAlpha = alpha / 255
		ctx.fillStyle = edge
		trianglePath(t)
		ctx.fill()
		const ex = b.x - a.x
		const ey = b.y - a.y
		const len2 = ex * ex + ey * ey
		if (len2 > 0) {
			const k = ((c.x - a.x) * ex + (c.y - a.y) * ey) / len2
			const apex = ctx.createLinearGradient(
				a.x + ex * k,
				a.y + ey * k,
				c.x,
				c.y,
			)
			apex.addColorStop(0, rgba(cc, 0))
			apex.addColorStop(1, rgba(cc, 255))
			ctx.fillStyle = apex
			trianglePath(t)
			ctx.fill()
		}
		ctx.restore()
	}

	// Gradient whose alpha matches the affine interpolation of vertex alphas
	const alphaGradient = (
		t: Triangle,
		col: Rgb,
		alphas: [number, number, number],
	): CanvasGradient | string => {
		const { a, b, c } = t
		const ux = b.x - a.x
		const uy = b.y - a.y
		const vx = c.x - a.x
		const vy = c.y - a.y
		const det = ux * vy - uy * vx
		if (Math.abs(det) < 1e-9) return rgba(col, 0)
		const fu = alphas[1] - alphas[0]
		const fv = alphas[2] - alphas[0]
		const gx = (fu * vy - fv * uy) / det
		const gy = (ux * fv - vx * fu) / det
		const g2 = gx * gx + gy * gy
		if (g2 === 0) return rgba(col, alphas[0])
		const min = Math.min(...alphas)
		const max = Math.max(...alphas)
		const start = [a, b, c][alphas.indexOf(min)]
		const k = (max - min) / g2
		const gradient = ctx.createLinearGradient(
			start.x,
			start.y,
			start.x + gx * k,
			start.y + gy * k,
		)
		gradient.addColorStop(0, rgba(col, min))
		gradient.addColorStop(1, rgba(col, max))
		return gradient
	}

	const trianglePath = (t: Triangle): void => {
		ctx.beginPath()
		ctx.moveTo(t.a.x, t.a.y)
		ctx.lineTo(t.b.x, t.b.y)
		ctx.lineTo(t.c.x, t.c.y)
		ctx.closePath()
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

	const getColor = (v: number): Rgb => {
		const n = palette.length
		const value = Math.abs(v) % n
		const c1 = palette[Math.floor(value) % n]
		const c2 = palette[Math.floor(value + 1) % n]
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
		algorithmName: "micro",
	})
}

new p5(sketch)
