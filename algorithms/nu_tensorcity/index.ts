import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import { paletteToRgb, type Rgb } from "../../helpers/paletteGradient.ts"

// A street map grown from a tensor field, after Chen et al., "Interactive procedural street
// modeling". A handful of basis fields (straight grids at random angles, radial or spiral
// centres) are blended with weights that fall off with distance, and a noise field turns the
// result. Roads are hyperstreamlines of that field: lines that follow its major or its minor
// direction, traced from seeds taken along the roads already there, and stopped when they
// come closer than a separation distance to a road of the same direction. Main roads come
// first with a wide separation, then streets, then lanes where the density field is high; a
// road that stops near another reaches forward to join it, radial centres get a roundabout,
// and the dead ends left over are cut back to their last crossing. Water (a coast, lakes or a
// river) stops the streets, main roads cross it on short bridges, and park zones keep the
// streets out. The roads are rasterized, the blocks between them found by a flood fill and
// painted flat over the roads and water, with a soft shadow under every block, contour lines
// along the shore and paper grain over all. Each picture draws its own field (grids, rings,
// spirals, noise), density, water, frame (full page, inset sheet or round map), number of
// road levels, color scheme for the roads and rule for the block colors (noise regions,
// rings around the centres, block size, two tones or random).
// Drawn in a space 960 units high.

type Basis = {
	x: number
	y: number
	radial: boolean
	angle: number
	decay: number
	strength: number
}

// A traced road: points, their arc positions from the seed, and why each end stopped
type Road = {
	id: number
	fam: number
	level: number
	pts: number[]
	pos: number[]
	ends: [string, string]
}

type Clip = "full" | "inset" | "circle"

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
	const clamp01 = (v: number): number => Math.min(1, Math.max(0, v))

	const pick = <T>(items: readonly T[]): T =>
		items[Math.floor(p.random(items.length)) % items.length]

	const generate = (): void => {
		p.randomSeed(seed)
		const w = p.width
		const h = p.height
		const unit = Math.min(w, h) / 960
		const density = p.pixelDensity()
		const W = Math.round(w * density)
		const H = Math.round(h * density)

		// ---- Frame ----
		const clip: Clip = pick<Clip>(["full", "full", "inset", "circle"])
		const inset = p.random(40, 70) * unit
		const cx = w / 2
		const cy = h / 2
		const radius = Math.min(w, h) / 2 - p.random(40, 70) * unit
		// Signed distance to the frame's edge, positive inside
		const clipDist = (x: number, y: number): number => {
			if (clip === "circle") return radius - Math.hypot(x - cx, y - cy)
			const m = clip === "inset" ? inset : -4 * unit
			return Math.min(x - m, w - m - x, y - m, h - m - y)
		}

		// ---- Tensor field ----
		const bases: Basis[] = []
		const composition = pick(["grids", "mixed", "mixed", "radial", "single"])
		const count =
			composition === "single"
				? 1
				: p.floor(p.random(2, composition === "radial" ? 4 : 6))
		const spin = p.random(1) < 0.3 ? p.random(-0.6, 0.6) : 0
		for (let k = 0; k < count; k++) {
			const radial =
				composition === "radial"
					? k === 0 || p.random(1) < 0.5
					: composition === "mixed"
						? p.random(1) < 0.35
						: composition === "single"
							? p.random(1) < 0.5
							: false
			bases.push({
				x: p.random(-0.1, 1.1) * w,
				y: p.random(-0.1, 1.1) * h,
				radial,
				angle: radial ? spin : p.random(Math.PI),
				decay: p.random(0.2, 0.55) * Math.min(w, h) * (count === 1 ? 3 : 1),
				strength: p.random(0.6, 1.4),
			})
		}
		const globalAngle = p.random(Math.PI)
		const noiseAmount = pick([0, 0.15, 0.35, 0.6, 0.9])
		const noiseFreq = p.random(0.0008, 0.0025) / unit
		const nox = p.random(1000)
		const noy = p.random(1000)
		const fieldAngle = (x: number, y: number): number | null => {
			let tx = 0.04 * Math.cos(2 * globalAngle)
			let ty = 0.04 * Math.sin(2 * globalAngle)
			for (const b of bases) {
				const dx = x - b.x
				const dy = y - b.y
				const wgt =
					b.strength * Math.exp(-(dx * dx + dy * dy) / (b.decay * b.decay))
				const a = b.radial ? Math.atan2(dy, dx) + b.angle : b.angle
				tx += wgt * Math.cos(2 * a)
				ty += wgt * Math.sin(2 * a)
			}
			if (tx * tx + ty * ty < 1e-6) return null
			let angle = Math.atan2(ty, tx) / 2
			if (noiseAmount > 0) {
				angle +=
					noiseAmount * simplexNoise(nox + x * noiseFreq, noy + y * noiseFreq)
			}
			return angle
		}

		// ---- Density: separation multiplier, small where the city is dense ----
		const densityMode = pick(["centres", "noise", "even"])
		const dnx = p.random(1000)
		const dny = p.random(1000)
		const dFreq = p.random(0.001, 0.002) / unit
		const core = { x: p.random(0.2, 0.8) * w, y: p.random(0.2, 0.8) * h }
		const coreR = p.random(0.3, 0.6) * Math.min(w, h)
		const densityAt = (x: number, y: number): number => {
			if (densityMode === "even") return 0.75
			if (densityMode === "noise") {
				return clamp01(
					simplexNoise(dnx + x * dFreq, dny + y * dFreq) * 0.7 + 0.55,
				)
			}
			const d = Math.hypot(x - core.x, y - core.y) / coreR
			return clamp01(Math.exp(-d * d) * 1.1)
		}
		const levels = p.random(1) < 0.65 ? 3 : 2
		const sepScale = p.random(0.75, 1.3)
		const baseSep = [
			p.random(130, 220),
			p.random(38, 60),
			p.random(17, 24),
		].map((v) => v * unit * sepScale)
		const sepAt = (x: number, y: number, level: number): number => {
			const d = densityAt(x, y)
			if (level === 0) return baseSep[0] * (1.3 - d * 0.5)
			if (level === 2) return baseSep[2] * (0.8 + (1 - d) * 4)
			return baseSep[1] * (0.7 + (1 - d) * 1.2)
		}

		// ---- Water ----
		const waterMode = pick(["none", "none", "coast", "lakes", "river"])
		const gridStep = 4 * unit
		const gw = Math.ceil(w / gridStep) + 2
		const gh = Math.ceil(h / gridStep) + 2
		const water = new Float32Array(gw * gh).fill(-1e3)
		if (waterMode !== "none") {
			const wx = p.random(1000)
			const wy = p.random(1000)
			const wf = p.random(0.0012, 0.0024) / unit
			const coastAngle = p.random(Math.PI * 2)
			const ca = Math.cos(coastAngle)
			const sa = Math.sin(coastAngle)
			const coastAt = p.random(0.2, 0.35) * Math.min(w, h)
			const lakeLevel = p.random(0.35, 0.5)
			// River: a meandering line across the page
			const river: Array<[number, number]> = []
			const riverW = p.random(25, 60) * unit
			if (waterMode === "river") {
				const a = p.random(Math.PI)
				const along: [number, number] = [Math.cos(a), Math.sin(a)]
				const ox = p.random(0.3, 0.7) * w
				const oy = p.random(0.3, 0.7) * h
				const reach = Math.hypot(w, h)
				const amp = p.random(60, 200) * unit
				const freq = p.random(1.5, 4)
				const phase = p.random(10)
				for (let s = -1; s <= 1; s += 0.004) {
					const off =
						Math.sin(s * freq * Math.PI + phase) * amp +
						simplexNoise(wx + s * 3, wy) * amp * 0.5
					river.push([
						ox + along[0] * s * reach - along[1] * off,
						oy + along[1] * s * reach + along[0] * off,
					])
				}
			}
			for (let j = 0; j < gh; j++) {
				for (let i = 0; i < gw; i++) {
					const x = (i - 1) * gridStep
					const y = (j - 1) * gridStep
					let f: number
					if (waterMode === "coast") {
						const edge = Math.max(Math.abs(ca) * w, Math.abs(sa) * h) / 2
						const t = (x - w / 2) * ca + (y - h / 2) * sa
						f =
							t -
							(edge - coastAt) +
							simplexNoise(wx + x * wf, wy + y * wf) * 90 * unit
					} else if (waterMode === "lakes") {
						f =
							(simplexNoise(wx + x * wf, wy + y * wf) * 0.5 +
								0.5 -
								(1 - lakeLevel)) *
							600 *
							unit
					} else {
						let best = 1e9
						for (let k = 0; k < river.length - 1; k++) {
							const [ax, ay] = river[k]
							const [bx, by] = river[k + 1]
							const vx = bx - ax
							const vy = by - ay
							const t = clamp01(
								((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy),
							)
							const dx = x - ax - vx * t
							const dy = y - ay - vy * t
							const d = dx * dx + dy * dy
							if (d < best) best = d
						}
						f = riverW / 2 - Math.sqrt(best)
					}
					water[j * gw + i] = f
				}
			}
		}
		// Bilinear sample of the water field, in units of length (water where positive)
		const waterAt = (x: number, y: number): number => {
			const gx = Math.min(Math.max(x / gridStep + 1, 0), gw - 1.001)
			const gy = Math.min(Math.max(y / gridStep + 1, 0), gh - 1.001)
			const i = Math.floor(gx)
			const j = Math.floor(gy)
			const fx = gx - i
			const fy = gy - j
			const a = water[j * gw + i]
			const b = water[j * gw + i + 1]
			const c = water[(j + 1) * gw + i]
			const d = water[(j + 1) * gw + i + 1]
			return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy
		}

		// ---- Park zones: the streets stay out ----
		const parkZones = p.random(1) < 0.5
		const pkx = p.random(1000)
		const pky = p.random(1000)
		const pkf = p.random(0.002, 0.004) / unit
		const parkLevel = p.random(0.7, 0.8)
		const inPark = (x: number, y: number): boolean =>
			parkZones &&
			simplexNoise(pkx + x * pkf, pky + y * pkf) * 0.5 + 0.5 > parkLevel

		// ---- Streamlines ----
		const cell = 14 * unit
		const cols = Math.ceil(w / cell) + 1
		const rows = Math.ceil(h / cell) + 1
		// Per family, per grid cell: flat [x, y, lineId, arcPos, ...]
		const grids: number[][][] = [0, 1].map(() =>
			Array.from({ length: cols * rows }, (): number[] => []),
		)
		const deadLines = new Set<number>()
		const cellOf = (x: number, y: number): number => {
			const i = Math.min(cols - 1, Math.max(0, Math.floor(x / cell)))
			const j = Math.min(rows - 1, Math.max(0, Math.floor(y / cell)))
			return j * cols + i
		}
		const nearest = (
			x: number,
			y: number,
			fam: number,
			r: number,
			line = -1,
			pos = 0,
			ignore = 0,
		): number => {
			const reach = Math.ceil(r / cell)
			const ci = Math.floor(x / cell)
			const cj = Math.floor(y / cell)
			let best = r * r
			const grid = grids[fam]
			for (
				let j = Math.max(0, cj - reach);
				j <= Math.min(rows - 1, cj + reach);
				j++
			) {
				for (
					let i = Math.max(0, ci - reach);
					i <= Math.min(cols - 1, ci + reach);
					i++
				) {
					const list = grid[j * cols + i]
					for (let k = 0; k < list.length; k += 4) {
						if (list[k + 2] === line && Math.abs(list[k + 3] - pos) < ignore)
							continue
						if (deadLines.has(list[k + 2])) continue
						const dx = list[k] - x
						const dy = list[k + 1] - y
						const d = dx * dx + dy * dy
						if (d < best) best = d
					}
				}
			}
			return Math.sqrt(best)
		}

		const roads: Road[] = []
		const step = 2.5 * unit
		const bridgeMax = p.random(60, 160) * unit
		const outside = (x: number, y: number): boolean => clipDist(x, y) < 0

		const dirAt = (
			x: number,
			y: number,
			fam: number,
			px: number,
			py: number,
		): [number, number] | null => {
			const a = fieldAngle(x, y)
			if (a === null) return null
			const b = a + fam * Math.PI * 0.5
			let dx = Math.cos(b)
			let dy = Math.sin(b)
			if (dx * px + dy * py < 0) {
				dx = -dx
				dy = -dy
			}
			return [dx, dy]
		}

		// Radial centres get a roundabout: roads stop on its ring
		const roundabouts = bases
			.filter(
				(b) =>
					b.radial && clipDist(b.x, b.y) > 40 * unit && waterAt(b.x, b.y) < 0,
			)
			.map((b) => ({ x: b.x, y: b.y, r: p.random(14, 30) * unit }))
		const roundaboutAt = (
			x: number,
			y: number,
		): (typeof roundabouts)[number] | null => {
			for (const r of roundabouts)
				if (Math.hypot(x - r.x, y - r.y) < r.r) return r
			return null
		}

		let nextLine = 0
		const trace = (
			sx: number,
			sy: number,
			fam: number,
			level: number,
		): Road | null => {
			const id = nextLine++
			const halves: number[][] = []
			const halfPos: number[][] = []
			const reasons: string[] = []
			const a0 = fieldAngle(sx, sy)
			if (a0 === null) return null
			const b0 = a0 + fam * Math.PI * 0.5
			const maxSteps = Math.ceil((Math.hypot(w, h) * 1.5) / step)
			for (const sign of [1, -1]) {
				const pts: number[] = []
				const ps: number[] = []
				let x = sx
				let y = sy
				let px = Math.cos(b0) * sign
				let py = Math.sin(b0) * sign
				let pos = 0
				let waterRun = -1
				let stopped = "end"
				for (let n = 0; n < maxSteps; n++) {
					const d1 = dirAt(x, y, fam, px, py)
					if (!d1) break
					const d2 = dirAt(
						x + d1[0] * step * 0.5,
						y + d1[1] * step * 0.5,
						fam,
						d1[0],
						d1[1],
					)
					if (!d2) break
					const nx = x + d2[0] * step
					const ny = y + d2[1] * step
					pos += step * sign
					if (outside(nx, ny)) {
						pts.push(nx, ny)
						ps.push(pos)
						stopped = "edge"
						break
					}
					const ring = roundaboutAt(nx, ny)
					if (ring) {
						const a = Math.atan2(ny - ring.y, nx - ring.x)
						pts.push(
							ring.x + Math.cos(a) * ring.r,
							ring.y + Math.sin(a) * ring.r,
						)
						ps.push(pos)
						stopped = "joined"
						break
					}
					const wet = waterAt(nx, ny) > 0
					if (wet) {
						if (level > 0) {
							pts.push(nx, ny)
							ps.push(pos)
							stopped = "water"
							break
						}
						if (waterRun < 0) waterRun = pts.length
						if ((pts.length - waterRun) * 0.5 * step > bridgeMax) {
							pts.length = waterRun
							ps.length = waterRun / 2
							stopped = "water"
							break
						}
					} else waterRun = -1
					if (level > 0 && inPark(nx, ny)) {
						pts.push(nx, ny)
						ps.push(pos)
						stopped = "park"
						break
					}
					const sep = sepAt(nx, ny, level) * 0.5
					if (nearest(nx, ny, fam, sep, id, pos, sep * 3) < sep) {
						stopped = "close"
						break
					}
					if (pts.length > 40 && Math.hypot(nx - sx, ny - sy) < step * 1.2) {
						pts.push(sx, sy)
						ps.push(pos)
						stopped = "loop"
						break
					}
					pts.push(nx, ny)
					ps.push(pos)
					const list = grids[fam][cellOf(nx, ny)]
					list.push(nx, ny, id, pos)
					x = nx
					y = ny
					px = d2[0]
					py = d2[1]
				}
				// A road that stops near another reaches forward to join a crossing road
				if (stopped === "close" || stopped === "end") {
					const reach = sepAt(x, y, level) * 0.75
					for (let s = step; s < reach; s += step) {
						const ex = x + px * s
						const ey = y + py * s
						if (outside(ex, ey) || waterAt(ex, ey) > 0) break
						if (
							nearest(ex, ey, 1 - fam, step) < step ||
							nearest(ex, ey, fam, step, id, pos, reach * 3) < step
						) {
							pts.push(ex, ey)
							ps.push(pos + s * sign)
							stopped = "joined"
							break
						}
					}
				}
				halves.push(pts)
				halfPos.push(ps)
				reasons.push(stopped)
			}
			const back: number[] = []
			for (let k = halves[1].length - 2; k >= 0; k -= 2)
				back.push(halves[1][k], halves[1][k + 1])
			const pts = [...back, sx, sy, ...halves[0]]
			const pos = [...[...halfPos[1]].reverse(), 0, ...halfPos[0]]
			const minLength = level === 0 ? 60 * unit : sepAt(sx, sy, level) * 0.6
			if ((pts.length / 2) * step < minLength) {
				deadLines.add(id)
				return null
			}
			grids[fam][cellOf(sx, sy)].push(sx, sy, id, 0)
			return { id, fam, level, pts, pos, ends: [reasons[1], reasons[0]] }
		}

		const canSeed = (
			x: number,
			y: number,
			fam: number,
			level: number,
		): boolean =>
			!outside(x, y) &&
			waterAt(x, y) < 0 &&
			!roundaboutAt(x, y) &&
			!(level > 0 && inPark(x, y)) &&
			nearest(x, y, fam, sepAt(x, y, level)) >= sepAt(x, y, level)

		for (let level = 0; level < levels; level++) {
			const queue: Array<[number, number, number]> = []
			if (level === 0) {
				for (const b of bases) {
					queue.push([b.x, b.y, 0], [b.x, b.y, 1])
				}
				for (const ring of roundabouts) {
					const turn = p.random(Math.PI * 2)
					for (let k = 0; k < 8; k++) {
						const a = turn + (k / 8) * Math.PI * 2
						const x = ring.x + Math.cos(a) * ring.r * 1.4
						const y = ring.y + Math.sin(a) * ring.r * 1.4
						queue.push([x, y, 0], [x, y, 1])
					}
				}
				for (let k = 0; k < 6; k++) {
					queue.push([p.random(w), p.random(h), k % 2])
				}
			} else {
				for (const road of [...roads]) {
					const gap = Math.max(2, Math.round(baseSep[level] / step / 2))
					for (let k = 0; k < road.pts.length; k += gap * 2) {
						queue.push(
							[road.pts[k], road.pts[k + 1], 0],
							[road.pts[k], road.pts[k + 1], 1],
						)
					}
				}
			}
			const fill = (): void => {
				for (let q = 0; q < queue.length && q < 60000; q++) {
					const [x, y, fam] = queue[q]
					if (!canSeed(x, y, fam, level)) continue
					const road = trace(x, y, fam, level)
					if (!road) continue
					roads.push(road)
					const gap = Math.max(2, Math.round(sepAt(x, y, level) / step / 2))
					for (let k = 0; k < road.pts.length; k += gap * 2) {
						const rx = road.pts[k]
						const ry = road.pts[k + 1]
						queue.push([rx, ry, 1 - fam])
					}
				}
				queue.length = 0
			}
			fill()
			// Random seeds fill the gaps the seeds along the roads did not reach
			for (let k = 0; k < 400; k++)
				queue.push([p.random(w), p.random(h), k % 2])
			fill()
		}

		// Dead ends go: each end that joins nothing is cut back to its last crossing
		const keepEnd = new Set(["edge", "water", "loop"])
		const crossed = (road: Road, k: number): boolean => {
			const x = road.pts[k * 2]
			const y = road.pts[k * 2 + 1]
			const r = step * 1.1
			if (roundabouts.some((o) => Math.hypot(x - o.x, y - o.y) < o.r + r)) {
				return true
			}
			return (
				nearest(x, y, 1 - road.fam, r, road.id, 0, Infinity) < r ||
				nearest(x, y, road.fam, r, road.id, 0, Infinity) < r
			)
		}
		// The grids are rebuilt from what is left before each pass, so that cut parts and
		// dropped roads no longer count as crossings
		for (let pass = 0; pass < 3; pass++) {
			for (const grid of grids) for (const list of grid) list.length = 0
			deadLines.clear()
			for (const road of roads) {
				for (let k = 0; k < road.pos.length; k++) {
					const x = road.pts[k * 2]
					const y = road.pts[k * 2 + 1]
					grids[road.fam][cellOf(x, y)].push(x, y, road.id, k)
				}
			}
			let changed = false
			for (const road of roads) {
				const n = road.pos.length
				let first = 0
				let last = n - 1
				if (!keepEnd.has(road.ends[0])) {
					while (first < n && !crossed(road, first)) first++
				}
				if (!keepEnd.has(road.ends[1])) {
					while (last >= 0 && !crossed(road, last)) last--
				}
				if ((last - first) * step < 14 * unit) {
					deadLines.add(road.id)
					changed = true
				} else if (first > 0 || last < n - 1) {
					road.pts = road.pts.slice(first * 2, last * 2 + 2)
					road.pos = road.pos.slice(first, last + 1)
					changed = true
				}
			}
			const alive = roads.filter((r) => !deadLines.has(r.id))
			roads.length = 0
			roads.push(...alive)
			if (!changed) break
		}
		for (const ring of roundabouts) {
			const pts: number[] = []
			for (let k = 0; k <= 48; k++) {
				const a = (k / 48) * Math.PI * 2
				pts.push(ring.x + Math.cos(a) * ring.r, ring.y + Math.sin(a) * ring.r)
			}
			roads.push({
				id: -1,
				fam: 0,
				level: 0,
				pts,
				pos: [],
				ends: ["loop", "loop"],
			})
		}

		// ---- Colors ----
		const sorted = paletteToRgb(p, colors).sort(
			(a, b) => luminance(a) - luminance(b),
		)
		const darkest = sorted[0]
		const lightest = sorted[sorted.length - 1]
		const ink = mix(darkest, BLACK, luminance(darkest) > 90 ? 0.6 : 0.25)
		const paper =
			luminance(lightest) > 170
				? mix(lightest, WHITE, 0.3)
				: mix(lightest, [244, 238, 226], 0.8)
		const accents = sorted.length > 3 ? sorted.slice(1) : sorted
		const shuffled = [...accents].sort(() => p.random(-1, 1))
		const score = (c: Rgb, k: number): number =>
			c[k] - (c[0] + c[1] + c[2] - c[k]) / 2
		const bluest = [...sorted].sort((a, b) => score(b, 2) - score(a, 2))[0]
		const greenest = [...sorted].sort((a, b) => score(b, 1) - score(a, 1))[0]
		const waterColor = mix(bluest, paper, score(bluest, 2) > 30 ? 0.15 : 0.45)
		const parkBase = greenest === bluest ? pick(shuffled) : greenest
		const parkColor = mix(parkBase, paper, 0.35)
		// Blocks leave the colors of water and parks alone when the palette has enough others
		let order = shuffled
		const others = shuffled.filter(
			(c) => c !== parkBase && (waterMode === "none" || c !== bluest),
		)
		if (others.length >= 3) order = others

		const scheme = pick(["paper", "paper", "ink", "quiet", "duo"])
		const street: Rgb =
			scheme === "ink" || scheme === "quiet" ? mix(ink, paper, 0.08) : paper
		const mainRoad: Rgb =
			scheme === "ink"
				? mix(pick(order), paper, 0.2)
				: scheme === "quiet"
					? pick(order)
					: ink
		const blockScheme = pick(["noise", "rings", "random", "size", "twoTone"])
		const duo = [order[0], order[1 % order.length]]
		const bnx = p.random(1000)
		const bny = p.random(1000)
		const bf = p.random(0.0015, 0.004) / unit

		// ---- Road mask ----
		const widths = [p.random(8, 14), p.random(3.5, 6), p.random(2, 3)].map(
			(v) => v * unit,
		)
		const mask = document.createElement("canvas")
		mask.width = W
		mask.height = H
		const mctx = mask.getContext("2d", { willReadFrequently: true })
		if (!mctx) return
		mctx.scale(density, density)
		mctx.lineCap = "round"
		mctx.lineJoin = "round"
		mctx.strokeStyle = "#000"
		const strokeRoad = (ctx: CanvasRenderingContext2D, road: Road): void => {
			ctx.beginPath()
			ctx.moveTo(road.pts[0], road.pts[1])
			for (let k = 2; k < road.pts.length; k += 2)
				ctx.lineTo(road.pts[k], road.pts[k + 1])
			ctx.stroke()
		}
		for (const road of roads) {
			mctx.lineWidth = widths[road.level]
			strokeRoad(mctx, road)
		}
		const roadAlpha = mctx.getImageData(0, 0, W, H).data

		// Water and frame coverage per pixel, antialiased over one pixel
		const N = W * H
		const wetCover = new Float32Array(N)
		const frameCover = new Float32Array(N)
		for (let j = 0; j < H; j++) {
			const y = (j + 0.5) / density
			for (let i = 0; i < W; i++) {
				const x = (i + 0.5) / density
				const k = j * W + i
				frameCover[k] = clamp01(0.5 + clipDist(x, y) * density)
				if (waterMode !== "none") {
					const f = waterAt(x, y)
					if (f > -3 * gridStep && f < 3 * gridStep) {
						const gx = (waterAt(x + 1, y) - waterAt(x - 1, y)) / 2
						const gy = (waterAt(x, y + 1) - waterAt(x, y - 1)) / 2
						const g = Math.max(1e-3, Math.hypot(gx, gy))
						wetCover[k] = clamp01(0.5 + (f / g) * density)
					} else wetCover[k] = f > 0 ? 1 : 0
				}
			}
		}

		// ---- Blocks: flood fill of what the roads, water and frame leave ----
		const labels = new Int32Array(N).fill(-1)
		const stack = new Int32Array(N)
		const areas: number[] = []
		const sumX: number[] = []
		const sumY: number[] = []
		const open = (k: number): boolean =>
			roadAlpha[k * 4 + 3] < 128 && wetCover[k] < 0.5 && frameCover[k] >= 0.5
		for (let start = 0; start < N; start++) {
			if (labels[start] !== -1 || !open(start)) continue
			const id = areas.length
			let top = 0
			stack[top++] = start
			labels[start] = id
			let area = 0
			let ax = 0
			let ay = 0
			while (top > 0) {
				const k = stack[--top]
				const i = k % W
				const j = (k - i) / W
				area++
				ax += i
				ay += j
				if (i > 0 && labels[k - 1] === -1 && open(k - 1)) {
					labels[k - 1] = id
					stack[top++] = k - 1
				}
				if (i < W - 1 && labels[k + 1] === -1 && open(k + 1)) {
					labels[k + 1] = id
					stack[top++] = k + 1
				}
				if (j > 0 && labels[k - W] === -1 && open(k - W)) {
					labels[k - W] = id
					stack[top++] = k - W
				}
				if (j < H - 1 && labels[k + W] === -1 && open(k + W)) {
					labels[k + W] = id
					stack[top++] = k + W
				}
			}
			areas.push(area)
			sumX.push(ax / area / density)
			sumY.push(ay / area / density)
		}
		// Edge pixels half covered by a road take the label of a block next to them
		for (let pass = 0; pass < 2; pass++) {
			const grow: number[] = []
			for (let k = 0; k < N; k++) {
				if (labels[k] !== -1 || roadAlpha[k * 4 + 3] === 255) continue
				if (frameCover[k] <= 0 || wetCover[k] >= 1) continue
				const i = k % W
				let l = -1
				if (i > 0 && labels[k - 1] >= 0) l = labels[k - 1]
				else if (i < W - 1 && labels[k + 1] >= 0) l = labels[k + 1]
				else if (k >= W && labels[k - W] >= 0) l = labels[k - W]
				else if (k + W < N && labels[k + W] >= 0) l = labels[k + W]
				if (l >= 0) grow.push(k, l)
			}
			for (let g = 0; g < grow.length; g += 2) labels[grow[g]] = grow[g + 1]
		}

		// ---- Block colors ----
		const minArea = (4 * unit * density) ** 2
		const typical = (baseSep[Math.min(levels - 1, 1)] * density) ** 2
		const blockColor: Rgb[] = []
		const isPark: boolean[] = []
		const sparse = p.random(0.15, 0.35)
		for (let b = 0; b < areas.length; b++) {
			const x = sumX[b]
			const y = sumY[b]
			const n = simplexNoise(bnx + x * bf, bny + y * bf) * 0.5 + 0.5
			let c: Rgb
			if (blockScheme === "rings") {
				let best = 1e9
				for (const bs of bases)
					best = Math.min(best, Math.hypot(x - bs.x, y - bs.y))
				const ring = Math.floor(best / (baseSep[0] * 0.9) + p.random(-0.3, 0.3))
				c = order[Math.abs(ring) % order.length]
			} else if (blockScheme === "random") {
				c = pick(order)
			} else if (blockScheme === "size") {
				const r = Math.log(areas[b] / typical + 1e-3)
				c =
					order[
						Math.max(
							0,
							Math.min(
								order.length - 1,
								Math.floor((r + 2.5) * order.length * 0.25),
							),
						)
					]
			} else if (blockScheme === "twoTone") {
				c = n > 0.5 ? duo[0] : duo[1]
				if (p.random(1) < 0.15) c = pick(order)
			} else {
				c =
					order[
						Math.abs(Math.floor(n * order.length * 1.3 + p.random(-0.4, 0.4))) %
							order.length
					]
				if (p.random(1) < 0.1) c = pick(order)
			}
			if (scheme === "quiet") {
				c = p.random(1) < sparse ? c : mix(c, paper, p.random(0.72, 0.88))
			} else if (scheme === "duo") {
				c = n > 0.5 ? duo[0] : mix(duo[1], paper, 0.5)
				if (p.random(1) < 0.12) c = pick(order)
			}
			// A small step in value so that neighbours of one color stay apart
			c = mix(c, p.random(1) < 0.5 ? WHITE : BLACK, p.random(0, 0.1))
			const park =
				inPark(x, y) || (areas[b] > typical * 0.4 && p.random(1) < 0.06)
			isPark.push(park)
			blockColor.push(park ? mix(parkColor, BLACK, p.random(0, 0.08)) : c)
		}

		// ---- Layers ----
		const hatch = pick(["lines", "dots", "flat"])
		const hatchAngle = p.random(Math.PI)
		const hca = Math.cos(hatchAngle)
		const hsa = Math.sin(hatchAngle)
		const period = 5 * unit * density
		const parkInk = mix(parkColor, ink, 0.35)
		const ripple = mix(waterColor, paper, 0.45)
		const rippleGap = p.random(6, 10) * unit
		const blocksImage = new ImageData(W, H)
		const waterImage = new ImageData(W, H)
		const bd = blocksImage.data
		const wd = waterImage.data
		for (let k = 0; k < N; k++) {
			const o = k * 4
			const frame = frameCover[k]
			const wet = wetCover[k]
			if (wet > 0 && frame > 0) {
				let c = waterColor
				// Contour lines along the shore
				const i = k % W
				const x = (i + 0.5) / density
				const y = ((k - i) / W + 0.5) / density
				const f = waterAt(x, y)
				if (f > rippleGap * 0.5 && f < rippleGap * 4.5) {
					const gx = (waterAt(x + 1, y) - waterAt(x - 1, y)) / 2
					const gy = (waterAt(x, y + 1) - waterAt(x, y - 1)) / 2
					const sd = f / Math.max(1e-3, Math.hypot(gx, gy))
					const t = sd / rippleGap
					const dist = Math.abs(t - Math.round(t)) * rippleGap * density
					const fade = 1 - t / 5
					const line = clamp01(0.9 * unit * density + 0.5 - dist) * fade
					if (line > 0) c = mix(c, ripple, line)
				}
				wd[o] = c[0]
				wd[o + 1] = c[1]
				wd[o + 2] = c[2]
				wd[o + 3] = 255 * wet * frame
			}
			const l = labels[k]
			if (l < 0 || areas[l] < minArea) continue
			let c = blockColor[l]
			if (isPark[l] && hatch !== "flat") {
				const i = k % W
				const j = (k - i) / W
				let dist: number
				if (hatch === "lines") {
					const s = (i * hca + j * hsa) / period
					dist = Math.abs(s - Math.round(s)) * period
					c = mix(c, parkInk, clamp01(0.6 * density + 0.5 - dist) * 0.6)
				} else {
					const u = (i * hca + j * hsa) / period
					const v = (j * hca - i * hsa) / period
					const du = (u - Math.round(u)) * period
					const dv = (v - Math.round(v)) * period
					dist = Math.hypot(du, dv)
					c = mix(c, parkInk, clamp01(1.1 * density + 0.5 - dist) * 0.7)
				}
			}
			const alpha = (1 - roadAlpha[o + 3] / 255) * (1 - wet) * frame
			bd[o] = c[0]
			bd[o + 1] = c[1]
			bd[o + 2] = c[2]
			bd[o + 3] = 255 * alpha
		}
		const layer = (image: ImageData): HTMLCanvasElement => {
			const canvas = document.createElement("canvas")
			canvas.width = W
			canvas.height = H
			canvas.getContext("2d")?.putImageData(image, 0, 0)
			return canvas
		}

		// ---- Compose ----
		const framePath = (ctx: CanvasRenderingContext2D): void => {
			ctx.beginPath()
			if (clip === "circle") ctx.arc(cx, cy, radius, 0, Math.PI * 2)
			else if (clip === "inset")
				ctx.rect(inset, inset, w - inset * 2, h - inset * 2)
			else ctx.rect(0, 0, w, h)
		}
		context.save()
		context.fillStyle = css(paper)
		context.fillRect(0, 0, w, h)
		// Shadow of the sheet on the paper
		if (clip !== "full") {
			context.shadowColor = "rgba(0,0,0,0.3)"
			context.shadowBlur = 18 * unit * density
			context.shadowOffsetX = 4 * unit * density
			context.shadowOffsetY = 6 * unit * density
		}
		framePath(context)
		context.fillStyle = css(street)
		context.fill()
		context.restore()

		context.drawImage(layer(waterImage), 0, 0, w, h)

		// Shore line
		if (waterMode !== "none") {
			context.save()
			framePath(context)
			context.clip()
			context.beginPath()
			const at = (i: number, j: number): number => water[j * gw + i]
			const cross = (a: number, b: number): number => a / (a - b)
			for (let j = 0; j < gh - 1; j++) {
				for (let i = 0; i < gw - 1; i++) {
					const v = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]
					const x0 = (i - 1) * gridStep
					const y0 = (j - 1) * gridStep
					const edges: Array<[number, number]> = []
					if (v[0] > 0 !== v[1] > 0)
						edges.push([x0 + cross(v[0], v[1]) * gridStep, y0])
					if (v[1] > 0 !== v[2] > 0)
						edges.push([x0 + gridStep, y0 + cross(v[1], v[2]) * gridStep])
					if (v[3] > 0 !== v[2] > 0)
						edges.push([x0 + cross(v[3], v[2]) * gridStep, y0 + gridStep])
					if (v[0] > 0 !== v[3] > 0)
						edges.push([x0, y0 + cross(v[0], v[3]) * gridStep])
					for (let e = 0; e + 1 < edges.length; e += 2) {
						context.moveTo(edges[e][0], edges[e][1])
						context.lineTo(edges[e + 1][0], edges[e + 1][1])
					}
				}
			}
			context.strokeStyle = css(mix(waterColor, ink, 0.55))
			context.lineWidth = 2.4 * unit
			context.stroke()
			context.restore()
		}

		// Main roads and bridges: a dark casing and the road over it
		context.save()
		framePath(context)
		context.clip()
		context.lineCap = "round"
		context.lineJoin = "round"
		const mains = roads.filter((r) => r.level === 0)
		for (const road of mains) {
			context.strokeStyle = css(mix(mainRoad, BLACK, 0.45))
			context.lineWidth = widths[0] + 2.5 * unit
			strokeRoad(context, road)
		}
		for (const road of mains) {
			context.strokeStyle = css(mainRoad)
			context.lineWidth = widths[0]
			strokeRoad(context, road)
		}
		if (p.random(1) < 0.5) {
			context.setLineDash([6 * unit, 6 * unit])
			context.strokeStyle = css(
				mix(mainRoad, scheme === "ink" ? BLACK : WHITE, 0.5),
				0.8,
			)
			context.lineWidth = Math.max(0.8, 1.1 * unit)
			for (const road of mains) strokeRoad(context, road)
			context.setLineDash([])
		}
		context.restore()

		// Blocks, each casting a soft shadow on the roads: the blocks' shape, darkened, drawn
		// small and stretched back up, which blurs it
		const blocks = layer(blocksImage)
		const shrink = Math.max(1, Math.round(2.5 * unit * density))
		const shade = document.createElement("canvas")
		shade.width = Math.ceil(W / shrink)
		shade.height = Math.ceil(H / shrink)
		const sctx = shade.getContext("2d")
		if (sctx) {
			sctx.drawImage(blocks, 0, 0, shade.width, shade.height)
			sctx.globalCompositeOperation = "source-in"
			sctx.fillStyle = scheme === "ink" ? "rgba(0,0,0,0.6)" : "rgba(0,0,0,0.3)"
			sctx.fillRect(0, 0, shade.width, shade.height)
			context.save()
			context.imageSmoothingEnabled = true
			context.imageSmoothingQuality = "high"
			context.drawImage(shade, 1.8 * unit, 2.6 * unit, w, h)
			context.restore()
		}
		context.drawImage(blocks, 0, 0, w, h)

		// Frame line
		if (clip !== "full") {
			framePath(context)
			context.strokeStyle = css(ink)
			context.lineWidth = 2.2 * unit
			context.stroke()
		}

		// Paper grain over everything: a tile of gray noise in overlay, one pixel per pixel
		if (!grain) grain = makeGrain()
		const pattern = context.createPattern(grain, "repeat")
		if (pattern) {
			pattern.setTransform(new DOMMatrix().scale(1 / density))
			context.save()
			context.globalCompositeOperation = "overlay"
			context.globalAlpha = 0.5
			context.fillStyle = pattern
			context.fillRect(0, 0, w, h)
			context.restore()
		}
	}

	// Gray noise around middle gray, from a hash of the pixel index
	let grain: HTMLCanvasElement | undefined
	const makeGrain = (): HTMLCanvasElement => {
		const size = 512
		const canvas = document.createElement("canvas")
		canvas.width = size
		canvas.height = size
		const ctx = canvas.getContext("2d")
		if (!ctx) return canvas
		const image = ctx.createImageData(size, size)
		for (let k = 0; k < size * size; k++) {
			let hash = Math.imul(k ^ 0x9e3779b9, 0x85ebca6b)
			hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35)
			hash ^= hash >>> 16
			const g = 128 + ((hash >>> 0) / 4294967296 - 0.5) * 36
			image.data[k * 4] = g
			image.data[k * 4 + 1] = g
			image.data[k * 4 + 2] = g
			image.data[k * 4 + 3] = 255
		}
		ctx.putImageData(image, 0, 0)
		return canvas
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_tensorcity",
	})
}

new p5(sketch)
