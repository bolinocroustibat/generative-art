import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
	triangulate,
} from "../../helpers/index.ts"
import { packDiscs } from "../../helpers/packedTree.ts"
import {
	gradientColor,
	paletteToRgb,
	type Rgb,
} from "../../helpers/paletteGradient.ts"
import { voronoiCells } from "../../helpers/voronoi.ts"

// Islamic star patterns drawn by Hankin's "polygons in contact" method on an irregular
// tiling. Each picture builds one tiling: Voronoi cells of packed discs whose size follows a
// noise field, the same cells relaxed towards evenness, a Delaunay triangulation of packed
// discs, a grid of quadrilaterals bent by noise, or triangles each split into three kites.
// Corners closer than a small tolerance are merged so short edges do not litter the pattern.
// From the midpoint of every edge two rays leave into each neighbouring polygon at the
// contact angle (drawn per picture, drifting with noise in some) and each is cut where it
// meets the ray of the next edge around the same corner. The cut rays join across edges
// into long strands, drawn as ribbons that pass alternately over and under the strands they
// cross: the over strand is drawn again on top at each crossing, with an outline and a soft
// shadow. The regions between the strands are found by flood fill and painted by one of
// several schemes (stars and rosettes from a noise field, a smooth palette gradient, a
// checkerboard, or a plain ground under strands of many colors), each in one flat color.
// The ribbon width, its stripes, the density of the tiling and the contact angle
// change strongly from one picture to the next.

type Pt = [number, number]

type Path = {
	pts: [Pt, Pt, Pt]
	start: string
	end: string
}

type Strand = {
	pts: Pt[]
	closed: boolean
	cum: number[]
	length: number
	color: Rgb
	crossings: number[]
	stops: number[]
	parity: number
}

type Crossing = {
	x: number
	y: number
	a: number
	b: number
	sa: number
	sb: number
	sin: number
	over: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D
	let grain: HTMLCanvasElement | undefined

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

	const pick = <T>(items: Array<[T, number]>): T => {
		let total = 0
		for (const [, weight] of items) total += weight
		let r = p.random(total)
		for (const [item, weight] of items) {
			r -= weight
			if (r <= 0) return item
		}
		return items[items.length - 1][0]
	}

	// Neutral grain tiled over the finished picture
	const makeGrain = (): HTMLCanvasElement => {
		const size = 256
		const canvas = document.createElement("canvas")
		canvas.width = size
		canvas.height = size
		const g = canvas.getContext("2d")
		if (!g) return canvas
		const image = g.createImageData(size, size)
		for (let i = 0; i < size * size; i++) {
			const v = 128 + (p.random() + p.random() + p.random() - 1.5) * 60
			image.data[i * 4] = v
			image.data[i * 4 + 1] = v
			image.data[i * 4 + 2] = v
			image.data[i * 4 + 3] = 255
		}
		g.putImageData(image, 0, 0)
		return canvas
	}

	// --- Tilings: lists of polygons covering the frame and a margin around it ---

	const sizeField = (
		unit: number,
		minS: number,
		maxS: number,
	): ((x: number, y: number) => number) => {
		const sx = p.random(1000)
		const sy = p.random(1000)
		const det = p.random(0.001, 0.003) / unit
		const power = p.random(0.8, 2)
		return (x, y) => {
			const n = simplexNoise(sx + x * det, sy + y * det) * 0.5 + 0.5
			return minS + (maxS - minS) * n ** power
		}
	}

	const packedPoints = (
		w: number,
		h: number,
		margin: number,
		maxS: number,
		size: (x: number, y: number) => number,
	): Array<{ x: number; y: number }> =>
		packDiscs(30000, maxS, () => {
			const x = p.random(-margin, w + margin)
			const y = p.random(-margin, h + margin)
			return { x, y, s: size(x, y) }
		})

	const withRing = (
		points: Array<{ x: number; y: number }>,
		w: number,
		h: number,
	): Array<{ x: number; y: number }> => {
		const ring = [...points]
		const r = Math.hypot(w, h) * 1.3
		for (let k = 0; k < 36; k++) {
			const a = (k / 36) * Math.PI * 2
			ring.push({ x: w / 2 + Math.cos(a) * r, y: h / 2 + Math.sin(a) * r })
		}
		return ring
	}

	const polyCentroid = (poly: Pt[]): Pt => {
		let a = 0
		let cx = 0
		let cy = 0
		for (let i = 0; i < poly.length; i++) {
			const [x0, y0] = poly[i]
			const [x1, y1] = poly[(i + 1) % poly.length]
			const c = x0 * y1 - x1 * y0
			a += c
			cx += (x0 + x1) * c
			cy += (y0 + y1) * c
		}
		if (Math.abs(a) < 1e-9) {
			let sx = 0
			let sy = 0
			for (const [x, y] of poly) {
				sx += x
				sy += y
			}
			return [sx / poly.length, sy / poly.length]
		}
		return [cx / (3 * a), cy / (3 * a)]
	}

	const buildTiling = (
		mode: string,
		w: number,
		h: number,
		unit: number,
		scale: number,
	): Pt[][] => {
		const minS = scale * p.random(0.3, 0.8)
		const maxS = scale * p.random(1.3, 2.8)
		const margin = maxS * 1.5
		if (mode === "voronoi") {
			const pts = packedPoints(w, h, margin, maxS, sizeField(unit, minS, maxS))
			return voronoiCells(withRing(pts, w, h), pts.length).map((c) => c.poly)
		}
		if (mode === "relaxed") {
			let pts = packedPoints(w, h, margin, maxS, sizeField(unit, minS, maxS))
			const iterations = p.floor(p.random(3, 8))
			for (let it = 0; it < iterations; it++) {
				const cells = voronoiCells(withRing(pts, w, h), pts.length)
				pts = cells.map((c) => {
					const [x, y] = polyCentroid(c.poly)
					return { x, y }
				})
			}
			return voronoiCells(withRing(pts, w, h), pts.length).map((c) => c.poly)
		}
		if (mode === "delaunay" || mode === "kites") {
			const big = mode === "kites" ? 1.9 : 1.3
			const pts = packedPoints(
				w,
				h,
				margin * big,
				maxS * big,
				sizeField(unit, minS * big, maxS * big),
			)
			const tris = triangulate(pts).map((t): Pt[] =>
				t.map((i): Pt => [pts[i].x, pts[i].y]),
			)
			if (mode === "delaunay") return tris
			const faces: Pt[][] = []
			for (const t of tris) {
				const c = polyCentroid(t)
				for (let k = 0; k < 3; k++) {
					const a = t[k]
					const b = t[(k + 1) % 3]
					const z = t[(k + 2) % 3]
					faces.push([
						a,
						[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
						c,
						[(a[0] + z[0]) / 2, (a[1] + z[1]) / 2],
					])
				}
			}
			return faces
		}
		// Quadrilaterals: a turned grid bent by noise
		const step = scale * p.random(0.9, 1.6)
		const angle = p.random(Math.PI)
		const bend = p.random(0.1, 0.3) * step
		const det = p.random(0.002, 0.006) / unit
		const ox = p.random(1000)
		const oy = p.random(1000)
		const half = Math.hypot(w, h) / 2 + step * 2
		const n = Math.ceil(half / step)
		const ca = Math.cos(angle)
		const sa = Math.sin(angle)
		const grid: Pt[][] = []
		for (let i = -n; i <= n; i++) {
			const row: Pt[] = []
			for (let j = -n; j <= n; j++) {
				const u = i * step
				const v = j * step
				let x = w / 2 + u * ca - v * sa
				let y = h / 2 + u * sa + v * ca
				x += simplexNoise(ox + x * det, oy + y * det) * bend
				y += simplexNoise(oy + x * det, ox + y * det + 50) * bend
				row.push([x, y])
			}
			grid.push(row)
		}
		const faces: Pt[][] = []
		for (let i = 0; i < 2 * n; i++) {
			for (let j = 0; j < 2 * n; j++) {
				const quad = [
					grid[i][j],
					grid[i + 1][j],
					grid[i + 1][j + 1],
					grid[i][j + 1],
				]
				let inside = false
				for (const [x, y] of quad) {
					if (x > -step && x < w + step && y > -step && y < h + step) {
						inside = true
					}
				}
				if (inside) faces.push(quad)
			}
		}
		return faces
	}

	// Merges corners closer than tol: returns the faces as indices into a shared vertex list
	const mergeCorners = (
		faces: Pt[][],
		tol: number,
	): { verts: Pt[]; faces: number[][] } => {
		const verts: Pt[] = []
		const grid = new Map<string, number[]>()
		const find = (pt: Pt): number => {
			const gx = Math.floor(pt[0] / tol)
			const gy = Math.floor(pt[1] / tol)
			for (let ox = -1; ox <= 1; ox++) {
				for (let oy = -1; oy <= 1; oy++) {
					const list = grid.get(`${gx + ox},${gy + oy}`)
					if (!list) continue
					for (const k of list) {
						if (Math.hypot(verts[k][0] - pt[0], verts[k][1] - pt[1]) < tol) {
							return k
						}
					}
				}
			}
			verts.push(pt)
			const key = `${gx},${gy}`
			const list = grid.get(key)
			if (list) list.push(verts.length - 1)
			else grid.set(key, [verts.length - 1])
			return verts.length - 1
		}
		const out: number[][] = []
		for (const face of faces) {
			const ids: number[] = []
			for (const pt of face) {
				const k = find(pt)
				if (ids[ids.length - 1] !== k) ids.push(k)
			}
			while (ids.length > 1 && ids[0] === ids[ids.length - 1]) ids.pop()
			if (ids.length >= 3) out.push(ids)
		}
		return { verts, faces: out }
	}

	// --- Hankin's method: two rays per edge midpoint, cut at the corner they share ---

	const hankin = (
		verts: Pt[],
		faces: number[][],
		angleAt: (x: number, y: number) => number,
	): Path[] => {
		const paths: Path[] = []
		const angles = new Map<string, number>()
		const edgeKey = (a: number, b: number): string =>
			a < b ? `${a},${b}` : `${b},${a}`
		for (const raw of faces) {
			let area = 0
			for (let i = 0; i < raw.length; i++) {
				const a = verts[raw[i]]
				const b = verts[raw[(i + 1) % raw.length]]
				area += a[0] * b[1] - b[0] * a[1]
			}
			if (Math.abs(area) < 1e-6) continue
			const face = area > 0 ? raw : [...raw].reverse()
			const n = face.length
			const poly = face.map((k) => verts[k])
			const c = polyCentroid(poly)
			const mids: Pt[] = []
			const dirs: Pt[] = []
			const keys: string[] = []
			const thetas: number[] = []
			for (let i = 0; i < n; i++) {
				const a = poly[i]
				const b = poly[(i + 1) % n]
				const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
				const m: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
				mids.push(m)
				dirs.push([(b[0] - a[0]) / len, (b[1] - a[1]) / len])
				const key = edgeKey(face[i], face[(i + 1) % n])
				keys.push(key)
				let theta = angles.get(key)
				if (theta === undefined) {
					theta = angleAt(m[0], m[1])
					angles.set(key, theta)
				}
				thetas.push(theta)
			}
			const inside = (pt: Pt): boolean => {
				for (let i = 0; i < n; i++) {
					const a = poly[i]
					const d = dirs[i]
					if (d[0] * (pt[1] - a[1]) - d[1] * (pt[0] - a[0]) < -1e-6) {
						return false
					}
				}
				return true
			}
			for (let i = 0; i < n; i++) {
				const j = (i + 1) % n
				const di = dirs[i]
				const dj = dirs[j]
				const ti = thetas[i]
				const tj = thetas[j]
				// Inward normals: (-dy, dx) for this orientation
				const ra: Pt = [
					Math.cos(ti) * di[0] - Math.sin(ti) * di[1],
					Math.cos(ti) * di[1] + Math.sin(ti) * di[0],
				]
				const rb: Pt = [
					-Math.cos(tj) * dj[0] - Math.sin(tj) * dj[1],
					-Math.cos(tj) * dj[1] + Math.sin(tj) * dj[0],
				]
				const mi = mids[i]
				const mj = mids[j]
				const den = ra[0] * rb[1] - ra[1] * rb[0]
				let pt: Pt | undefined
				if (Math.abs(den) > 1e-9) {
					const dx = mj[0] - mi[0]
					const dy = mj[1] - mi[1]
					const t = (dx * rb[1] - dy * rb[0]) / den
					const u = (dx * ra[1] - dy * ra[0]) / den
					if (t > 0 && u > 0) {
						const q: Pt = [mi[0] + ra[0] * t, mi[1] + ra[1] * t]
						if (inside(q)) pt = q
					}
				}
				if (!pt) {
					const v = poly[j]
					pt = [c[0] + (v[0] - c[0]) * 0.25, c[1] + (v[1] - c[1]) * 0.25]
				}
				paths.push({
					pts: [mi, pt, mj],
					start: `${keys[i]}f`,
					end: `${keys[j]}b`,
				})
			}
		}
		return paths
	}

	// Joins the cut rays across edges into strands; drops the midpoints, where strands run straight
	const joinStrands = (
		paths: Path[],
	): Array<{ pts: Pt[]; closed: boolean }> => {
		const links = new Map<string, Array<[number, number]>>()
		paths.forEach((path, i) => {
			for (const [key, end] of [
				[path.start, 0],
				[path.end, 1],
			] as Array<[string, number]>) {
				const list = links.get(key)
				if (list) list.push([i, end])
				else links.set(key, [[i, end]])
			}
		})
		const other = (i: number, end: number): [number, number] | undefined => {
			const key = end === 0 ? paths[i].start : paths[i].end
			const list = links.get(key)
			if (!list) return undefined
			for (const [k, e] of list) if (k !== i || e !== end) return [k, e]
			return undefined
		}
		const used = new Uint8Array(paths.length)
		const strands: Array<{ pts: Pt[]; closed: boolean }> = []
		for (let s = 0; s < paths.length; s++) {
			if (used[s]) continue
			// Walk back to an open end, or around a loop
			let i = s
			let entry = 0
			let closed = false
			for (let guard = 0; guard < paths.length; guard++) {
				const prev = other(i, entry)
				if (!prev) break
				i = prev[0]
				entry = 1 - prev[1]
				if (i === s) {
					closed = true
					break
				}
			}
			const pts: Pt[] = []
			if (!closed) pts.push(paths[i].pts[entry === 0 ? 0 : 2])
			const first = i
			for (let guard = 0; guard < paths.length; guard++) {
				if (used[i]) break
				used[i] = 1
				pts.push(paths[i].pts[1])
				const next = other(i, 1 - entry)
				if (!next) {
					pts.push(paths[i].pts[entry === 0 ? 2 : 0])
					break
				}
				i = next[0]
				entry = next[1]
				if (i === first) break
			}
			if (pts.length >= 2) strands.push({ pts, closed })
		}
		return strands
	}

	const segmentHit = (
		a: Pt,
		b: Pt,
		c: Pt,
		d: Pt,
	): { t: number; u: number; sin: number } | undefined => {
		const rx = b[0] - a[0]
		const ry = b[1] - a[1]
		const sx = d[0] - c[0]
		const sy = d[1] - c[1]
		const den = rx * sy - ry * sx
		if (Math.abs(den) < 1e-12) return undefined
		const qx = c[0] - a[0]
		const qy = c[1] - a[1]
		const t = (qx * sy - qy * sx) / den
		const u = (qx * ry - qy * rx) / den
		const e = 1e-7
		if (t <= e || t >= 1 - e || u <= e || u >= 1 - e) return undefined
		const sin = Math.abs(den) / (Math.hypot(rx, ry) * Math.hypot(sx, sy))
		return { t, u, sin }
	}

	const generate = (): void => {
		p.randomSeed(seed)
		if (!grain) grain = makeGrain()
		const unit = p.height / 960
		const w = p.width
		const h = p.height
		const sorted = paletteToRgb(p, colors).sort(
			(a, b) => luminance(a) - luminance(b),
		)
		const darkest = sorted[0]
		const lightest = sorted[sorted.length - 1]
		const ink = mix(darkest, BLACK, 0.55)
		const middle = sorted.length > 2 ? sorted.slice(1, -1) : sorted
		const shuffled = [...sorted].sort(() => p.random(-1, 1))

		// --- Picture parameters ---
		const mode = pick<string>([
			["voronoi", 2],
			["relaxed", 3],
			["delaunay", 2],
			["quads", 1.5],
			["kites", 1.5],
		])
		const scale =
			pick<number>([
				[p.random(34, 55), 1],
				[p.random(55, 90), 2],
				[p.random(90, 150), 1.3],
			]) * unit
		// Wide angles tangle the strands of the rougher tilings: keep them for the even ones
		const even = mode === "relaxed" || mode === "quads" || mode === "kites"
		const theta0 = p.radians(
			pick<number>([
				[p.random(32, 46), 0.6],
				[p.random(50, 64), 2],
				[p.random(64, even ? 78 : 68), 2],
			]),
		)
		const drift = p.random(1) < 0.45 ? p.radians(p.random(8, 22)) : 0
		const ax = p.random(1000)
		const ay = p.random(1000)
		const angleDet = p.random(0.0008, 0.002) / unit
		const angleAt = (x: number, y: number): number =>
			Math.min(
				p.radians(84),
				Math.max(
					p.radians(18),
					theta0 + drift * simplexNoise(ax + x * angleDet, ay + y * angleDet),
				),
			)

		// Leave out the huge or far cells on the rim of the tiling
		const reachOut = scale * 4
		const tiles = buildTiling(mode, w, h, unit, scale).filter((poly) => {
			let x0 = Number.POSITIVE_INFINITY
			let y0 = Number.POSITIVE_INFINITY
			let x1 = Number.NEGATIVE_INFINITY
			let y1 = Number.NEGATIVE_INFINITY
			for (const [x, y] of poly) {
				x0 = Math.min(x0, x)
				y0 = Math.min(y0, y)
				x1 = Math.max(x1, x)
				y1 = Math.max(y1, y)
			}
			return (
				x0 > -reachOut &&
				y0 > -reachOut &&
				x1 < w + reachOut &&
				y1 < h + reachOut &&
				Math.hypot(x1 - x0, y1 - y0) < scale * 7
			)
		})
		const merged = mergeCorners(tiles, scale * p.random(0.18, 0.3))
		const paths = hankin(merged.verts, merged.faces, angleAt)
		const raw = joinStrands(paths)

		const width = Math.max(5 * unit, scale * p.random(0.07, even ? 0.18 : 0.13))
		const outline = Math.max(0.8 * unit, width * p.random(0.1, 0.18))
		const stripe = pick<string>([
			["plain", 2],
			["center", 2],
			["double", 1.5],
			["hollow", 1],
		])
		const scheme = pick<string>([
			["tiles", 3],
			["field", 2],
			["checker", 2],
			["strands", 1.5],
		])
		const ribbonBase = pick<Rgb>([
			[lightest, 3],
			[mix(lightest, sorted[Math.max(0, sorted.length - 2)], 0.5), 1],
			[middle[p.floor(p.random(middle.length))], 1],
		])
		const cx = p.random(1000)
		const cy = p.random(1000)
		const colorDet = p.random(0.0006, 0.002) / unit

		// Strands with arc lengths
		const strands: Strand[] = raw.map((s, i) => {
			const cum = [0]
			const n = s.pts.length
			const segs = s.closed ? n : n - 1
			for (let k = 0; k < segs; k++) {
				const a = s.pts[k]
				const b = s.pts[(k + 1) % n]
				cum.push(cum[k] + Math.hypot(b[0] - a[0], b[1] - a[1]))
			}
			let color = ribbonBase
			if (scheme === "strands") {
				const [mx, my] = s.pts[Math.floor(n / 2)]
				const v =
					simplexNoise(cx + mx * colorDet, cy + my * colorDet) * 0.5 + 0.5
				let index = Math.floor(v * shuffled.length * 1.5)
				if (p.random(1) < 0.15) index += i
				color = shuffled[index % shuffled.length]
				if (luminance(color) < 60) color = mix(color, lightest, 0.35)
			}
			return {
				pts: s.pts,
				closed: s.closed,
				cum,
				length: cum[cum.length - 1],
				color,
				crossings: [],
				stops: [],
				parity: -1,
			}
		})

		// --- Crossings, found through a grid of buckets ---
		type Seg = { s: number; k: number; a: Pt; b: Pt }
		const segs: Seg[] = []
		strands.forEach((st, s) => {
			const n = st.pts.length
			const count = st.closed ? n : n - 1
			for (let k = 0; k < count; k++) {
				segs.push({ s, k, a: st.pts[k], b: st.pts[(k + 1) % n] })
			}
		})
		const bucket = scale * 0.8
		const buckets = new Map<number, number[]>()
		const pad = 1e5
		segs.forEach((sg, i) => {
			const x0 = Math.floor(Math.min(sg.a[0], sg.b[0]) / bucket)
			const x1 = Math.floor(Math.max(sg.a[0], sg.b[0]) / bucket)
			const y0 = Math.floor(Math.min(sg.a[1], sg.b[1]) / bucket)
			const y1 = Math.floor(Math.max(sg.a[1], sg.b[1]) / bucket)
			for (let x = x0; x <= x1; x++) {
				for (let y = y0; y <= y1; y++) {
					const key = (x + 5000) * pad + (y + 5000)
					const list = buckets.get(key)
					if (list) list.push(i)
					else buckets.set(key, [i])
				}
			}
		})
		const crossings: Crossing[] = []
		const seen = new Set<number>()
		for (const list of buckets.values()) {
			for (let i = 0; i < list.length; i++) {
				for (let j = i + 1; j < list.length; j++) {
					const ia = Math.min(list[i], list[j])
					const ib = Math.max(list[i], list[j])
					const pair = ia * segs.length + ib
					if (seen.has(pair)) continue
					seen.add(pair)
					const A = segs[ia]
					const B = segs[ib]
					const hit = segmentHit(A.a, A.b, B.a, B.b)
					if (!hit) continue
					const sa = strands[A.s]
					const sb = strands[B.s]
					crossings.push({
						x: A.a[0] + (A.b[0] - A.a[0]) * hit.t,
						y: A.a[1] + (A.b[1] - A.a[1]) * hit.t,
						a: A.s,
						b: B.s,
						sa: sa.cum[A.k] + (sa.cum[A.k + 1] - sa.cum[A.k]) * hit.t,
						sb: sb.cum[B.k] + (sb.cum[B.k + 1] - sb.cum[B.k]) * hit.u,
						sin: hit.sin,
						over: A.s,
					})
				}
			}
		}
		seen.clear()

		// Order the crossings along each strand
		crossings.forEach((c, i) => {
			strands[c.a].crossings.push(i)
			strands[c.b].crossings.push(i)
		})
		// Index of crossing i in strand s's list (a strand crossing itself appears twice)
		const indexOf = new Map<string, number>()
		strands.forEach((st, s) => {
			const entries: Array<[number, number, number]> = []
			for (const ci of st.crossings) {
				const c = crossings[ci]
				if (c.a === s) entries.push([c.sa, ci, 0])
				if (c.b === s) entries.push([c.sb, ci, 1])
			}
			// Remove duplicate pushes of self-crossings
			const unique = new Map<string, [number, number, number]>()
			for (const e of entries) unique.set(`${e[1]}:${e[2]}`, e)
			const list = [...unique.values()].sort((u, v) => u[0] - v[0])
			st.crossings = list.map((e) => e[1])
			st.stops = list.map((e) => e[0])
			list.forEach((e, k) => {
				indexOf.set(`${s}:${e[1]}:${e[2]}`, k)
			})
		})
		// Alternate over and under: a parity per strand, propagated through the crossings
		for (let s0 = 0; s0 < strands.length; s0++) {
			if (strands[s0].parity >= 0) continue
			strands[s0].parity = 0
			const queue = [s0]
			while (queue.length > 0) {
				const s = queue.pop() as number
				for (const ci of strands[s].crossings) {
					const c = crossings[ci]
					if (c.a === c.b) continue
					const t = c.a === s ? c.b : c.a
					if (strands[t].parity >= 0) continue
					const ka = indexOf.get(`${c.a}:${ci}:0`) ?? 0
					const kb = indexOf.get(`${c.b}:${ci}:1`) ?? 0
					const known = c.a === s ? ka : kb
					const unknown = c.a === s ? kb : ka
					strands[t].parity = (known + strands[s].parity + unknown + 1) % 2
					queue.push(t)
				}
			}
		}
		crossings.forEach((c, ci) => {
			const ka = indexOf.get(`${c.a}:${ci}:0`) ?? 0
			c.over = (ka + strands[c.a].parity) % 2 === 0 ? c.a : c.b
		})

		// --- Regions between the strands, by flood fill on a mask ---
		const rw = Math.ceil(w)
		const rh = Math.ceil(h)
		const maskCanvas = document.createElement("canvas")
		maskCanvas.width = rw
		maskCanvas.height = rh
		const mask = maskCanvas.getContext("2d", { willReadFrequently: true })
		if (!mask) return
		mask.fillStyle = "#fff"
		mask.fillRect(0, 0, rw, rh)
		mask.strokeStyle = "#000"
		mask.lineWidth = Math.max(1.5, width * 0.7)
		mask.lineJoin = "miter"
		mask.miterLimit = 6
		const traceStrand = (g: CanvasRenderingContext2D, st: Strand): void => {
			g.moveTo(st.pts[0][0], st.pts[0][1])
			for (let k = 1; k < st.pts.length; k++)
				g.lineTo(st.pts[k][0], st.pts[k][1])
			if (st.closed) g.closePath()
		}
		mask.beginPath()
		for (const st of strands) traceStrand(mask, st)
		mask.stroke()
		const maskData = mask.getImageData(0, 0, rw, rh).data
		const labels = new Int32Array(rw * rh).fill(-1)
		type Region = {
			area: number
			sx: number
			sy: number
			px: number
			py: number
			kind: number
		}
		const regions: Region[] = []
		const stack = new Int32Array(rw * rh)
		for (let start = 0; start < rw * rh; start++) {
			if (labels[start] !== -1 || maskData[start * 4] < 128) continue
			const id = regions.length
			const region: Region = {
				area: 0,
				sx: 0,
				sy: 0,
				px: start % rw,
				py: Math.floor(start / rw),
				kind: 0,
			}
			let top = 0
			stack[top++] = start
			labels[start] = id
			while (top > 0) {
				const k = stack[--top]
				const x = k % rw
				const y = (k - x) / rw
				region.area++
				region.sx += x
				region.sy += y
				const tryPush = (q: number): void => {
					if (labels[q] === -1 && maskData[q * 4] >= 128) {
						labels[q] = id
						stack[top++] = q
					}
				}
				if (x > 0) tryPush(k - 1)
				if (x < rw - 1) tryPush(k + 1)
				if (y > 0) tryPush(k - rw)
				if (y < rh - 1) tryPush(k + rw)
			}
			regions.push(region)
		}
		const labelAt = (x: number, y: number): number => {
			const ix = Math.round(x)
			const iy = Math.round(y)
			if (ix < 0 || iy < 0 || ix >= rw || iy >= rh) return -1
			return labels[iy * rw + ix]
		}
		// Kinds: 1 star (holds a tile's centre), 2 rosette (holds a tile corner)
		for (const face of merged.faces) {
			const c = polyCentroid(face.map((k) => merged.verts[k]))
			const id = labelAt(c[0], c[1])
			if (id >= 0) regions[id].kind = 1
		}
		for (const v of merged.verts) {
			const id = labelAt(v[0], v[1])
			if (id >= 0 && regions[id].kind === 0) regions[id].kind = 2
		}
		// Checkerboard parity: strand crossings of a ray from the region to the right
		const parityOf = (x: number, y: number): number => {
			let count = 0
			for (const sg of segs) {
				const [ax0, ay0] = sg.a
				const [bx0, by0] = sg.b
				if (ay0 > y === by0 > y) continue
				const xi = ax0 + ((y - ay0) / (by0 - ay0)) * (bx0 - ax0)
				if (xi > x) count++
			}
			return count % 2
		}

		// Region colors
		const ground =
			scheme === "strands"
				? mix(darkest, BLACK, p.random(0.1, 0.5))
				: mix(darkest, ribbonBase, p.random(0.05, 0.2))
		// Two to four colors for the regions
		const pool = (sorted.length > 2 ? sorted.slice(1) : sorted).sort(() =>
			p.random(-1, 1),
		)
		const tint = pool.slice(0, Math.min(pool.length, p.floor(p.random(2, 5))))
		const starOffset = p.floor(p.random(tint.length))
		const rosetteOffset =
			starOffset + 1 + p.floor(p.random(Math.max(1, tint.length - 1)))
		const smallColor = pick<Rgb>([
			[ground, 2],
			[mix(lightest, ground, 0.3), 1],
		])
		const fieldExp = p.random(0.6, 2.5)
		const fieldSpan = p.random(1, 3)
		const checkerDark = p.random(1) < 0.6
		const regionColors: Rgb[] = regions.map((r) => {
			const mx = r.sx / Math.max(1, r.area)
			const my = r.sy / Math.max(1, r.area)
			const v = simplexNoise(cx + mx * colorDet, cy + my * colorDet) * 0.5 + 0.5
			const pickTint = (offset: number): Rgb =>
				tint[(Math.floor(v * tint.length * 1.3) + offset) % tint.length]
			if (scheme === "tiles") {
				if (r.kind === 1) return pickTint(starOffset)
				if (r.kind === 2) return pickTint(rosetteOffset)
				return smallColor
			}
			if (scheme === "field") {
				const c = gradientColor(tint, v * fieldSpan * tint.length, fieldExp)
				return r.kind === 0 ? mix(c, ground, 0.35) : c
			}
			if (scheme === "checker") {
				const parity = parityOf(r.px + 0.5, r.py + 0.31)
				if (parity === (checkerDark ? 0 : 1)) return mix(ground, BLACK, 0.2)
				return pickTint(r.kind === 1 ? starOffset : rosetteOffset)
			}
			return mix(ground, tint[r.kind % tint.length], r.kind === 0 ? 0.06 : 0.28)
		})

		// Paint the regions, each in one flat color
		const image = mask.createImageData(rw, rh)
		const data = image.data
		for (let k = 0; k < rw * rh; k++) {
			const id = labels[k]
			const c: Rgb = id >= 0 ? regionColors[id] : ground
			data[k * 4] = c[0]
			data[k * 4 + 1] = c[1]
			data[k * 4 + 2] = c[2]
			data[k * 4 + 3] = 255
		}
		mask.putImageData(image, 0, 0)

		context.save()
		context.fillStyle = css(ground)
		context.fillRect(0, 0, w, h)
		context.drawImage(maskCanvas, 0, 0, w, h)

		// --- Ribbons ---
		const stroke = (
			pts: Pt[],
			closed: boolean,
			lineWidth: number,
			style: string,
		): void => {
			context.beginPath()
			context.moveTo(pts[0][0], pts[0][1])
			for (let k = 1; k < pts.length; k++) context.lineTo(pts[k][0], pts[k][1])
			if (closed) context.closePath()
			context.lineWidth = lineWidth
			context.strokeStyle = style
			context.stroke()
		}
		context.lineJoin = "miter"
		context.miterLimit = 5
		context.lineCap = "butt"
		const full = width + outline * 2
		const drawRibbon = (pts: Pt[], closed: boolean, color: Rgb): void => {
			stroke(pts, closed, full, css(ink))
			if (stripe === "hollow") {
				stroke(pts, closed, width, css(color))
				stroke(pts, closed, width * 0.42, css(ink))
				stroke(
					pts,
					closed,
					width * 0.42 - outline * 1.2,
					css(mix(color, ground, 0.5)),
				)
				return
			}
			stroke(pts, closed, width, css(color))
			// A lighter band down the middle for relief
			stroke(pts, closed, width * 0.4, css(mix(color, WHITE, 0.16)))
			if (stripe === "center") {
				stroke(pts, closed, Math.max(0.6 * unit, outline * 0.6), css(ink, 0.8))
			} else if (stripe === "double") {
				stroke(pts, closed, width * 0.55, css(ink, 0.85))
				stroke(pts, closed, width * 0.55 - outline * 1.4, css(color))
			}
		}
		// Shadow of the whole web on the regions
		context.save()
		context.shadowColor = "rgba(0,0,0,0.55)"
		context.shadowBlur = width * 1.2
		context.shadowOffsetX = width * 0.25
		context.shadowOffsetY = width * 0.35
		for (const st of strands) stroke(st.pts, st.closed, full, css(ink))
		context.restore()
		for (const st of strands) drawRibbon(st.pts, st.closed, st.color)

		// Point on a strand at arc length s (wrapping on loops)
		const pointAt = (st: Strand, s: number): Pt => {
			let t = s
			if (st.closed) t = ((t % st.length) + st.length) % st.length
			else t = Math.max(0, Math.min(st.length, t))
			let lo = 0
			let hi = st.cum.length - 1
			while (hi - lo > 1) {
				const mid = (lo + hi) >> 1
				if (st.cum[mid] <= t) lo = mid
				else hi = mid
			}
			const n = st.pts.length
			const a = st.pts[lo % n]
			const b = st.pts[(lo + 1) % n]
			const seg = st.cum[lo + 1] - st.cum[lo] || 1
			const f = (t - st.cum[lo]) / seg
			return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]
		}
		const slice = (st: Strand, s0: number, s1: number): Pt[] => {
			const out: Pt[] = [pointAt(st, s0)]
			const n = st.pts.length
			const wraps = st.closed ? [-1, 0, 1] : [0]
			const inner: Array<[number, Pt]> = []
			for (const wrap of wraps) {
				for (let k = 0; k < n; k++) {
					const s = st.cum[k] + wrap * st.length
					if (s > s0 && s < s1) inner.push([s, st.pts[k]])
				}
			}
			inner.sort((u, v) => u[0] - v[0])
			for (const [, pt] of inner) out.push(pt)
			out.push(pointAt(st, s1))
			return out
		}
		// Over pieces: the over strand drawn again across each crossing
		for (let ci = 0; ci < crossings.length; ci++) {
			const c = crossings[ci]
			if (c.a === c.b) continue
			const st = strands[c.over]
			const s = c.over === c.a ? c.sa : c.sb
			// Nearest crossings before and after this one along the over strand
			let prevS = Number.NEGATIVE_INFINITY
			let nextS = Number.POSITIVE_INFINITY
			for (const q of st.stops) {
				for (const v of st.closed ? [q - st.length, q, q + st.length] : [q]) {
					if (v < s - 1e-6 && v > prevS) prevS = v
					if (v > s + 1e-6 && v < nextS) nextS = v
				}
			}
			const reach = full / (2 * Math.max(0.2, c.sin)) + width * 0.6
			const back = Math.min(reach, (s - prevS) * 0.48)
			const fwd = Math.min(reach, (nextS - s) * 0.48)
			const piece = slice(st, s - back, s + fwd)
			const core = slice(st, s - back * 0.3, s + fwd * 0.3)
			context.save()
			context.shadowColor = "rgba(0,0,0,0.6)"
			context.shadowBlur = width * 0.7
			context.shadowOffsetX = width * 0.15
			context.shadowOffsetY = width * 0.25
			stroke(core, false, full, css(ink))
			context.restore()
			drawRibbon(piece, false, st.color)
		}

		// Grain and a soft vignette
		const pattern = context.createPattern(grain, "repeat")
		if (pattern) {
			context.globalCompositeOperation = "overlay"
			context.globalAlpha = 0.18
			context.fillStyle = pattern
			context.fillRect(0, 0, w, h)
			context.globalAlpha = 1
		}
		const vignette = context.createRadialGradient(
			w / 2,
			h / 2,
			Math.min(w, h) * 0.3,
			w / 2,
			h / 2,
			Math.hypot(w, h) * 0.62,
		)
		vignette.addColorStop(0, "rgba(0,0,0,0)")
		vignette.addColorStop(1, "rgba(0,0,0,0.3)")
		context.globalCompositeOperation = "multiply"
		context.fillStyle = vignette
		context.fillRect(0, 0, w, h)
		context.globalCompositeOperation = "source-over"
		context.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_girih",
	})
}

new p5(sketch)
