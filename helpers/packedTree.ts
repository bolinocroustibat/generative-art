// Circle packing by rejection and the minimum spanning tree joining the circles

export type Disc = { x: number; y: number; s: number }

// Tries `tries` candidates from `candidate` and keeps each disc of diameter s that
// overlaps no kept disc (centers closer than the mean diameter); maxSize bounds s
export const packDiscs = (
	tries: number,
	maxSize: number,
	candidate: () => Disc,
): Disc[] => {
	const cell = Math.max(1, maxSize)
	const grid = new Map<string, Disc[]>()
	const discs: Disc[] = []
	for (let t = 0; t < tries; t++) {
		const d = candidate()
		const gx = Math.floor(d.x / cell)
		const gy = Math.floor(d.y / cell)
		let add = true
		for (let ox = -1; ox <= 1 && add; ox++) {
			for (let oy = -1; oy <= 1 && add; oy++) {
				const list = grid.get(`${gx + ox},${gy + oy}`)
				if (!list) continue
				for (const o of list) {
					if (Math.hypot(d.x - o.x, d.y - o.y) < (d.s + o.s) * 0.5) {
						add = false
						break
					}
				}
			}
		}
		if (add) {
			discs.push(d)
			const key = `${gx},${gy}`
			const list = grid.get(key)
			if (list) list.push(d)
			else grid.set(key, [d])
		}
	}
	return discs
}

// Grows a tree from the disc at index `start`, always adding the unreached disc
// closest to the tree; returns the edges in the order they are added
export const spanningTree = (
	discs: Disc[],
	start: number,
): Array<[Disc, Disc]> => {
	const n = discs.length
	const edges: Array<[Disc, Disc]> = []
	if (n === 0) return edges
	const best = new Float64Array(n).fill(Number.POSITIVE_INFINITY)
	const from = new Int32Array(n).fill(-1)
	const reached = new Uint8Array(n)
	let current = start
	reached[current] = 1
	for (let k = 1; k < n; k++) {
		const c = discs[current]
		let next = -1
		let record = Number.POSITIVE_INFINITY
		for (let j = 0; j < n; j++) {
			if (reached[j]) continue
			const o = discs[j]
			const d = Math.hypot(o.x - c.x, o.y - c.y)
			if (d < best[j]) {
				best[j] = d
				from[j] = current
			}
			if (best[j] < record) {
				record = best[j]
				next = j
			}
		}
		reached[next] = 1
		edges.push([discs[from[next]], discs[next]])
		current = next
	}
	return edges
}
