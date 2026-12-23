import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Point = { x: number; y: number }
type Triangle = { a: Point; b: Point; c: Point }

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
	const span = Math.max(maxX - minX, maxY - minY) * 20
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
		const ids = new Map<Point, number>()
		const idOf = (q: Point): number => {
			let id = ids.get(q)
			if (id === undefined) {
				id = ids.size
				ids.set(q, id)
			}
			return id
		}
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
	let ctx: CanvasRenderingContext2D

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)

		// The original was 960 x 960: distances follow the height
		const unit = p.height / 960

		const points: Point[] = []
		for (let i = 0; i < 2; i++) {
			points.push({
				x: p.width * 0.5 + p.height * p.random(-0.1, 0.1),
				y: p.height * p.random(0.4, 0.6),
			})
		}

		p.stroke(255, 30)
		p.strokeWeight(unit)
		const cs = p.cos(p.PI / 3)
		const sn = p.sin(p.PI / 3)
		for (let i = 0; i < 1000; i++) {
			const p1 = points[p.floor(p.random(points.length))]
			let p2 = points[p.floor(p.random(points.length))]
			while (p1 === p2) p2 = points[p.floor(p.random(points.length))]

			const cx = (p1.x + p2.x) * 0.5
			const cy = (p1.y + p2.y) * 0.5

			const dx = p2.x - p1.x
			const dy = p2.y - p1.y
			const p3 = { x: cs * dx - sn * dy + p1.x, y: sn * dx + cs * dy + p1.y }
			p.line(cx, cy, p3.x, p3.y)
			points.push(p3)
		}

		const minDist = 0.2 * unit
		for (let i = 0; i < points.length; i++) {
			const p1 = points[i]
			for (let j = i + 1; j < points.length; j++) {
				const p2 = points[j]
				if (p.dist(p1.x, p1.y, p2.x, p2.y) < minDist) {
					points.splice(j--, 1)
				}
			}
		}

		const triangles = triangulate(points)

		// Each triangle fades from transparent on its first edge to a gray at its third vertex
		ctx.strokeStyle = "rgba(255, 255, 255, 0.118)"
		ctx.lineWidth = unit
		for (const { a, b, c } of triangles) {
			const gray = p.random(255)
			const alpha = (p.random(200) * p.random(0.2, 1)) / 255
			const ex = b.x - a.x
			const ey = b.y - a.y
			const length2 = ex * ex + ey * ey
			const t =
				length2 > 0 ? ((c.x - a.x) * ex + (c.y - a.y) * ey) / length2 : 0
			const gradient = ctx.createLinearGradient(
				a.x + ex * t,
				a.y + ey * t,
				c.x,
				c.y,
			)
			gradient.addColorStop(0, `rgba(${gray}, ${gray}, ${gray}, 0)`)
			gradient.addColorStop(1, `rgba(${gray}, ${gray}, ${gray}, ${alpha})`)
			ctx.fillStyle = gradient
			ctx.beginPath()
			ctx.moveTo(a.x, a.y)
			ctx.lineTo(b.x, b.y)
			ctx.lineTo(c.x, c.y)
			ctx.closePath()
			ctx.fill()
			ctx.stroke()
		}

		p.noStroke()
		p.fill(255)
		for (const point of points) {
			p.ellipse(point.x, point.y, 3 * unit, 3 * unit)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "conecttions",
	})
}

new p5(sketch)
