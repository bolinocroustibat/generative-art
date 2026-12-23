import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Time spent drawing wires per frame, in milliseconds
const FRAME_BUDGET = 50

type Vec = { x: number; y: number }
type Triangle = [number, number, number]
type Circumcircle = { x: number; y: number; r2: number }

// Bowyer-Watson Delaunay triangulation, returns vertex indices
const triangulate = (vertices: Vec[]): Triangle[] => {
	if (vertices.length < 3) return []
	let minX = Number.POSITIVE_INFINITY
	let minY = Number.POSITIVE_INFINITY
	let maxX = Number.NEGATIVE_INFINITY
	let maxY = Number.NEGATIVE_INFINITY
	for (const v of vertices) {
		minX = Math.min(minX, v.x)
		minY = Math.min(minY, v.y)
		maxX = Math.max(maxX, v.x)
		maxY = Math.max(maxY, v.y)
	}
	const d = Math.max(maxX - minX, maxY - minY) * 20
	const mx = (minX + maxX) / 2
	const my = (minY + maxY) / 2
	const n = vertices.length
	const pts: Vec[] = [
		...vertices,
		{ x: mx - d, y: my - d },
		{ x: mx + d, y: my - d },
		{ x: mx, y: my + d },
	]

	const circumcircle = (t: Triangle): Circumcircle => {
		const a = pts[t[0]]
		const b = pts[t[1]]
		const c = pts[t[2]]
		const dd = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y))
		if (Math.abs(dd) < 1e-12) {
			return { x: a.x, y: a.y, r2: Number.POSITIVE_INFINITY }
		}
		const a2 = a.x * a.x + a.y * a.y
		const b2 = b.x * b.x + b.y * b.y
		const c2 = c.x * c.x + c.y * c.y
		const x = (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / dd
		const y = (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / dd
		return { x, y, r2: (a.x - x) ** 2 + (a.y - y) ** 2 }
	}

	let triangles: { t: Triangle; c: Circumcircle }[] = [
		{ t: [n, n + 1, n + 2], c: circumcircle([n, n + 1, n + 2]) },
	]
	for (let i = 0; i < n; i++) {
		const v = pts[i]
		const kept: { t: Triangle; c: Circumcircle }[] = []
		const edges = new Map<string, [number, number]>()
		for (const tri of triangles) {
			if ((v.x - tri.c.x) ** 2 + (v.y - tri.c.y) ** 2 < tri.c.r2) {
				for (let k = 0; k < 3; k++) {
					const e1 = tri.t[k]
					const e2 = tri.t[(k + 1) % 3]
					const key = e1 < e2 ? `${e1},${e2}` : `${e2},${e1}`
					if (edges.has(key)) edges.delete(key)
					else edges.set(key, [e1, e2])
				}
			} else {
				kept.push(tri)
			}
		}
		for (const [e1, e2] of edges.values()) {
			const t: Triangle = [e1, e2, i]
			kept.push({ t, c: circumcircle(t) })
		}
		triangles = kept
	}
	return triangles
		.map((tri) => tri.t)
		.filter((t) => t[0] < n && t[1] < n && t[2] < n)
}

// Catmull-Rom point, same as Processing's curvePoint with curveTightness(0)
const curvePoint = (
	a: number,
	b: number,
	c: number,
	d: number,
	t: number,
): number => {
	const t2 = t * t
	const t3 = t2 * t
	return (
		0.5 *
		(2 * b +
			(-a + c) * t +
			(2 * a - 5 * b + 4 * c - d) * t2 +
			(-a + 3 * b - 3 * c + d) * t3)
	)
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D
	let mesh: p5.Graphics | null = null
	let points: Vec[] = []
	let wires = 0
	let cursor = 0
	let ax = 0
	let ay = 0
	// The Processing sketch was 960 x 960
	let unit = 1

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
		p.noiseSeed(seed)
		p.background(getRandomColor(p, colors))

		const span = p.min(p.width, p.height)
		unit = span / 960
		// 100 wires on a 960 x 960 canvas, same density on any aspect ratio
		wires = p.round((100 * p.width * p.height) / (span * span))
		points = []
		cursor = 0
		ax = 0
		ay = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	// Wires are drawn over several frames, then the mesh; the random state carries over
	p.draw = (): void => {
		if (cursor > wires) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		const start = performance.now()
		while (cursor < wires && performance.now() - start < FRAME_BUDGET) {
			step()
			cursor++
		}
		if (cursor === wires) {
			drawMesh()
			cursor++
		}
	}

	const step = (): void => {
		let x = p.random(p.width)
		let y = p.random(p.height)
		points.push({ x, y })

		const grid = 5 * unit
		x -= x % grid
		y -= y % grid

		p.random(p.width) // s, unused in the original
		p.random(1)

		// Angle walk of the original: only its random draws matter
		const ia = p.TAU
		let aa = ia
		for (;;) {
			const na = aa + (p.PI * p.floor(p.random(8))) / 16
			if (na > ia + p.TAU) break
			aa = na
		}

		wire(x, y, ax, ay)
		ax = x
		ay = y
	}

	const rgba = (col: p5.Color, alpha: number): string => {
		return `rgba(${p.red(col)},${p.green(col)},${p.blue(col)},${alpha / 255})`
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

	// Hanging string of beads from (x1, y1) to (x2, y2)
	const wire = (x1: number, y1: number, x2: number, y2: number): void => {
		const dy = p.abs(y1 - y2) + p.abs(x1 - x2) * 0.2
		const cx = (x1 + x2) * 0.5
		const cy = (y1 + y2) * 0.5 + dy * 0.5

		p.strokeWeight(unit)
		p.noStroke()
		const steps = p.max(1, p.floor((p.dist(x1, y1, cx, cy) / unit) * 3))

		const minSize = 2 * unit
		const maxSize = p.random(20, 90) * unit
		const os = p.random(0.1)

		for (let i = 0; i <= steps; i++) {
			const t = i / steps
			const x = curvePoint(x1, x1, cx, x2, t)
			const y = curvePoint(y1, y1, cy, y2, t)
			let s = p.map(t, 0, 1, 0.2, 0.5)
			s = p.map(p.cos(i * os), 0, 1, minSize * s, maxSize * s)
			p.noStroke()
			p.fill(getInterpolatedColor(p, colors, t * colors.length))
			p.ellipse(x, y, s, s)
			if (p.random(100) < 0.1) {
				p.stroke(getRandomColor(p, colors))
				p.noFill()
				p.ellipse(x, y, s * 20, s * 20)
			}
		}
		for (let i = 0; i <= steps; i++) {
			const t = i / steps
			const x = curvePoint(x1, cx, x2, x2, t)
			const y = curvePoint(y1, cy, y2, y2, t)
			let s = p.map(t, 0, 1, 0.5, 1)
			s = p.map(p.cos(i * os), 0, 1, minSize * s, maxSize * s)
			p.noStroke()
			p.fill(getInterpolatedColor(p, colors, t * colors.length))
			p.ellipse(x, y, s, s)
			if (p.random(100) < 0.1) {
				p.stroke(getRandomColor(p, colors))
				p.noFill()
				p.ellipse(x, y, s * 16, s * 16)
				p.noStroke()
				ring(x, y, s * 16, s * 24, getRandomColor(p, colors), 200, 0)
			}
		}
	}

	// Delaunay mesh of the wire ends with a faint white per-vertex glow
	const drawMesh = (): void => {
		const triangles = triangulate(points)
		if (!mesh) {
			mesh = p.createGraphics(p.width, p.height, p.WEBGL)
			mesh.pixelDensity(2)
		}
		const g = mesh
		g.clear()
		const gl = g.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)
		g.push()
		g.translate(-p.width / 2, -p.height / 2)
		g.stroke(0, 4)
		g.strokeWeight(unit)
		g.beginShape(p.TRIANGLES)
		for (const t of triangles) {
			for (const k of t) {
				g.fill(255, p.random(30))
				g.vertex(points[k].x, points[k].y)
			}
		}
		g.endShape()
		g.pop()
		p.image(g, 0, 0, p.width, p.height)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "candela",
	})
}

new p5(sketch)
