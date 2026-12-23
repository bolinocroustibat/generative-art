import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Point = { x: number; y: number }
type Triangle = [Point, Point, Point]

const circumcircle = (t: Triangle): { x: number; y: number; r2: number } => {
	const [a, b, c] = t
	const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y))
	const a2 = a.x * a.x + a.y * a.y
	const b2 = b.x * b.x + b.y * b.y
	const c2 = c.x * c.x + c.y * c.y
	const x = (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d
	const y = (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d
	return { x, y, r2: (a.x - x) ** 2 + (a.y - y) ** 2 }
}

// Bowyer-Watson Delaunay triangulation (the original used Florian Jenett's Triangulate)
const triangulate = (points: Point[]): Triangle[] => {
	let minX = Number.POSITIVE_INFINITY
	let minY = Number.POSITIVE_INFINITY
	let maxX = Number.NEGATIVE_INFINITY
	let maxY = Number.NEGATIVE_INFINITY
	for (const pt of points) {
		minX = Math.min(minX, pt.x)
		minY = Math.min(minY, pt.y)
		maxX = Math.max(maxX, pt.x)
		maxY = Math.max(maxY, pt.y)
	}
	const dmax = Math.max(maxX - minX, maxY - minY) * 20
	const mx = (minX + maxX) / 2
	const my = (minY + maxY) / 2
	const corners: Point[] = [
		{ x: mx - dmax, y: my - dmax },
		{ x: mx + dmax, y: my - dmax },
		{ x: mx, y: my + dmax },
	]
	let triangles: Triangle[] = [[corners[0], corners[1], corners[2]]]
	for (const pt of points) {
		const bad: Triangle[] = []
		const good: Triangle[] = []
		for (const t of triangles) {
			const c = circumcircle(t)
			if ((pt.x - c.x) ** 2 + (pt.y - c.y) ** 2 <= c.r2) bad.push(t)
			else good.push(t)
		}
		const edges: [Point, Point][] = []
		for (const t of bad) {
			for (let k = 0; k < 3; k++) {
				const e: [Point, Point] = [t[k], t[(k + 1) % 3]]
				const shared = bad.some(
					(o) => o !== t && o.includes(e[0]) && o.includes(e[1]),
				)
				if (!shared) edges.push(e)
			}
		}
		triangles = good
		for (const [a, b] of edges) triangles.push([a, b, pt])
	}
	return triangles.filter((t) => !t.some((v) => corners.includes(v)))
}

// The original is P3D with the default camera: WEBGL keeps the per-vertex color blend,
// drawn in Processing's pixel coordinates
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (value: number): p5.Color => {
		const v = value % colors.length
		const c1 = p.color(colors[p.floor(v % colors.length)])
		const c2 = p.color(colors[p.floor((v + 1) % colors.length)])
		return p.lerpColor(c1, c2, v % 1)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(getColor(p.random(colors.length * 2)))
		p.push()
		p.translate(-p.width / 2, -p.height / 2)

		const points: Point[] = []
		const dd = -p.random(0.2, 0.4)
		const cc = 4 + p.floor(p.random(100) * p.random(1))
		for (let i = 0; i < cc; i++) {
			points.push({
				x: p.random(-p.width * dd, p.width * (1 + dd)),
				y: p.random(-p.height * dd, p.height * (1 + dd)),
			})
		}
		points.sort((a, b) => a.x - b.x)

		for (const t of triangulate(points)) {
			// Unused stroke pick, kept for the random sequence
			getColor(p.random(colors.length))
			const c = circumcircle(t)
			circle(c.x, c.y, Math.sqrt(c.r2) * 2)
		}
		p.pop()
	}

	// A ring whose width swells and shrinks once around, sweeping through the palette
	const circle = (x: number, y: number, s: number): void => {
		const r = s * 0.5
		const res = 180
		const da = p.TWO_PI / res
		p.noStroke()
		const ang = p.random(p.TWO_PI)
		const cs = p.floor(p.random(1, 4))
		const mr1 = p.random(0.4) * p.random(1)
		const mr2 = p.random(0.4)
		for (let i = 0; i < res; i++) {
			const a1 = ang + i * da
			const a2 = ang + (i + 1) * da
			const r1 =
				p.map(p.cos(p.map(i, 0, res - 1, 0, p.TWO_PI)), -1, 1, mr1, mr2) * r
			const r2 =
				p.map(p.cos(p.map(i + 1, 0, res - 1, 0, p.TWO_PI)), -1, 1, mr1, mr2) * r
			const c1 = getColor(p.map(i, 0, res, 0, colors.length * cs))
			const c2 = getColor(p.map(i + 1, 0, res, 0, colors.length * cs))
			p.beginShape()
			p.fill(c1)
			p.vertex(x + p.cos(a1) * (r + r1), y + p.sin(a1) * (r + r1))
			p.vertex(x + p.cos(a1) * (r - r1), y + p.sin(a1) * (r - r1))
			p.fill(c2)
			p.vertex(x + p.cos(a2) * (r - r2), y + p.sin(a2) * (r - r2))
			p.vertex(x + p.cos(a2) * (r + r2), y + p.sin(a2) * (r + r2))
			p.endShape(p.CLOSE)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "triangulargradient",
	})
}

new p5(sketch)
