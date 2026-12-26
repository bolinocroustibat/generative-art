import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
	triangulate,
} from "../../helpers/index.ts"
import { type Disc, packDiscs, spanningTree } from "../../helpers/packedTree.ts"
import { paletteToRgb, type Rgb } from "../../helpers/paletteGradient.ts"

// Celtic knotwork woven on a planar graph, after Mercat's method. Each picture draws its own
// graph: the Delaunay graph of packed discs (pruned of its long edges, inside a disc, a ring,
// a blob, a band, a panel or a few clusters), a spanning tree of the discs with some loops
// added back, a square, triangular or honeycomb lattice warped by noise, a polar web of rings
// and spokes, or the sides of a quadtree cut on a grid; sometimes only a random tree of the
// graph and some of its other edges remain, and of two edges closer than a narrow angle the
// longer one goes. The midpoint of every edge becomes a crossing, passed diagonally; between
// two crossings the strand follows a cubic Bezier curve, turning round the vertex through
// extra points where the corner is wide, so the strands go round the faces of the graph.
// Some edges are walls (at random, in noise regions, along a random tree, or along one
// direction): the strand runs along the wall instead of crossing it, which cuts the knot into
// more pieces. Ribbons are as wide as a share of the local edge length; the crossing rule
// (the strand from the left of one end to the right of the other passes over) makes the
// weave alternate. Each ribbon is cut at its under-crossings, and the over strand is drawn
// again across each crossing with a dark outline, an optional gap and a soft shadow on the
// strand below. Strands are colored per knot component, by size, per region, per piece
// between two under-crossings, or all alike; they are flat, split by a dark line, doubled,
// or shaded as tubes, over light, dark or tinted grained paper, sometimes with dots in the
// holes round the vertices or the graph drawn faintly beneath.

type Vertex = { x: number; y: number; edges: number[] }
type Edge = { a: number; b: number; wall: boolean; len: number }
type Corner = {
	x: number
	y: number
	a0: number
	theta: number
	l0: number
	l1: number
}
type Control = {
	x: number
	y: number
	tx: number
	ty: number
	w: number
	crossing: number
	over: boolean
}
type Passage = { idx: number; crossing: number; over: boolean }
type Strand = {
	xs: number[]
	ys: number[]
	ws: number[]
	nx: number[]
	ny: number[]
	cum: number[]
	total: number
	passes: Passage[]
	color: Rgb
	cx: number
	cy: number
}
type Layer = {
	color: (strand: Strand, chunk: number) => Rgb
	half: (w: number) => number
	off: (w: number, nx: number, ny: number) => number
	extra: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		context = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11
	const css = (c: Rgb, a = 1): string =>
		`rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`
	const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
		a[0] + (b[0] - a[0]) * t,
		a[1] + (b[1] - a[1]) * t,
		a[2] + (b[2] - a[2]) * t,
	]
	const WHITE: Rgb = [255, 255, 255]
	const BLACK: Rgb = [0, 0, 0]
	const TAU = Math.PI * 2

	const pick = <T>(list: readonly T[]): T =>
		list[p.floor(p.random(list.length))]
	const weighted = <T>(list: ReadonlyArray<[T, number]>): T => {
		let total = 0
		for (const [, wgt] of list) total += wgt
		let r = p.random(total)
		for (const [item, wgt] of list) {
			r -= wgt
			if (r <= 0) return item
		}
		return list[list.length - 1][0]
	}

	// Graph builders. Each returns vertices and edges as index pairs

	type Graph = { xs: number[]; ys: number[]; pairs: Array<[number, number]> }

	const regionTest = (
		w: number,
		h: number,
		unit: number,
		full: number,
	): ((x: number, y: number) => boolean) => {
		const mode = weighted<string>([
			["full", full],
			["panel", 2],
			["disc", 2],
			["ring", 1.5],
			["blob", 2],
			["clusters", 2],
			["band", 1.2],
		])
		const cx = w / 2 + p.random(-0.15, 0.15) * w
		const cy = h / 2 + p.random(-0.1, 0.1) * h
		const m = Math.min(w, h)
		if (mode === "full") return () => true
		if (mode === "panel") {
			const mx = p.random(0.04, 0.14) * m
			const my = p.random(0.04, 0.14) * m
			return (x, y) => x > mx && x < w - mx && y > my && y < h - my
		}
		if (mode === "disc") {
			const r = p.random(0.36, 0.62) * m
			return (x, y) => Math.hypot(x - cx, y - cy) < r
		}
		if (mode === "ring") {
			const r = p.random(0.4, 0.75) * m
			const r0 = r * p.random(0.3, 0.6)
			return (x, y) => {
				const d = Math.hypot(x - cx, y - cy)
				return d < r && d > r0
			}
		}
		if (mode === "blob") {
			const r = p.random(0.35, 0.55) * m
			const nx = p.random(1000)
			const amp = p.random(0.25, 0.6)
			const freq = p.random(0.8, 2)
			return (x, y) => {
				const a = Math.atan2(y - cy, x - cx)
				const n = simplexNoise(
					nx + Math.cos(a) * freq,
					nx + Math.sin(a) * freq + (Math.hypot(x - cx, y - cy) / m) * 0.6,
				)
				return Math.hypot(x - cx, y - cy) < r * (1 + amp * n)
			}
		}
		if (mode === "band") {
			const a = p.random(TAU)
			const ca = Math.cos(a)
			const sa = Math.sin(a)
			const half = p.random(0.18, 0.34) * m
			const nx = p.random(1000)
			const wave = p.random(0, 0.25) * m
			return (x, y) => {
				const along = (x - w / 2) * ca + (y - h / 2) * sa
				const across = -(x - w / 2) * sa + (y - h / 2) * ca
				return (
					Math.abs(
						across - wave * simplexNoise(nx, (along / m) * 1.5) - (cy - h / 2),
					) < half
				)
			}
		}
		// Clusters: a few separate discs
		const discs: Array<[number, number, number]> = []
		const count = p.floor(p.random(2, 6))
		for (let t = 0; t < 400 && discs.length < count; t++) {
			const r = p.random(0.14, 0.34) * m
			const x = p.random(r * 0.6, w - r * 0.6)
			const y = p.random(r * 0.6, h - r * 0.6)
			if (
				discs.every(
					([ox, oy, or]) => Math.hypot(x - ox, y - oy) > r + or + 30 * unit,
				)
			) {
				discs.push([x, y, r])
			}
		}
		return (x, y) => discs.some(([ox, oy, r]) => Math.hypot(x - ox, y - oy) < r)
	}

	const packedPoints = (
		w: number,
		h: number,
		unit: number,
		inside: (x: number, y: number) => boolean,
	): { discs: Disc[]; maxS: number } => {
		const sx = p.random(1000)
		const sy = p.random(1000)
		const det = p.random(0.0008, 0.003) / unit
		const minS = p.random(42, 80) * unit
		const maxS =
			minS *
			weighted([
				[1, 1],
				[p.random(1.3, 2.2), 2],
				[p.random(2.2, 2.8), 0.7],
			])
		const margin = maxS * 0.5
		const discs = packDiscs(30000, maxS, () => {
			let x = 0
			let y = 0
			for (let t = 0; t < 50; t++) {
				x = p.random(-margin, w + margin)
				y = p.random(-margin, h + margin)
				if (inside(x, y)) break
			}
			const n = simplexNoise(sx + x * det, sy + y * det) * 0.5 + 0.5
			const s = inside(x, y) ? minS + (maxS - minS) * n ** 1.3 : 1e6
			return { x, y, s }
		})
		return { discs: discs.filter((d) => d.s < 1e5), maxS }
	}

	const delaunayGraph = (
		w: number,
		h: number,
		unit: number,
		tree: boolean,
	): Graph => {
		const inside = regionTest(w, h, unit, 0.5)
		const { discs } = packedPoints(w, h, unit, inside)
		const xs = discs.map((d) => d.x)
		const ys = discs.map((d) => d.y)
		const keyOf = (a: number, b: number): string =>
			a < b ? `${a},${b}` : `${b},${a}`
		const pruneK = p.random(1.35, 1.8)
		const candidates = new Map<string, [number, number]>()
		for (const [a, b, c] of triangulate(discs)) {
			for (const [i, j] of [
				[a, b],
				[b, c],
				[c, a],
			]) {
				const di = discs[i]
				const dj = discs[j]
				const len = Math.hypot(di.x - dj.x, di.y - dj.y)
				if (len > pruneK * (di.s + dj.s) * 0.5) continue
				if (!inside((di.x + dj.x) / 2, (di.y + dj.y) / 2)) continue
				candidates.set(keyOf(i, j), [i, j])
			}
		}
		if (!tree) {
			const drop = p.random(1) < 0.4 ? p.random(0.05, 0.3) : 0
			const pairs = [...candidates.values()].filter(() => p.random(1) >= drop)
			return { xs, ys, pairs }
		}
		// A spanning tree of the discs, keeping only its edges that the pruned graph has,
		// then some of the other edges back as loops
		const index = new Map<Disc, number>()
		discs.forEach((d, k) => {
			index.set(d, k)
		})
		const kept = new Map<string, [number, number]>()
		if (discs.length > 1) {
			for (const [da, db] of spanningTree(
				discs,
				p.floor(p.random(discs.length)),
			)) {
				const i = index.get(da) ?? 0
				const j = index.get(db) ?? 0
				const key = keyOf(i, j)
				if (candidates.has(key)) kept.set(key, [i, j])
			}
		}
		const loops = p.random(0.15, 0.55)
		for (const [key, pair] of candidates) {
			if (!kept.has(key) && p.random(1) < loops) kept.set(key, pair)
		}
		return { xs, ys, pairs: [...kept.values()] }
	}

	const latticeGraph = (w: number, h: number, unit: number): Graph => {
		const kind = weighted<string>([
			["square", 3],
			["triangle", 1.5],
			["honeycomb", 1.5],
		])
		const inside = p.random(1) < 0.55 ? () => true : regionTest(w, h, unit, 0)
		const s = p.random(kind === "triangle" ? 70 : 45, 120) * unit
		const rot =
			kind === "square"
				? pick([0, Math.PI / 4, p.random(TAU)])
				: p.random(1) < 0.5
					? 0
					: p.random(TAU)
		const a1: [number, number] = [Math.cos(rot) * s, Math.sin(rot) * s]
		const a2: [number, number] =
			kind === "square"
				? [-Math.sin(rot) * s, Math.cos(rot) * s]
				: [Math.cos(rot + Math.PI / 3) * s, Math.sin(rot + Math.PI / 3) * s]
		const warp = p.random(1) < 0.6 ? p.random(0.1, 0.45) * s : 0
		const wd = p.random(0.0008, 0.002) / unit
		const nx = p.random(1000)
		const n = Math.ceil(Math.hypot(w, h) / s) + 4
		const ids = new Map<string, number>()
		const xs: number[] = []
		const ys: number[] = []
		const ox = w / 2 + p.random(-0.5, 0.5) * s
		const oy = h / 2 + p.random(-0.5, 0.5) * s
		for (let i = -n; i <= n; i++) {
			for (let j = -n; j <= n; j++) {
				if (kind === "honeycomb" && (((i - j) % 3) + 3) % 3 === 0) continue
				let x = ox + i * a1[0] + j * a2[0]
				let y = oy + i * a1[1] + j * a2[1]
				if (x < -s || x > w + s || y < -s || y > h + s) continue
				if (warp > 0) {
					const dx = simplexNoise(nx + x * wd, nx + y * wd)
					const dy = simplexNoise(nx + 50 + x * wd, nx - 50 + y * wd)
					x += dx * warp
					y += dy * warp
				}
				if (!inside(x, y)) continue
				ids.set(`${i},${j}`, xs.length)
				xs.push(x)
				ys.push(y)
			}
		}
		const steps: Array<[number, number]> =
			kind === "square"
				? [
						[1, 0],
						[0, 1],
					]
				: [
						[1, 0],
						[0, 1],
						[1, -1],
					]
		const drop = p.random(1) < 0.35 ? p.random(0.04, 0.2) : 0
		const pairs: Array<[number, number]> = []
		for (const [key, id] of ids) {
			const [i, j] = key.split(",").map(Number)
			for (const [di, dj] of steps) {
				const other = ids.get(`${i + di},${j + dj}`)
				if (other !== undefined && p.random(1) >= drop) pairs.push([id, other])
			}
		}
		return { xs, ys, pairs }
	}

	const polarGraph = (w: number, h: number, unit: number): Graph => {
		const cx = pick([w / 2, p.random(0.2, 0.8) * w, p.random(-0.1, 1.1) * w])
		const cy = pick([h / 2, p.random(0.2, 0.8) * h, p.random(-0.1, 1.1) * h])
		const dr = p.random(50, 110) * unit
		const n0 = pick([5, 6, 7, 8, 9, 10, 12])
		const rot = p.random(TAU)
		const twist = p.random(1) < 0.4 ? p.random(-0.25, 0.25) : 0
		const far = Math.max(
			Math.hypot(cx, cy),
			Math.hypot(w - cx, cy),
			Math.hypot(cx, h - cy),
			Math.hypot(w - cx, h - cy),
		)
		const rings = Math.ceil(far / dr) + 1
		const xs: number[] = [cx]
		const ys: number[] = [cy]
		const ringIds: number[][] = [[0]]
		const counts: number[] = [1]
		for (let k = 1; k <= rings; k++) {
			const r = k * dr
			const m = Math.max(0, Math.floor(Math.log2((TAU * r) / (dr * 1.1 * n0))))
			const count = n0 * 2 ** m
			counts.push(count)
			const row: number[] = []
			for (let j = 0; j < count; j++) {
				const a = rot + (TAU * j) / count + twist * k
				const x = cx + Math.cos(a) * r
				const y = cy + Math.sin(a) * r
				if (x < -dr || x > w + dr || y < -dr || y > h + dr) {
					row.push(-1)
					continue
				}
				row.push(xs.length)
				xs.push(x)
				ys.push(y)
			}
			ringIds.push(row)
		}
		const pairs: Array<[number, number]> = []
		const drop = p.random(1) < 0.4 ? p.random(0.05, 0.2) : 0
		const add = (a: number, b: number): void => {
			if (a >= 0 && b >= 0 && p.random(1) >= drop) pairs.push([a, b])
		}
		for (let k = 1; k <= rings; k++) {
			const row = ringIds[k]
			for (let j = 0; j < row.length; j++) {
				add(row[j], row[(j + 1) % row.length])
				if (k === 1) add(0, row[j])
				else {
					const ratio = counts[k] / counts[k - 1]
					if (j % ratio === 0) add(ringIds[k - 1][j / ratio], row[j])
				}
			}
		}
		return { xs, ys, pairs }
	}

	const quadtreeGraph = (w: number, h: number, unit: number): Graph => {
		const g = p.random(36, 70) * unit
		const margin = p.random(1) < 0.5 ? 0 : p.floor(p.random(1, 3))
		const cols = Math.floor(w / g) - margin * 2
		const rows = Math.floor(h / g) - margin * 2
		const ox = (w - cols * g) / 2
		const oy = (h - rows * g) / 2
		const nx = p.random(1000)
		const det = p.random(0.05, 0.15)
		const rects: Array<[number, number, number, number]> = []
		const split = (
			x: number,
			y: number,
			rw: number,
			rh: number,
			depth: number,
		): void => {
			const n =
				simplexNoise(nx + (x + rw / 2) * det, nx + (y + rh / 2) * det) * 0.5 +
				0.5
			const chance = depth < 3 ? 1 : 0.35 + n * 0.7 - depth * 0.03
			if (
				(rw >= 2 || rh >= 2) &&
				(rw * rh > 2 || p.random(1) < 0.3) &&
				p.random(1) < chance
			) {
				const vertical = rw > rh ? true : rh > rw ? false : p.random(1) < 0.5
				if (vertical && rw >= 2) {
					const c = 1 + p.floor(p.random(rw - 1))
					split(x, y, c, rh, depth + 1)
					split(x + c, y, rw - c, rh, depth + 1)
					return
				}
				if (rh >= 2) {
					const c = 1 + p.floor(p.random(rh - 1))
					split(x, y, rw, c, depth + 1)
					split(x, y + c, rw, rh - c, depth + 1)
					return
				}
			}
			rects.push([x, y, rw, rh])
		}
		split(0, 0, cols, rows, 0)
		const ids = new Map<string, number>()
		const xs: number[] = []
		const ys: number[] = []
		const id = (i: number, j: number): number => {
			const key = `${i},${j}`
			let v = ids.get(key)
			if (v === undefined) {
				v = xs.length
				ids.set(key, v)
				xs.push(ox + i * g)
				ys.push(oy + j * g)
			}
			return v
		}
		for (const [x, y, rw, rh] of rects) {
			id(x, y)
			id(x + rw, y)
			id(x, y + rh)
			id(x + rw, y + rh)
		}
		const pairs = new Map<string, [number, number]>()
		const side = (i0: number, j0: number, i1: number, j1: number): void => {
			let prev = -1
			const len = Math.max(i1 - i0, j1 - j0)
			for (let t = 0; t <= len; t++) {
				const i = i0 + (i1 > i0 ? t : 0)
				const j = j0 + (j1 > j0 ? t : 0)
				const v = id(i, j)
				if (prev >= 0)
					pairs.set(prev < v ? `${prev},${v}` : `${v},${prev}`, [prev, v])
				prev = v
			}
		}
		for (const [x, y, rw, rh] of rects) {
			side(x, y, x + rw, y)
			side(x, y + rh, x + rw, y + rh)
			side(x, y, x, y + rh)
			side(x + rw, y, x + rw, y + rh)
		}
		return { xs, ys, pairs: [...pairs.values()] }
	}

	const grainTile = (): HTMLCanvasElement => {
		const size = 256
		const tile = document.createElement("canvas")
		tile.width = size
		tile.height = size
		const g = tile.getContext("2d")
		if (!g) return tile
		const image = g.createImageData(size, size)
		for (let k = 0; k < size * size; k++) {
			const v = 128 + (p.random(1) - 0.5) * 90
			image.data[k * 4] = v
			image.data[k * 4 + 1] = v
			image.data[k * 4 + 2] = v
			image.data[k * 4 + 3] = 255
		}
		g.putImageData(image, 0, 0)
		return tile
	}

	const generate = (): void => {
		p.randomSeed(seed)
		const w = p.width
		const h = p.height
		const unit = Math.min(w, h) / 960
		const dpr = p.pixelDensity()

		// Colors
		const sorted = paletteToRgb(p, colors).sort(
			(a, b) => luminance(a) - luminance(b),
		)
		const darkest = sorted[0]
		const lightest = sorted[sorted.length - 1]
		const ground = weighted<string>([
			["light", 6],
			["dark", 3],
			["tint", 1],
		])
		let paper: Rgb
		let ink: Rgb
		let pool: Rgb[]
		if (ground === "light") {
			paper = mix(lightest, WHITE, p.random(0.15, 0.5))
			ink = mix(darkest, BLACK, 0.6)
			pool = sorted.length > 3 ? sorted.slice(0, -1) : sorted
		} else if (ground === "dark") {
			paper = mix(darkest, BLACK, p.random(0.3, 0.6))
			ink = mix(darkest, BLACK, 0.85)
			pool = sorted.length > 3 ? sorted.slice(1) : sorted
		} else {
			const mid = sorted[Math.floor(sorted.length / 2)]
			paper = mix(mid, lightest, p.random(0.3, 0.6))
			ink = mix(darkest, BLACK, 0.6)
			pool = sorted.filter((c) => c !== mid)
		}
		if (pool.length === 0) pool = sorted
		// Strands must stand out from the paper: drop the colors closest to it
		const contrast = pool.filter(
			(c) => Math.abs(luminance(c) - luminance(paper)) > 45,
		)
		if (contrast.length >= 2) pool = contrast
		pool = [...pool].sort(() => p.random(-1, 1))

		// Graph
		const kind = weighted<string>([
			["delaunay", 2.5],
			["tree", 1.2],
			["lattice", 3],
			["polar", 1.6],
			["quadtree", 2],
		])
		const graph =
			kind === "delaunay"
				? delaunayGraph(w, h, unit, false)
				: kind === "tree"
					? delaunayGraph(w, h, unit, true)
					: kind === "lattice"
						? latticeGraph(w, h, unit)
						: kind === "polar"
							? polarGraph(w, h, unit)
							: quadtreeGraph(w, h, unit)
		// Sometimes only a random tree of the graph and some of its other edges remain:
		// long branches and loose loops instead of an even mesh
		if (kind !== "tree" && kind !== "quadtree" && p.random(1) < 0.15) {
			const links: number[][] = graph.xs.map(() => [])
			graph.pairs.forEach(([a, b], k) => {
				links[a].push(k)
				links[b].push(k)
			})
			const reached = new Uint8Array(graph.xs.length)
			const keep = new Uint8Array(graph.pairs.length)
			const loops = p.random(0.35, 0.65)
			for (let s = 0; s < graph.xs.length; s++) {
				if (reached[s] || links[s].length === 0) continue
				reached[s] = 1
				const frontier = [s]
				while (frontier.length > 0) {
					const k = p.floor(p.random(frontier.length))
					const v = frontier[k]
					const open = links[v].filter((e) => {
						const [a, b] = graph.pairs[e]
						return !reached[a === v ? b : a]
					})
					if (open.length === 0) {
						frontier.splice(k, 1)
						continue
					}
					const e = pick(open)
					const [a, b] = graph.pairs[e]
					const o = a === v ? b : a
					reached[o] = 1
					keep[e] = 1
					frontier.push(o)
				}
			}
			graph.pairs = graph.pairs.filter((_, k) => keep[k] || p.random(1) < loops)
		}
		const vertices: Vertex[] = graph.xs.map((x, k) => ({
			x,
			y: graph.ys[k],
			edges: [],
		}))
		// Narrow corners squeeze the strands: of two edges closer than minAngle around a
		// vertex, the longer one goes
		const pairs = graph.pairs.filter(([a, b]) => a !== b)
		const removed = new Uint8Array(pairs.length)
		const pairLen = pairs.map(([a, b]) =>
			Math.hypot(vertices[a].x - vertices[b].x, vertices[a].y - vertices[b].y),
		)
		const around: number[][] = vertices.map(() => [])
		pairs.forEach(([a, b], k) => {
			if (pairLen[k] < 1) {
				removed[k] = 1
				return
			}
			around[a].push(k)
			around[b].push(k)
		})
		const minAngle = 0.5
		for (let pass = 0; pass < 12; pass++) {
			let changed = false
			around.forEach((list, vi) => {
				const live = list.filter((k) => !removed[k])
				if (live.length < 2) return
				const v = vertices[vi]
				const angles = live.map((k) => {
					const [a, b] = pairs[k]
					const o = vertices[a === vi ? b : a]
					return Math.atan2(o.y - v.y, o.x - v.x)
				})
				const order = live
					.map((_, t) => t)
					.sort((s, t) => angles[s] - angles[t])
				for (let t = 0; t < order.length; t++) {
					const i0 = order[t]
					const i1 = order[(t + 1) % order.length]
					let d = angles[i1] - angles[i0]
					if (d < 0) d += TAU
					if (d < minAngle) {
						const k0 = live[i0]
						const k1 = live[i1]
						removed[pairLen[k0] > pairLen[k1] ? k0 : k1] = 1
						changed = true
						return
					}
				}
			})
			if (!changed) break
		}
		const edges: Edge[] = []
		pairs.forEach(([a, b], k) => {
			if (removed[k]) return
			vertices[a].edges.push(edges.length)
			vertices[b].edges.push(edges.length)
			edges.push({ a, b, wall: false, len: pairLen[k] })
		})

		// Walls
		const wallMode = weighted<string>([
			["none", 2],
			["random", 2],
			["noise", 2],
			["tree", 1.5],
			["direction", 1],
		])
		if (wallMode === "random") {
			const share = p.random(0.08, 0.4)
			for (const e of edges) e.wall = p.random(1) < share
		} else if (wallMode === "noise") {
			const nx = p.random(1000)
			const det = p.random(0.002, 0.006) / unit
			const level = p.random(-0.2, 0.4)
			const share = p.random(0.5, 1)
			for (const e of edges) {
				const x = (vertices[e.a].x + vertices[e.b].x) / 2
				const y = (vertices[e.a].y + vertices[e.b].y) / 2
				e.wall =
					simplexNoise(nx + x * det, nx + y * det) > level &&
					p.random(1) < share
			}
		} else if (wallMode === "tree") {
			// A random tree grown through the graph: its edges become walls, a maze
			const reached = new Uint8Array(vertices.length)
			const frontier: number[] = []
			const keep = p.random(0.5, 1)
			const startCount = p.floor(p.random(1, 5))
			for (let k = 0; k < startCount && vertices.length > 0; k++) {
				const s = p.floor(p.random(vertices.length))
				reached[s] = 1
				frontier.push(s)
			}
			while (frontier.length > 0) {
				const k = p.floor(p.random(frontier.length))
				const v = frontier[k]
				const open = vertices[v].edges.filter((ei) => {
					const e = edges[ei]
					return !reached[e.a === v ? e.b : e.a]
				})
				if (open.length === 0) {
					frontier.splice(k, 1)
					continue
				}
				const ei = pick(open)
				const e = edges[ei]
				const o = e.a === v ? e.b : e.a
				reached[o] = 1
				frontier.push(o)
				if (p.random(1) < keep) e.wall = true
			}
		} else if (wallMode === "direction") {
			const a = p.random(Math.PI)
			const tol = p.random(0.15, 0.6)
			const share = p.random(0.6, 1)
			for (const e of edges) {
				const ea = Math.atan2(
					vertices[e.b].y - vertices[e.a].y,
					vertices[e.b].x - vertices[e.a].x,
				)
				let d = Math.abs(((ea - a) % Math.PI) + Math.PI) % Math.PI
				d = Math.min(d, Math.PI - d)
				e.wall = d < tol && p.random(1) < share
			}
		}

		// Corners: each vertex's edges in angle order; the corner between two neighbours
		// links the + port of the first to the - port of the second. Port = edge * 4 +
		// end * 2 + side, side 0 being the left of the edge seen from a to b
		const rf = p.random(0.6, 0.85)
		const corners: Corner[] = []
		const cornerOf = new Int32Array(edges.length * 4).fill(-1)
		const cornerMate = new Int32Array(edges.length * 4).fill(-1)
		const cornerForward = new Uint8Array(edges.length * 4)
		vertices.forEach((v, vi) => {
			const k = v.edges.length
			if (k === 0) return
			const angles = v.edges.map((ei) => {
				const e = edges[ei]
				const o = vertices[e.a === vi ? e.b : e.a]
				return Math.atan2(o.y - v.y, o.x - v.x)
			})
			const order = v.edges
				.map((_, t) => t)
				.sort((s, t) => angles[s] - angles[t])
			for (let t = 0; t < k; t++) {
				const i0 = order[t]
				const i1 = order[(t + 1) % k]
				const e0 = v.edges[i0]
				const e1 = v.edges[i1]
				const end0 = edges[e0].a === vi ? 0 : 1
				const end1 = edges[e1].a === vi ? 0 : 1
				// The + side seen from an end: left at a, right at b
				const plus = e0 * 4 + end0 * 2 + (end0 === 0 ? 0 : 1)
				const minus = e1 * 4 + end1 * 2 + (end1 === 0 ? 1 : 0)
				let theta = k === 1 ? TAU : angles[i1] - angles[i0]
				if (theta <= 0) theta += TAU
				const c = corners.length
				corners.push({
					x: v.x,
					y: v.y,
					a0: angles[i0],
					theta,
					l0: edges[e0].len,
					l1: edges[e1].len,
				})
				cornerOf[plus] = c
				cornerOf[minus] = c
				cornerMate[plus] = minus
				cornerMate[minus] = plus
				cornerForward[plus] = 1
				cornerForward[minus] = 0
			}
		})

		// Ribbon width as a share of the local edge length: narrower on dense graphs,
		// where the strands round each face run closer together
		let degree = 0
		let used = 0
		for (const v of vertices) {
			if (v.edges.length === 0) continue
			degree += v.edges.length
			used++
		}
		degree /= Math.max(1, used)
		const wf =
			kind === "delaunay"
				? p.random(0.07, 0.13)
				: degree > 4.5
					? p.random(0.07, 0.13)
					: degree > 3.5
						? p.random(0.09, 0.19)
						: p.random(0.11, 0.22)
		const wallOff = wf * 0.65 + p.random(0.04, 0.1)
		const bend = p.random(0.3, 0.45)
		const maxWidth = p.random(22, 48) * unit

		// Trace the strands through passages and corners
		const visited = new Uint8Array(edges.length * 4)
		const strands: Strand[] = []
		const crossingStrands = new Map<number, Array<[number, number, boolean]>>()
		for (let start = 0; start < edges.length * 4; start++) {
			if (visited[start] || cornerMate[start] < 0) continue
			const controls: Control[] = []
			let port = start
			let guard = 0
			do {
				const ei = port >> 2
				const end = (port >> 1) & 1
				const side = port & 1
				const e = edges[ei]
				const va = vertices[e.a]
				const vb = vertices[e.b]
				const mx = (va.x + vb.x) / 2
				const my = (va.y + vb.y) / 2
				const width = Math.min(maxWidth, wf * e.len)
				const out = e.wall
					? ei * 4 + (1 - end) * 2 + side
					: ei * 4 + (1 - end) * 2 + (1 - side)
				visited[port] = 1
				visited[out] = 1
				// Unit vectors along the edge (toward the far end) and to the left of a -> b
				const dx = ((vb.x - va.x) / e.len) * (end === 0 ? 1 : -1)
				const dy = ((vb.y - va.y) / e.len) * (end === 0 ? 1 : -1)
				const lx = -(vb.y - va.y) / e.len
				const ly = (vb.x - va.x) / e.len
				if (e.wall) {
					// Along the wall, on the side the strand came from
					const sign = side === 0 ? 1 : -1
					controls.push({
						x: mx + lx * wallOff * e.len * sign,
						y: my + ly * wallOff * e.len * sign,
						tx: dx,
						ty: dy,
						w: width,
						crossing: -1,
						over: false,
					})
				} else {
					// Diagonally across the midpoint, from the strand's side to the other
					const sign = side === 0 ? -1 : 1
					controls.push({
						x: mx,
						y: my,
						tx: (dx + lx * sign) * Math.SQRT1_2,
						ty: (dy + ly * sign) * Math.SQRT1_2,
						w: width,
						crossing: ei,
						over: side === end,
					})
				}
				// Wide corners: points round the vertex so the strand turns about it, at a
				// radius going from one edge's to the other's
				const c = corners[cornerOf[out]]
				const count = Math.max(0, Math.round(c.theta / (Math.PI * 0.5)) - 1)
				const forward = cornerForward[out] === 1
				for (let j = 0; j < count; j++) {
					const f = forward ? (j + 1) / (count + 1) : 1 - (j + 1) / (count + 1)
					const a = c.a0 + c.theta * f
					const r = rf * 0.5 * (c.l0 + (c.l1 - c.l0) * f)
					const turn = forward ? 1 : -1
					controls.push({
						x: c.x + Math.cos(a) * r,
						y: c.y + Math.sin(a) * r,
						tx: -Math.sin(a) * turn,
						ty: Math.cos(a) * turn,
						w: Math.min(maxWidth, wf * Math.min(c.l0, c.l1)),
						crossing: -1,
						over: false,
					})
				}
				port = cornerMate[out]
				guard++
			} while (port !== start && guard < 100000)

			// Sample the closed curve: a cubic Bezier between consecutive controls, leaving
			// and reaching each along its tangent
			const n = controls.length
			const xs: number[] = []
			const ys: number[] = []
			const ws: number[] = []
			const passes: Passage[] = []
			for (let i = 0; i < n; i++) {
				const c1 = controls[i]
				const c2 = controls[(i + 1) % n]
				if (c1.crossing >= 0) {
					passes.push({ idx: xs.length, crossing: c1.crossing, over: c1.over })
				}
				const chord = Math.hypot(c2.x - c1.x, c2.y - c1.y)
				const hl = chord * bend
				const p1x = c1.x + c1.tx * hl
				const p1y = c1.y + c1.ty * hl
				const p2x = c2.x - c2.tx * hl
				const p2y = c2.y - c2.ty * hl
				const steps = Math.max(4, Math.ceil(chord / (2.5 * unit)))
				for (let s = 0; s < steps; s++) {
					const t = s / steps
					const u = 1 - t
					const b0 = u * u * u
					const b1 = 3 * u * u * t
					const b2 = 3 * u * t * t
					const b3 = t * t * t
					xs.push(b0 * c1.x + b1 * p1x + b2 * p2x + b3 * c2.x)
					ys.push(b0 * c1.y + b1 * p1y + b2 * p2y + b3 * c2.y)
					ws.push(c1.w + (c2.w - c1.w) * (t * t * (3 - 2 * t)))
				}
			}
			const N = xs.length
			const nxs: number[] = []
			const nys: number[] = []
			const cum: number[] = [0]
			let sx = 0
			let sy = 0
			for (let i = 0; i < N; i++) {
				const tx = xs[(i + 1) % N] - xs[(i - 1 + N) % N]
				const ty = ys[(i + 1) % N] - ys[(i - 1 + N) % N]
				const l = Math.hypot(tx, ty) || 1
				nxs.push(-ty / l)
				nys.push(tx / l)
				if (i > 0)
					cum.push(
						cum[i - 1] + Math.hypot(xs[i] - xs[i - 1], ys[i] - ys[i - 1]),
					)
				sx += xs[i]
				sy += ys[i]
			}
			const total =
				cum[N - 1] + Math.hypot(xs[0] - xs[N - 1], ys[0] - ys[N - 1])
			const si = strands.length
			for (const pass of passes) {
				const list = crossingStrands.get(pass.crossing) ?? []
				list.push([si, pass.idx, pass.over])
				crossingStrands.set(pass.crossing, list)
			}
			strands.push({
				xs,
				ys,
				ws,
				nx: nxs,
				ny: nys,
				cum,
				total,
				passes,
				color: pool[0],
				cx: sx / N,
				cy: sy / N,
			})
		}

		// Colors per strand
		const colorMode = weighted<string>([
			["component", 3],
			["size", 1.5],
			["region", 2],
			["piece", 1.5],
			["mono", 1],
		])
		const byLength = strands
			.map((_, k) => k)
			.sort((a, b) => strands[b].total - strands[a].total)
		byLength.forEach((k, rank) => {
			strands[k].color = pool[rank % pool.length]
		})
		if (colorMode === "component") {
			for (const s of strands) s.color = pick(pool)
		} else if (colorMode === "size") {
			const minor = pool.length > 1 ? pool.slice(1) : pool
			strands.forEach((s, k) => {
				s.color = k === byLength[0] ? pool[0] : pick(minor)
			})
		} else if (colorMode === "region") {
			const nx = p.random(1000)
			const det = p.random(0.0008, 0.0025) / unit
			for (const s of strands) {
				const n = simplexNoise(nx + s.cx * det, nx + s.cy * det) * 0.5 + 0.5
				s.color = pool[Math.min(pool.length - 1, Math.floor(n * pool.length))]
			}
		} else if (colorMode === "mono") {
			const c = pick(pool)
			for (const s of strands) s.color = c
		}
		// Piece colors: one per stretch between two under-crossings
		const pieceColors = new Map<Strand, Rgb[]>()
		if (colorMode === "piece") {
			const nx = p.random(1000)
			const det = p.random(0.001, 0.004) / unit
			const jitter = p.random(0, 0.5)
			for (const s of strands) {
				const unders = s.passes.filter((q) => !q.over)
				const list: Rgb[] = []
				const count = Math.max(1, unders.length)
				for (let k = 0; k < count; k++) {
					const at = unders.length > 0 ? unders[k].idx : 0
					const n =
						simplexNoise(nx + s.xs[at] * det, nx + s.ys[at] * det) * 0.5 +
						0.5 +
						p.random(-jitter, jitter)
					const t =
						(((n * pool.length) % pool.length) + pool.length) % pool.length
					list.push(pool[Math.floor(t)])
				}
				pieceColors.set(s, list)
			}
		}
		const strandColor = (s: Strand, chunk: number): Rgb => {
			const list = pieceColors.get(s)
			if (list) return list[chunk % list.length]
			return s.color
		}

		// Ribbon layers
		const style = weighted<string>([
			["flat", 2],
			["split", 2],
			["double", 1.5],
			["tube", 2.5],
		])
		const outline = p.random(1, 2.4) * unit
		const gap = p.random(1) < 0.7 ? p.random(1.5, 5) * unit : 0
		const lightX = -Math.SQRT1_2
		const lightY = -Math.SQRT1_2
		const zero = (): number => 0
		const layers: Layer[] = [
			{ color: () => ink, half: (wd) => wd / 2 + outline, off: zero, extra: 0 },
		]
		if (style === "tube") {
			layers.push(
				{
					color: (s, k) => mix(strandColor(s, k), BLACK, 0.3),
					half: (wd) => wd / 2,
					off: zero,
					extra: 1,
				},
				{
					color: (s, k) => strandColor(s, k),
					half: (wd) => wd * 0.36,
					off: (wd, nx, ny) => (nx * lightX + ny * lightY) * wd * 0.08,
					extra: 1.5,
				},
				{
					color: (s, k) => mix(strandColor(s, k), WHITE, 0.22),
					half: (wd) => wd * 0.2,
					off: (wd, nx, ny) => (nx * lightX + ny * lightY) * wd * 0.17,
					extra: 2,
				},
				{
					color: (s, k) => mix(strandColor(s, k), WHITE, 0.5),
					half: (wd) => wd * 0.06,
					off: (wd, nx, ny) => (nx * lightX + ny * lightY) * wd * 0.24,
					extra: 2.5,
				},
			)
		} else {
			layers.push({
				color: (s, k) => strandColor(s, k),
				half: (wd) => wd / 2,
				off: zero,
				extra: 1,
			})
			if (style === "split") {
				layers.push({
					color: () => ink,
					half: (wd) => Math.max(0.5 * unit, wd * 0.07),
					off: zero,
					extra: 2,
				})
			} else if (style === "double") {
				const lineHalf = Math.max(0.45 * unit, 0.6 * outline)
				layers.push(
					{
						color: () => ink,
						half: () => lineHalf,
						off: (wd) => wd * 0.2,
						extra: 2,
					},
					{
						color: () => ink,
						half: () => lineHalf,
						off: (wd) => -wd * 0.2,
						extra: 2,
					},
				)
			} else {
				layers.push({
					color: (s, k) => mix(strandColor(s, k), WHITE, 0.3),
					half: (wd) => Math.max(0.4 * unit, wd * 0.05),
					off: (wd, nx, ny) => (nx * lightX + ny * lightY) * wd * 0.28,
					extra: 2,
				})
			}
		}

		// A strip of a strand from sample a to sample b (indices wrap)
		const strip = (
			s: Strand,
			a: number,
			b: number,
			layer: Layer,
			closed: boolean,
		): void => {
			const N = s.xs.length
			context.beginPath()
			const pts: number[] = []
			for (let i = a; i <= b; i++) {
				const k = ((i % N) + N) % N
				const wd = s.ws[k]
				const hw = layer.half(wd)
				const o = layer.off(wd, s.nx[k], s.ny[k])
				pts.push(s.xs[k] + s.nx[k] * (o + hw), s.ys[k] + s.ny[k] * (o + hw))
				pts.push(s.xs[k] + s.nx[k] * (o - hw), s.ys[k] + s.ny[k] * (o - hw))
			}
			const m = pts.length / 4
			context.moveTo(pts[0], pts[1])
			for (let i = 1; i < m; i++) context.lineTo(pts[i * 4], pts[i * 4 + 1])
			if (closed) {
				context.closePath()
				context.moveTo(pts[(m - 1) * 4 + 2], pts[(m - 1) * 4 + 3])
			}
			for (let i = m - 1; i >= 0; i--)
				context.lineTo(pts[i * 4 + 2], pts[i * 4 + 3])
			context.closePath()
		}

		// Chunks: each strand is cut at its under-crossings, where the seams are hidden
		type Chunk = { s: Strand; a: number; b: number; closed: boolean; k: number }
		const chunks: Chunk[] = []
		for (const s of strands) {
			const unders = s.passes.filter((q) => !q.over).map((q) => q.idx)
			const N = s.xs.length
			if (unders.length === 0) {
				chunks.push({ s, a: 0, b: N - 1, closed: true, k: 0 })
				continue
			}
			for (let k = 0; k < unders.length; k++) {
				const a = unders[k]
				const b = k + 1 < unders.length ? unders[k + 1] : unders[0] + N
				chunks.push({ s, a, b, closed: false, k })
			}
		}

		// Paper
		context.fillStyle = css(paper)
		context.fillRect(0, 0, w, h)
		const wash = context.createRadialGradient(
			w * p.random(0.3, 0.7),
			h * p.random(0.3, 0.7),
			0,
			w / 2,
			h / 2,
			Math.hypot(w, h) * 0.65,
		)
		wash.addColorStop(0, css(mix(paper, WHITE, 0.12), 0.6))
		wash.addColorStop(1, css(mix(paper, BLACK, 0.25), 0.6))
		context.fillStyle = wash
		context.fillRect(0, 0, w, h)

		// The graph, faintly, under the knot
		if (p.random(1) < 0.3) {
			context.strokeStyle = css(
				ground === "dark" ? mix(paper, WHITE, 0.25) : mix(paper, BLACK, 0.25),
			)
			context.lineWidth = 0.8 * unit
			context.setLineDash(p.random(1) < 0.5 ? [4 * unit, 4 * unit] : [])
			context.beginPath()
			for (const e of edges) {
				context.moveTo(vertices[e.a].x, vertices[e.a].y)
				context.lineTo(vertices[e.b].x, vertices[e.b].y)
			}
			context.stroke()
			context.setLineDash([])
		}

		// Soft shadow of the whole knot on the paper
		const shadowCanvas = document.createElement("canvas")
		shadowCanvas.width = context.canvas.width
		shadowCanvas.height = context.canvas.height
		const sc = shadowCanvas.getContext("2d")
		const shadowLift = p.random(2, 7) * unit
		if (sc) {
			sc.setTransform(dpr, 0, 0, dpr, 0, 0)
			sc.fillStyle = "#000"
			const main = context
			context = sc
			for (const c of chunks) {
				strip(c.s, c.a, c.b, layers[0], c.closed)
				sc.fill()
			}
			context = main
			context.save()
			context.setTransform(1, 0, 0, 1, 0, 0)
			context.globalAlpha = ground === "dark" ? 0.6 : 0.32
			context.filter = `blur(${shadowLift * dpr * 0.9}px)`
			context.drawImage(shadowCanvas, shadowLift * dpr, shadowLift * dpr * 1.2)
			context.restore()
		}

		// Ribbons
		for (const c of chunks) {
			for (const layer of layers) {
				strip(c.s, c.a, c.b, layer, c.closed)
				context.fillStyle = css(layer.color(c.s, c.k))
				context.fill()
			}
		}

		// Dots in the holes around the vertices
		if (p.random(1) < 0.3) {
			const dotColor = pick(pool)
			const dotShare = p.random(0.3, 1)
			for (const v of vertices) {
				if (v.edges.length < 2 || p.random(1) > dotShare) continue
				let scale = Number.POSITIVE_INFINITY
				for (const ei of v.edges) scale = Math.min(scale, edges[ei].len)
				const r =
					Math.max(1.5 * unit, scale * rf * 0.5 - scale * wf * 0.5) * 0.45
				context.beginPath()
				context.arc(v.x, v.y, r, 0, TAU)
				context.fillStyle = css(ink)
				context.fill()
				context.beginPath()
				context.arc(v.x, v.y, Math.max(0.5, r - outline), 0, TAU)
				context.fillStyle = css(dotColor)
				context.fill()
			}
		}

		// The over strand again across each crossing
		const pieceShadow = shadowLift * 0.7
		for (const [, list] of crossingStrands) {
			if (list.length < 2) continue
			const overEntry = list.find((q) => q[2])
			const underEntry = list.find((q) => !q[2])
			if (!overEntry || !underEntry) continue
			const s = strands[overEntry[0]]
			const u = strands[underEntry[0]]
			const ci = overEntry[1]
			const N = s.xs.length
			// Room along the strand: half the way to the nearest other crossing
			let room = s.total / 2
			for (const q of s.passes) {
				if (q.idx === ci) continue
				const d = Math.abs(s.cum[q.idx] - s.cum[ci])
				room = Math.min(room, d / 2, (s.total - d) / 2)
			}
			const ui = underEntry[1]
			const sinA = Math.abs(s.nx[ci] * u.ny[ui] - s.ny[ci] * u.nx[ui])
			// Dark strands lose their outline against the ink: they always get a gap
			const dark = Math.min(luminance(s.color), luminance(u.color)) < 70
			const gapHere = gap > 0 ? gap : dark ? 1.8 * unit : 0
			const need =
				(u.ws[ui] / 2 + outline + gapHere) / Math.max(0.35, sinA) + 2 * unit
			const len = Math.max(2 * unit, Math.min(need, room - 3 * unit))
			const span = (extent: number): [number, number] => {
				let a = ci
				let b = ci
				let back = 0
				let fwd = 0
				while (back < extent && a > ci - N + 2) {
					const k0 = ((a % N) + N) % N
					const k1 = (((a - 1) % N) + N) % N
					back += Math.hypot(s.xs[k0] - s.xs[k1], s.ys[k0] - s.ys[k1])
					a--
				}
				while (fwd < extent && b < ci + N - 2) {
					const k0 = ((b % N) + N) % N
					const k1 = (((b + 1) % N) + N) % N
					fwd += Math.hypot(s.xs[k0] - s.xs[k1], s.ys[k0] - s.ys[k1])
					b++
				}
				return [a, b]
			}
			const [a0, b0] = span(len)
			const chunkIndex = (() => {
				const list2 = pieceColors.get(s)
				if (!list2) return 0
				const unders = s.passes.filter((q) => !q.over)
				let k = unders.length - 1
				for (let t = 0; t < unders.length; t++) if (unders[t].idx < ci) k = t
				return k
			})()
			// Shadow on the strand below, kept near the crossing
			context.save()
			context.beginPath()
			context.arc(s.xs[ci], s.ys[ci], len * 0.9, 0, TAU)
			context.clip()
			const far = 20000
			context.translate(-far, 0)
			context.shadowColor = `rgba(0,0,0,${ground === "dark" ? 0.6 : 0.4})`
			context.shadowBlur = pieceShadow * dpr * 1.5
			context.shadowOffsetX = (far + pieceShadow) * dpr
			context.shadowOffsetY = pieceShadow * dpr
			strip(s, a0, b0, layers[0], false)
			context.fillStyle = "#000"
			context.fill()
			context.restore()
			if (gapHere > 0) {
				strip(
					s,
					a0,
					b0,
					{ ...layers[0], half: (wd) => wd / 2 + outline + gapHere },
					false,
				)
				context.fillStyle = css(paper)
				context.fill()
			}
			for (const layer of layers) {
				const [a, b] = span(len + layer.extra * unit)
				strip(s, a, b, layer, false)
				context.fillStyle = css(layer.color(s, chunkIndex))
				context.fill()
			}
		}

		// Grain and vignette
		const pattern = context.createPattern(grainTile(), "repeat")
		if (pattern) {
			context.save()
			context.globalCompositeOperation = "overlay"
			context.globalAlpha = 0.14
			context.fillStyle = pattern
			context.fillRect(0, 0, w, h)
			context.restore()
		}
		const vignette = context.createRadialGradient(
			w / 2,
			h / 2,
			Math.min(w, h) * 0.4,
			w / 2,
			h / 2,
			Math.hypot(w, h) * 0.62,
		)
		vignette.addColorStop(0, "rgba(0,0,0,0)")
		vignette.addColorStop(1, "rgba(0,0,0,0.22)")
		context.save()
		context.globalCompositeOperation = "multiply"
		context.fillStyle = vignette
		context.fillRect(0, 0, w, h)
		context.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_knots",
	})
}

new p5(sketch)
