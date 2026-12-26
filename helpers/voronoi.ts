// Voronoi cells from a Delaunay triangulation: each cell is the polygon of the circumcenters
// of its point's triangles, in angular order around the point

import { type DelaunayPoint, triangulate } from "./delaunay.ts"

export type VoronoiCell = {
	index: number
	x: number
	y: number
	poly: Array<[number, number]>
}

// Cells of the first `inner` points (all of them by default). Points past `inner`, such as a
// ring far outside the frame, only close the cells of the inner ones: their own cells are
// open and left out. Cells with fewer than three corners are left out too.
export const voronoiCells = (
	points: readonly DelaunayPoint[],
	inner = points.length,
): VoronoiCell[] => {
	const triangles = triangulate(points)
	const centers: Array<[number, number]> = []
	const byPoint: number[][] = points.map(() => [])
	triangles.forEach((t, i) => {
		const a = points[t[0]]
		const b = points[t[1]]
		const c = points[t[2]]
		const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y))
		if (Math.abs(d) < 1e-9) {
			centers.push([(a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3])
		} else {
			const a2 = a.x * a.x + a.y * a.y
			const b2 = b.x * b.x + b.y * b.y
			const c2 = c.x * c.x + c.y * c.y
			centers.push([
				(a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d,
				(a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d,
			])
		}
		for (const k of t) byPoint[k].push(i)
	})
	const cells: VoronoiCell[] = []
	for (let i = 0; i < inner; i++) {
		const pt = points[i]
		const list = byPoint[i]
		if (list.length < 3) continue
		const poly = list
			.map((ti) => centers[ti])
			.sort(
				(u, v) =>
					Math.atan2(u[1] - pt.y, u[0] - pt.x) -
					Math.atan2(v[1] - pt.y, v[0] - pt.x),
			)
		cells.push({ index: i, x: pt.x, y: pt.y, poly })
	}
	return cells
}
