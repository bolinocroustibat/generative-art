import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Vec = { x: number; y: number }

type Point = {
	ini: Vec
	tgt: Vec
	pos: Vec
	vel: Vec
	decay: number
}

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

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let points: Point[] = []
	let vertices: Vec[] = []
	let tris: Triangle[] = []
	// The Processing sketch was 960 x 540
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	p.draw = (): void => {
		if (colors.length === 0) return
		const ctx = p.drawingContext as CanvasRenderingContext2D
		p.background(250)
		p.randomSeed(seed)

		for (const point of points) update(point)

		const amp1 = p.random(1) * p.random(0.06, 0.1)
		const amp2 = amp1 * p.random(0.25)
		for (const t of tris) {
			const p1 = vertices[t[0]]
			const p2 = vertices[t[1]]
			const p3 = vertices[t[2]]
			const cen = {
				x: (p1.x + p2.x + p3.x) / 3,
				y: (p1.y + p2.y + p3.y) / 3,
			}
			const i1 = lerp(p1, cen, amp1)
			const i2 = lerp(p2, cen, amp1)
			const i3 = lerp(p3, cen, amp1)
			const c1 = lerp(lerp(p1, p2, 0.5), cen, amp2)
			const c2 = lerp(lerp(p2, p3, 0.5), cen, amp2)
			const c3 = lerp(lerp(p3, p1, 0.5), cen, amp2)

			// Palette color at p1 fading to white at p2 and p3
			const col = rcol()
			const foot = projectOnLine(p1, p2, p3)
			if (foot) {
				const gradient = ctx.createLinearGradient(p1.x, p1.y, foot.x, foot.y)
				gradient.addColorStop(0, col)
				gradient.addColorStop(1, "#FFFFFF")
				ctx.fillStyle = gradient
			} else {
				ctx.fillStyle = col
			}
			ctx.beginPath()
			ctx.moveTo(p1.x, p1.y)
			ctx.lineTo(p2.x, p2.y)
			ctx.lineTo(p3.x, p3.y)
			ctx.closePath()
			ctx.fill()

			// Black frame around a six pointed hole
			ctx.fillStyle = "#000000"
			ctx.beginPath()
			ctx.moveTo(p1.x, p1.y)
			ctx.lineTo(p2.x, p2.y)
			ctx.lineTo(p3.x, p3.y)
			ctx.closePath()
			ctx.moveTo(c3.x, c3.y)
			ctx.lineTo(i3.x, i3.y)
			ctx.lineTo(c2.x, c2.y)
			ctx.lineTo(i2.x, i2.y)
			ctx.lineTo(c1.x, c1.y)
			ctx.lineTo(i1.x, i1.y)
			ctx.closePath()
			ctx.fill("evenodd")
		}
	}

	p.mousePressed = (): void => {
		addPoint(p.mouseX, p.mouseY)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.height / 540

		points = []
		vertices = []

		const bb = 300 * unit
		const cc = p.max(3, p.floor(p.random(80, 500) * p.random(1)))
		for (let i = 0; i < cc; i++) {
			const v = {
				x: p.random(-bb, p.width + bb),
				y: p.random(-bb, p.height + bb),
			}
			points.push(createPoint(v))
			vertices.push(v)
		}
		tris = triangulate(vertices)
	}

	const addPoint = (x: number, y: number): void => {
		const v = { x, y }
		vertices.push(v)
		points.push(createPoint(v))
		tris = triangulate(vertices)
	}

	// The point moves its vertex: pos is the same object as the vertex
	const createPoint = (origin: Vec): Point => {
		return {
			ini: { ...origin },
			tgt: { ...origin },
			pos: origin,
			vel: { x: 0, y: 0 },
			decay: p.random(0.8, 0.9) * 0.8,
		}
	}

	// Spring toward the origin, pulled toward the mouse when close
	const update = (point: Point): void => {
		const { tgt, ini, pos, vel } = point
		tgt.x += (ini.x - tgt.x) * 0.04
		tgt.y += (ini.y - tgt.y) * 0.04
		const radius = 360 * unit
		const dist = p.dist(p.mouseX, p.mouseY, pos.x, pos.y)
		if (dist < radius) {
			const d = p.map(dist, 0, radius, 0.4, 0) ** 1.6
			tgt.x += (p.mouseX - tgt.x) * d
			tgt.y += (p.mouseY - tgt.y) * d
		}
		vel.x += (tgt.x - pos.x) * 0.025
		vel.y += (tgt.y - pos.y) * 0.025
		pos.x += vel.x
		pos.y += vel.y
		vel.x *= point.decay
		vel.y *= point.decay
	}

	const lerp = (a: Vec, b: Vec, t: number): Vec => {
		return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
	}

	// Closest point to a on the line through b and c
	const projectOnLine = (a: Vec, b: Vec, c: Vec): Vec | null => {
		const dx = c.x - b.x
		const dy = c.y - b.y
		const len2 = dx * dx + dy * dy
		if (len2 < 1e-9) return null
		const t = ((a.x - b.x) * dx + (a.y - b.y) * dy) / len2
		const foot = { x: b.x + dx * t, y: b.y + dy * t }
		if ((foot.x - a.x) ** 2 + (foot.y - a.y) ** 2 < 1e-9) return null
		return foot
	}

	const rcol = (): string => {
		return colors[p.floor(p.random(colors.length))]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "araniaaas",
	})
}

new p5(sketch)
