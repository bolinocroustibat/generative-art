export type Point = { x: number; y: number }
export type Triangle = { a: Point; b: Point; c: Point }

// Bowyer-Watson Delaunay triangulation, replacing the org.processing.wiki.triangulate library
export const triangulate = (points: Point[]): Triangle[] => {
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
