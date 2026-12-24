// Bowyer-Watson Delaunay triangulation.
// Points are inserted in order inside a super-triangle 20 times the size of their bounding
// box; triangles come out in the order they were made, which sketches rely on when they
// pick a random color per triangle.

export type DelaunayPoint = { x: number; y: number }
export type TriangleIndices = [number, number, number]

type Circumcircle = { x: number; y: number; r2: number }

// Triangles as indices into points
export const triangulate = (
	points: readonly DelaunayPoint[],
): TriangleIndices[] => {
	if (points.length < 3) return []
	let minX = Number.POSITIVE_INFINITY
	let minY = Number.POSITIVE_INFINITY
	let maxX = Number.NEGATIVE_INFINITY
	let maxY = Number.NEGATIVE_INFINITY
	for (const v of points) {
		minX = Math.min(minX, v.x)
		minY = Math.min(minY, v.y)
		maxX = Math.max(maxX, v.x)
		maxY = Math.max(maxY, v.y)
	}
	const d = Math.max(maxX - minX, maxY - minY) * 20
	const mx = (minX + maxX) / 2
	const my = (minY + maxY) / 2
	const n = points.length
	const pts: DelaunayPoint[] = [
		...points,
		{ x: mx - d, y: my - d },
		{ x: mx + d, y: my - d },
		{ x: mx, y: my + d },
	]

	const circumcircle = (t: TriangleIndices): Circumcircle => {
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

	let triangles: { t: TriangleIndices; c: Circumcircle }[] = [
		{ t: [n, n + 1, n + 2], c: circumcircle([n, n + 1, n + 2]) },
	]
	for (let i = 0; i < n; i++) {
		const v = pts[i]
		const kept: { t: TriangleIndices; c: Circumcircle }[] = []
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
			const t: TriangleIndices = [e1, e2, i]
			kept.push({ t, c: circumcircle(t) })
		}
		triangles = kept
	}
	return triangles
		.map((tri) => tri.t)
		.filter((t) => t[0] < n && t[1] < n && t[2] < n)
}

// Triangles as their three points
export const triangulatePoints = <T extends DelaunayPoint>(
	points: readonly T[],
): [T, T, T][] => {
	return triangulate(points).map(([a, b, c]) => [
		points[a],
		points[b],
		points[c],
	])
}
