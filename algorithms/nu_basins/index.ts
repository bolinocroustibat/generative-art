import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	gradientColor,
	paletteToRgb,
	type Rgb,
} from "../../helpers/paletteGradient.ts"

// Basins of attraction. Every pixel is a starting point for a dynamical system that ends in
// one of a few attractors, and the pixel takes the colour of the attractor it reaches. Two
// systems: a root finder (Newton's method, relaxed by a complex factor, or Halley's method)
// on a polynomial whose roots are laid out at random, and a magnetic pendulum released at
// rest over three to six magnets of different strengths, held by a spring and slowed by
// friction, integrated until its energy traps it in one of the wells. The boundaries between
// basins are fractal. The time taken, ranked against a sample of the view, shades each basin:
// glowing cores and dark seams, stepped contour bands, a walk along the palette, or a pale
// engraving with inked contours, sometimes embossed as a relief lit from one side. The field
// is computed in blocks over several frames; a block whose corners and centre agree is filled
// by interpolation, so only the boundaries cost full resolution. The view is either the whole
// system or the busiest of a few zooms on a boundary, turned at random, shown full bleed, as
// an inset, a disc or a row of panels, with a few pendulum paths drawn over it now and then.

type Solver = (x: number, y: number) => void
type Shading = "glow" | "bands" | "gradient" | "engraving"
type Frame = "full" | "inset" | "disc" | "panels"

const STEP_BUDGET_MS = 40

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D

	// Field state, filled block row by block row in draw()
	let gw = 0
	let gh = 0
	let block = 6
	let blockRow = 0
	let basin = new Int8Array(0)
	let time = new Float32Array(0)
	let done = new Uint8Array(0)
	let solve: Solver = () => {}
	let outBasin = 0
	let outTime = 0
	let toPlane: (i: number, j: number) => [number, number] = () => [0, 0]
	let interpTol = 1
	let finished = true
	let finish: () => void = () => {}
	// When set, the pendulum records its path here
	let trace: number[] | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		context = p.drawingContext as CanvasRenderingContext2D
		context.canvas.dataset.done = "false"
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
	const CREAM: Rgb = [242, 234, 216]

	const weighted = <T>(items: ReadonlyArray<[T, number]>): T => {
		const total = items.reduce((s, [, wgt]) => s + wgt, 0)
		let r = p.random(total)
		for (const [item, wgt] of items) {
			r -= wgt
			if (r <= 0) return item
		}
		return items[items.length - 1][0]
	}

	// Attractor layouts in the unit disc
	const layout = (n: number): Array<[number, number]> => {
		const kind = weighted<string>([
			["random", 3],
			["ring", 2],
			["ringCentre", 2],
			["twoRings", 1],
			["arc", 1],
		])
		const pts: Array<[number, number]> = []
		const turn = p.random(Math.PI * 2)
		const jitter = p.random(0, 0.25)
		if (kind === "random") {
			let tries = 0
			while (pts.length < n) {
				const x = p.random(-1, 1)
				const y = p.random(-1, 1)
				if (x * x + y * y > 1) continue
				tries++
				const gap = tries > 2000 ? 0.1 : 0.45
				if (pts.some(([a, b]) => Math.hypot(a - x, b - y) < gap)) continue
				pts.push([x, y])
			}
		} else if (kind === "arc") {
			const bend = p.random(-1.2, 1.2)
			for (let k = 0; k < n; k++) {
				const u = (k / (n - 1)) * 2 - 1
				pts.push([u, bend * (u * u - 0.5) * 0.6 + p.random(-0.1, 0.1)])
			}
		} else {
			const centre = kind === "ringCentre" ? 1 : 0
			const inner = kind === "twoRings" ? Math.floor(n / 2) : 0
			if (centre) pts.push([p.random(-0.1, 0.1), p.random(-0.1, 0.1)])
			const outer = n - centre - inner
			for (let k = 0; k < outer; k++) {
				const a = turn + (k / outer) * Math.PI * 2 + p.random(-jitter, jitter)
				pts.push([Math.cos(a), Math.sin(a)])
			}
			for (let k = 0; k < inner; k++) {
				const a = turn + ((k + 0.5) / inner) * Math.PI * 2
				pts.push([Math.cos(a) * 0.4, Math.sin(a) * 0.4])
			}
		}
		const rot = p.random(Math.PI * 2)
		return pts.map(([x, y]) => [
			x * Math.cos(rot) - y * Math.sin(rot),
			x * Math.sin(rot) + y * Math.cos(rot),
		])
	}

	// Newton, relaxed Newton or Halley on the monic polynomial with the given roots
	const rootFinder = (
		roots: Array<[number, number]>,
		halley: boolean,
		ar: number,
		ai: number,
		maxIter: number,
	): Solver => {
		const deg = roots.length
		let cr = [1]
		let ci = [0]
		for (const [rr, ri] of roots) {
			const nr = new Array<number>(cr.length + 1).fill(0)
			const ni = new Array<number>(cr.length + 1).fill(0)
			for (let k = 0; k < cr.length; k++) {
				nr[k] += cr[k]
				ni[k] += ci[k]
				nr[k + 1] -= cr[k] * rr - ci[k] * ri
				ni[k + 1] -= cr[k] * ri + ci[k] * rr
			}
			cr = nr
			ci = ni
		}
		const rx = roots.map((r) => r[0])
		const ry = roots.map((r) => r[1])
		const eps2 = 1e-6
		const logEps = Math.log(eps2)
		return (x0: number, y0: number): void => {
			let zr = x0
			let zi = y0
			for (let n = 0; n < maxIter; n++) {
				let pr = cr[0]
				let pi = ci[0]
				let dr = 0
				let di = 0
				let er = 0
				let ei = 0
				for (let k = 1; k <= deg; k++) {
					let t = er * zr - ei * zi + dr
					ei = er * zi + ei * zr + di
					er = t
					t = dr * zr - di * zi + pr
					di = dr * zi + di * zr + pi
					dr = t
					t = pr * zr - pi * zi + cr[k]
					pi = pr * zi + pi * zr + ci[k]
					pr = t
				}
				let nr: number
				let ni: number
				let mr: number
				let mi: number
				if (halley) {
					// p p' / (p'^2 - p p''/2), and p''/2 is e
					nr = pr * dr - pi * di
					ni = pr * di + pi * dr
					mr = dr * dr - di * di - (pr * er - pi * ei)
					mi = 2 * dr * di - (pr * ei + pi * er)
				} else {
					nr = pr
					ni = pi
					mr = dr
					mi = di
				}
				const m2 = mr * mr + mi * mi
				if (m2 < 1e-300) break
				const qr = (nr * mr + ni * mi) / m2
				const qi = (ni * mr - nr * mi) / m2
				const pzr = zr
				const pzi = zi
				zr -= ar * qr - ai * qi
				zi -= ar * qi + ai * qr
				if (!(Math.abs(zr) < 1e6 && Math.abs(zi) < 1e6)) break
				for (let k = 0; k < deg; k++) {
					const dx = zr - rx[k]
					const dy = zi - ry[k]
					const d2 = dx * dx + dy * dy
					if (d2 < eps2) {
						const ex = pzr - rx[k]
						const ey = pzi - ry[k]
						const prev2 = Math.max(ex * ex + ey * ey, eps2 * 1.0001)
						const lp = Math.log(prev2)
						const ln = Math.log(Math.max(d2, 1e-300))
						const frac = Math.min(1, Math.max(0, (logEps - lp) / (ln - lp)))
						outBasin = k
						outTime = n + frac
						return
					}
				}
			}
			outBasin = -1
			outTime = maxIter
		}
	}

	// A pendulum over magnets: spring k towards the origin, friction b, magnets at height h.
	// Its rest points are the minima of the potential, found by descent from every magnet;
	// magnets too close together share one. The energy only falls, so the pendulum is caught
	// once it is near a minimum with an energy below the pass out of its well; the crossing
	// time, interpolated between steps, is smooth
	const pendulum = (
		mags: Array<[number, number]>,
		strength: number[],
		k: number,
		b: number,
		h: number,
		dt: number,
		maxSteps: number,
	): { solve: Solver; minima: Array<[number, number]> } => {
		const n = mags.length
		const mx = mags.map((m) => m[0])
		const my = mags.map((m) => m[1])
		const h2 = h * h
		const potential = (x: number, y: number): number => {
			let u = 0.5 * k * (x * x + y * y)
			for (let m = 0; m < n; m++) {
				u -= strength[m] / Math.sqrt((mx[m] - x) ** 2 + (my[m] - y) ** 2 + h2)
			}
			return u
		}
		const minima: Array<[number, number]> = []
		for (const [sx, sy] of mags) {
			let x = sx
			let y = sy
			const step = h2 * h * 0.3
			for (let q = 0; q < 3000; q++) {
				let fx = -k * x
				let fy = -k * y
				for (let m = 0; m < n; m++) {
					const dx = mx[m] - x
					const dy = my[m] - y
					const d2 = dx * dx + dy * dy + h2
					const inv = strength[m] / (d2 * Math.sqrt(d2))
					fx += dx * inv
					fy += dy * inv
				}
				x += fx * step
				y += fy * step
				if (fx * fx + fy * fy < 1e-10) break
			}
			if (!minima.some(([a, c]) => Math.hypot(a - x, c - y) < 0.02)) {
				minima.push([x, y])
			}
		}
		const count = minima.length
		const qx = minima.map((m) => m[0])
		const qy = minima.map((m) => m[1])
		// Caught halfway up the lowest straight-line pass to another minimum...
		const caught = minima.map(([x, y], m) => {
			const bottom = potential(x, y)
			let pass = bottom + 1
			for (let o = 0; o < count; o++) {
				if (o === m) continue
				let top = Number.NEGATIVE_INFINITY
				for (let q = 1; q < 32; q++) {
					const t = q / 32
					top = Math.max(
						top,
						potential(x + (qx[o] - x) * t, y + (qy[o] - y) * t),
					)
				}
				pass = Math.min(pass, top)
			}
			return bottom + (pass - bottom) * 0.5
		})
		// ... and only close to it, not on the far side of a boundary between wells
		const reach = minima.map(([x, y], m) => {
			let nearest = 2
			for (let o = 0; o < count; o++) {
				if (o !== m)
					nearest = Math.min(nearest, Math.hypot(qx[o] - x, qy[o] - y))
			}
			return (nearest * 0.4) ** 2
		})
		const solve = (x0: number, y0: number): void => {
			let x = x0
			let y = y0
			let vx = 0
			let vy = 0
			let previous = 0
			for (let s = 0; s < maxSteps; s++) {
				let ax = -k * x - b * vx
				let ay = -k * y - b * vy
				let u = 0.5 * k * (x * x + y * y)
				for (let m = 0; m < n; m++) {
					const dx = mx[m] - x
					const dy = my[m] - y
					const d2 = dx * dx + dy * dy + h2
					const root = Math.sqrt(d2)
					const inv = strength[m] / (d2 * root)
					ax += dx * inv
					ay += dy * inv
					u -= strength[m] / root
				}
				let nearest = 0
				let nearestD = Number.POSITIVE_INFINITY
				for (let m = 0; m < count; m++) {
					const r2 = (qx[m] - x) ** 2 + (qy[m] - y) ** 2
					if (r2 < nearestD) {
						nearestD = r2
						nearest = m
					}
				}
				const energy = u + 0.5 * (vx * vx + vy * vy)
				const threshold = caught[nearest]
				if (energy < threshold && nearestD < reach[nearest]) {
					// The threshold follows the nearest magnet, so the previous energy can be
					// below it too: clamp the interpolation
					const frac =
						previous > energy ? (previous - threshold) / (previous - energy) : 1
					outBasin = nearest
					outTime = Math.max(0, s - 1 + Math.min(1, Math.max(0, frac))) * dt
					return
				}
				previous = energy
				vx += ax * dt
				vy += ay * dt
				x += vx * dt
				y += vy * dt
				if (trace) trace.push(x, y)
			}
			let best = 0
			let bestD = Number.POSITIVE_INFINITY
			for (let m = 0; m < count; m++) {
				const d = (qx[m] - x) ** 2 + (qy[m] - y) ** 2
				if (d < bestD) {
					bestD = d
					best = m
				}
			}
			outBasin = best
			outTime = maxSteps * dt
		}
		return { solve, minima }
	}

	const sample = (i: number, j: number): void => {
		const idx = j * gw + i
		if (done[idx]) return
		const [x, y] = toPlane(i, j)
		solve(x, y)
		basin[idx] = outBasin
		time[idx] = outTime
		done[idx] = 1
	}

	// One block: interpolated when its corners and centre agree, else sampled in full
	const fillBlock = (i0: number, j0: number): void => {
		const i1 = Math.min(i0 + block, gw - 1)
		const j1 = Math.min(j0 + block, gh - 1)
		const ic = (i0 + i1) >> 1
		const jc = (j0 + j1) >> 1
		sample(i0, j0)
		sample(i1, j0)
		sample(i0, j1)
		sample(i1, j1)
		sample(ic, jc)
		const a = j0 * gw + i0
		const b = j0 * gw + i1
		const c = j1 * gw + i0
		const d = j1 * gw + i1
		const e = jc * gw + ic
		const bs = basin[a]
		let smooth =
			bs >= 0 &&
			basin[b] === bs &&
			basin[c] === bs &&
			basin[d] === bs &&
			basin[e] === bs
		if (smooth) {
			const ts = [time[a], time[b], time[c], time[d]]
			const spread = Math.max(...ts) - Math.min(...ts)
			const mid = (ts[0] + ts[1] + ts[2] + ts[3]) / 4
			smooth = spread < interpTol && Math.abs(time[e] - mid) < interpTol * 0.4
		}
		if (smooth && i1 > i0 && j1 > j0) {
			for (let j = j0; j <= j1; j++) {
				const v = (j - j0) / (j1 - j0)
				for (let i = i0; i <= i1; i++) {
					const idx = j * gw + i
					if (done[idx]) continue
					const u = (i - i0) / (i1 - i0)
					basin[idx] = bs
					time[idx] =
						(time[a] * (1 - u) + time[b] * u) * (1 - v) +
						(time[c] * (1 - u) + time[d] * u) * v
					done[idx] = 1
				}
			}
		} else {
			for (let j = j0; j <= j1; j++) {
				for (let i = i0; i <= i1; i++) sample(i, j)
			}
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		finished = false
		context.canvas.dataset.done = "false"
		const w = p.width
		const h = p.height
		const unit = Math.min(w, h) / 960
		const density = p.pixelDensity()

		const sorted = paletteToRgb(p, colors).sort(
			(a, b) => luminance(a) - luminance(b),
		)
		const darkest = sorted[0]
		const lightest = sorted[sorted.length - 1]
		const ink = mix(darkest, BLACK, 0.45)
		const paper = mix(mix(lightest, CREAM, 0.5), WHITE, 0.15)
		const light = mix(lightest, WHITE, 0.4)
		const middle = sorted.length > 3 ? sorted.slice(1, -1) : sorted
		const hues = [...middle].sort(() => p.random(-1, 1))

		// System
		const system = weighted<"newton" | "pendulum">([
			["newton", 3],
			["pendulum", 2],
		])
		let attractors: Array<[number, number]>
		let viewHalf: number
		let tScaleGuess = 1
		let res: number
		if (system === "newton") {
			const deg = p.floor(p.random(3, 8))
			attractors = layout(deg)
			const method = weighted<"newton" | "relaxed" | "halley">([
				["newton", 3],
				["relaxed", 3],
				["halley", 2],
			])
			let ar = 1
			let ai = 0
			if (method === "relaxed") {
				ar = p.random(0.6, 1.7)
				ai = p.random(-0.5, 0.5)
			}
			solve = rootFinder(attractors, method === "halley", ar, ai, 90)
			viewHalf = p.random(1.1, 2)
			res = 1
			interpTol = method === "relaxed" ? 1.2 : 0.8
		} else {
			// Redrawn until the magnets leave at least three separate rest points and the view
			// is neither a uniform noise of basins nor ruled by one of them
			let minima: Array<[number, number]> = []
			viewHalf = 2
			let best: {
				solve: Solver
				minima: Array<[number, number]>
				viewHalf: number
			} | null = null
			let bestScore = Number.POSITIVE_INFINITY
			for (let tries = 0; tries < 30; tries++) {
				const n = p.floor(p.random(3, 7))
				const magnets = layout(n)
				const strength = magnets.map(() => p.random(0.6, 1.4))
				const k = p.random(0.2, 0.6)
				const fr = p.random(0.15, 0.35)
				const hh = p.random(0.18, 0.42)
				const system = pendulum(
					magnets,
					strength,
					k,
					fr,
					hh,
					0.04,
					Math.min(2200, Math.ceil(8 / (fr * 0.04))),
				)
				solve = system.solve
				minima = system.minima
				viewHalf = p.random(1.6, 2.8)
				if (minima.length < 3) continue
				const size = 12
				const grid: number[] = []
				let changes = 0
				for (let j = 0; j < size; j++) {
					for (let i = 0; i < size; i++) {
						solve(
							((i + 0.5) / size - 0.5) * 2 * viewHalf * 1.5,
							((j + 0.5) / size - 0.5) * 2 * viewHalf,
						)
						grid.push(outBasin)
						if (i > 0 && grid[grid.length - 2] !== outBasin) changes++
						if (j > 0 && grid[grid.length - 1 - size] !== outBasin) changes++
					}
				}
				const shares = minima.map(
					(_, m) => grid.filter((g) => g === m).length / grid.length,
				)
				const chaos = changes / (2 * size * (size - 1))
				const score = Math.max(...shares) + Math.max(0, chaos - 0.35)
				if (score < bestScore) {
					bestScore = score
					best = { solve, minima, viewHalf }
				}
				if (chaos < 0.5 && Math.max(...shares) < 0.5) break
			}
			if (best) {
				solve = best.solve
				minima = best.minima
				viewHalf = best.viewHalf
			}
			attractors = minima
			res = 2
			interpTol = 0.5
			tScaleGuess = 20
		}

		// Frame
		const frame = weighted<Frame>([
			["full", 5],
			["inset", 2],
			["disc", 2],
			["panels", 2],
		])
		const margin = p.random(50, 110) * unit
		let fx = 0
		let fy = 0
		let fw = w
		let fh = h
		const panels: Array<[number, number, number, number]> = []
		if (frame === "inset") {
			fx = margin
			fy = margin
			fw = w - margin * 2
			fh = h - margin * 2
		} else if (frame === "disc") {
			const r = Math.min(w, h) / 2 - margin
			const cxs = w / 2 + p.random(-0.12, 0.12) * Math.max(0, w - h)
			fx = cxs - r
			fy = h / 2 - r
			fw = r * 2
			fh = r * 2
		} else if (frame === "panels") {
			fx = margin
			fy = margin
			fw = w - margin * 2
			fh = h - margin * 2
			const count = p.floor(p.random(2, 5))
			const gap = p.random(14, 34) * unit
			const vertical = w >= h ? p.random(1) < 0.8 : p.random(1) < 0.2
			const along = vertical ? fw : fh
			const weights = Array.from({ length: count }, () => p.random(0.6, 1.6))
			const total = weights.reduce((s, v) => s + v, 0)
			let pos = 0
			for (let k = 0; k < count; k++) {
				const size = ((along - gap * (count - 1)) * weights[k]) / total
				if (vertical) panels.push([fx + pos, fy, size, fh])
				else panels.push([fx, fy + pos, fw, size])
				pos += size + gap
			}
		}

		gw = Math.ceil((fw * density) / res)
		gh = Math.ceil((fh * density) / res)
		basin = new Int8Array(gw * gh)
		time = new Float32Array(gw * gh)
		done = new Uint8Array(gw * gh)
		blockRow = 0
		block = res === 1 ? 6 : 4

		// View: the whole system, or a zoom on a boundary between two basins. Zoom candidates
		// are scored on a coarse grid of probes, and the busiest one wins
		const rot = p.random(Math.PI * 2)
		let cx = p.random(-0.15, 0.15)
		let cy = p.random(-0.15, 0.15)
		const aspect = gw / gh
		const halfX = viewHalf * Math.max(1, aspect)
		const halfY = viewHalf * Math.max(1, 1 / aspect)
		const probeGrid = (
			x0: number,
			y0: number,
			half: number,
			size: number,
			times: number[] | null,
		): number => {
			let changes = 0
			let row: number[] = []
			for (let j = 0; j < size; j++) {
				const next: number[] = []
				for (let i = 0; i < size; i++) {
					const u = ((i + 0.5) / size - 0.5) * 2 * half * Math.max(1, aspect)
					const v =
						((j + 0.5) / size - 0.5) * 2 * half * Math.max(1, 1 / aspect)
					solve(
						x0 + u * Math.cos(rot) - v * Math.sin(rot),
						y0 + u * Math.sin(rot) + v * Math.cos(rot),
					)
					next.push(outBasin)
					if (times && outBasin >= 0) times.push(outTime)
					if (i > 0 && next[i - 1] !== outBasin) changes++
					if (j > 0 && row[i] !== outBasin) changes++
				}
				row = next
			}
			return changes
		}
		const zoom = p.random(1) < (system === "newton" ? 0.6 : 0.25)
		if (zoom) {
			const factor =
				system === "newton" ? 2 ** p.random(1, 4.5) : 2 ** p.random(0.3, 1.2)
			const half = viewHalf / factor
			let best = -1
			let found = 0
			for (let tries = 0; tries < 300 && found < 6; tries++) {
				const x = p.random(-halfX * 0.8, halfX * 0.8)
				const y = p.random(-halfY * 0.8, halfY * 0.8)
				const step = half * 0.2
				solve(x, y)
				const a = outBasin
				solve(x + step, y + step * 0.6)
				if (a === outBasin) continue
				found++
				const score = probeGrid(x, y, half, 10, null)
				if (score > best) {
					best = score
					cx = x
					cy = y
				}
			}
			viewHalf = half
		}
		const times: number[] = []
		probeGrid(cx, cy, viewHalf, 14, times)
		const scale = (viewHalf * 2) / Math.min(gw, gh)
		const cr = Math.cos(rot)
		const sr = Math.sin(rot)
		toPlane = (i: number, j: number): [number, number] => {
			const u = (i + 0.5 - gw / 2) * scale
			const v = (j + 0.5 - gh / 2) * scale
			return [cx + u * cr - v * sr, cy + u * sr + v * cr]
		}
		times.sort((a, b) => a - b)
		const tScale = Math.max(
			times.length ? times[Math.floor(times.length * 0.8)] : tScaleGuess,
			system === "newton" ? 4 : 6,
		)

		// Shading choices
		const shading = weighted<Shading>([
			["glow", 3],
			["bands", 3],
			["gradient", 2],
			["engraving", 2],
		])
		const relief = p.random(1) < (system === "newton" ? 0.45 : 0.2)
		const edgeInk =
			shading === "engraving" ||
			p.random(1) < (system === "newton" ? 0.35 : 0.15)
		const bandFreq = (p.random(1.2, 3) / tScale) * (system === "newton" ? 6 : 8)
		const bandLines = shading === "engraving" || p.random(1) < 0.4
		const basinColors: Rgb[] = attractors.map((_, k) => {
			const c = hues[k % hues.length]
			const round = Math.floor(k / hues.length)
			if (round === 0) return c
			return round % 2 ? mix(c, light, 0.4) : mix(c, ink, 0.35)
		})
		const offsets = attractors.map(() => p.random(sorted.length))
		const span = p.random(0.6, 2)
		const gamma = p.random(0.7, 1.6)
		const light2: Rgb = [0, 0, 0]
		const la = p.random(Math.PI * 2)
		light2[0] = Math.cos(la)
		light2[1] = Math.sin(la)
		const reliefK = p.random(6, 14) * (tScale > 0 ? 1 / tScale : 1) * 8

		// Tone: the rank of a time among the probes, so every system spreads over the range
		const rank = (t: number): number => {
			if (times.length === 0) return Math.min(1, t / tScale)
			let lo = 0
			let hi = times.length
			while (lo < hi) {
				const mid = (lo + hi) >> 1
				if (times[mid] < t) lo = mid + 1
				else hi = mid
			}
			const below = lo > 0 ? times[lo - 1] : 0
			const above = lo < times.length ? times[lo] : t
			const frac = above > below ? (t - below) / (above - below) : 0
			const r = (lo - 1 + Math.min(1, Math.max(0, frac))) / times.length
			return Math.min(1, Math.max(0, r))
		}

		const colorAt = (idx: number, out: Rgb): void => {
			const b = basin[idx]
			if (b < 0) {
				out[0] = ink[0]
				out[1] = ink[1]
				out[2] = ink[2]
				return
			}
			const t = time[idx]
			const s = rank(t) ** gamma
			const base = basinColors[b]
			let c: Rgb
			if (shading === "glow") {
				c = mix(mix(base, light, 0.3 * (1 - s)), ink, s * 0.7)
			} else if (shading === "bands") {
				const band = Math.floor(t * bandFreq) & 1
				c = band ? mix(base, light, 0.22) : base
				c = mix(c, ink, s * 0.45)
			} else if (shading === "gradient") {
				c = gradientColor(sorted, offsets[b] + s * span, 1)
				c = mix(c, ink, s * s * 0.5)
			} else {
				c = mix(paper, base, 0.12 + 0.55 * (1 - s) ** 2)
			}
			out[0] = c[0]
			out[1] = c[1]
			out[2] = c[2]
		}

		finish = (): void => {
			const image = new ImageData(gw, gh)
			const px = image.data
			const c: Rgb = [0, 0, 0]
			const edgeColor = shading === "engraving" ? ink : mix(ink, BLACK, 0.3)
			let grainState = seed * 2654435761
			const grain = (): number => {
				grainState = (grainState * 1664525 + 1013904223) >>> 0
				return grainState / 4294967296 - 0.5
			}
			const relDiv = res * density
			for (let j = 0; j < gh; j++) {
				for (let i = 0; i < gw; i++) {
					const idx = j * gw + i
					colorAt(idx, c)
					const b = basin[idx]
					const right = i < gw - 1 ? idx + 1 : idx
					const down = j < gh - 1 ? idx + gw : idx
					const left = i > 0 ? idx - 1 : idx
					const up = j > 0 ? idx - gw : idx
					let f = 1
					if (relief && b >= 0) {
						const hx =
							basin[right] === b && basin[left] === b
								? time[right] - time[left]
								: 0
						const hy =
							basin[down] === b && basin[up] === b ? time[down] - time[up] : 0
						const slope = (hx * light2[0] + hy * light2[1]) * relDiv
						f = Math.min(1.35, Math.max(0.55, 1 + slope * reliefK * 0.05))
					}
					let r = c[0] * f
					let g = c[1] * f
					let bl = c[2] * f
					if (bandLines && b >= 0) {
						const t0 = Math.floor(time[idx] * bandFreq)
						if (
							(basin[right] === b &&
								Math.floor(time[right] * bandFreq) !== t0) ||
							(basin[down] === b && Math.floor(time[down] * bandFreq) !== t0)
						) {
							const k = shading === "engraving" ? 0.55 : 0.3
							r += (ink[0] - r) * k
							g += (ink[1] - g) * k
							bl += (ink[2] - bl) * k
						}
					}
					if (
						edgeInk &&
						(basin[right] !== b ||
							basin[down] !== b ||
							(res === 1 && (basin[left] !== b || basin[up] !== b)))
					) {
						const k = 0.75
						r += (edgeColor[0] - r) * k
						g += (edgeColor[1] - g) * k
						bl += (edgeColor[2] - bl) * k
					}
					const n = grain() * 14
					const o = idx * 4
					px[o] = r + n
					px[o + 1] = g + n
					px[o + 2] = bl + n
					px[o + 3] = 255
				}
			}
			const off = document.createElement("canvas")
			off.width = gw
			off.height = gh
			const offContext = off.getContext("2d")
			if (!offContext) return
			offContext.putImageData(image, 0, 0)

			// Paper
			context.fillStyle = css(paper)
			context.fillRect(0, 0, w, h)
			context.imageSmoothingEnabled = true
			context.imageSmoothingQuality = "high"

			const shapes: Array<() => void> = []
			if (frame === "full") {
				shapes.push(() => context.rect(0, 0, w, h))
			} else if (frame === "inset") {
				shapes.push(() => context.rect(fx, fy, fw, fh))
			} else if (frame === "disc") {
				shapes.push(() =>
					context.arc(fx + fw / 2, fy + fh / 2, fw / 2, 0, Math.PI * 2),
				)
			} else {
				for (const [x, y, pw, ph] of panels) {
					shapes.push(() => context.rect(x, y, pw, ph))
				}
			}
			if (frame !== "full") {
				context.save()
				context.shadowColor = "rgba(0,0,0,0.35)"
				context.shadowBlur = 22 * unit
				context.shadowOffsetX = 4 * unit
				context.shadowOffsetY = 7 * unit
				context.fillStyle = css(paper)
				for (const shape of shapes) {
					context.beginPath()
					shape()
					context.fill()
				}
				context.restore()
			}
			context.save()
			context.beginPath()
			for (const shape of shapes) shape()
			context.clip()
			context.drawImage(off, fx, fy, fw, fh)

			// Plane to canvas, for markers and paths
			const toCanvas = (x: number, y: number): [number, number] => {
				const dx = x - cx
				const dy = y - cy
				const u = (dx * cr + dy * sr) / scale
				const v = (-dx * sr + dy * cr) / scale
				return [
					fx + ((u + gw / 2) * res) / density,
					fy + ((v + gh / 2) * res) / density,
				]
			}

			// A few pendulum paths, released from random points
			if (system === "pendulum" && p.random(1) < 0.45) {
				const paths = p.floor(p.random(2, 5))
				context.lineJoin = "round"
				context.lineCap = "round"
				for (let k = 0; k < paths; k++) {
					const [sx, sy] = toPlane(p.random(gw), p.random(gh))
					const path: number[] = [sx, sy]
					trace = path
					solve(sx, sy)
					trace = null
					context.beginPath()
					for (let q = 0; q < path.length; q += 2) {
						const [ux, uy] = toCanvas(path[q], path[q + 1])
						if (q === 0) context.moveTo(ux, uy)
						else context.lineTo(ux, uy)
					}
					context.strokeStyle = css(ink, 0.35)
					context.lineWidth = 3.2 * unit
					context.stroke()
					context.strokeStyle = css(light, 0.85)
					context.lineWidth = 1.2 * unit
					context.stroke()
					const [ux, uy] = toCanvas(sx, sy)
					context.fillStyle = css(light)
					context.beginPath()
					context.arc(ux, uy, 3.5 * unit, 0, Math.PI * 2)
					context.fill()
				}
			}

			// Markers on the attractors
			if (p.random(1) < 0.55) {
				const size = p.random(5, 11) * unit
				for (let k = 0; k < attractors.length; k++) {
					const [ux, uy] = toCanvas(attractors[k][0], attractors[k][1])
					context.beginPath()
					context.arc(ux, uy, size, 0, Math.PI * 2)
					context.fillStyle = css(mix(basinColors[k], light, 0.5))
					context.fill()
					context.lineWidth = 2 * unit
					context.strokeStyle = css(ink, 0.85)
					context.stroke()
				}
			}

			// Soft light from one side, darker corners
			const lx = w / 2 + Math.cos(la) * w * 0.4
			const ly = h / 2 + Math.sin(la) * h * 0.4
			const glow = context.createRadialGradient(
				lx,
				ly,
				0,
				lx,
				ly,
				Math.hypot(w, h) * 0.8,
			)
			glow.addColorStop(0, "rgba(255,248,230,0.16)")
			glow.addColorStop(1, "rgba(255,248,230,0)")
			context.globalCompositeOperation = "screen"
			context.fillStyle = glow
			context.fillRect(0, 0, w, h)
			context.globalCompositeOperation = "source-over"
			context.restore()

			const vignette = context.createRadialGradient(
				w / 2,
				h / 2,
				Math.min(w, h) * 0.4,
				w / 2,
				h / 2,
				Math.hypot(w, h) * 0.62,
			)
			vignette.addColorStop(0, "rgba(0,0,0,0)")
			vignette.addColorStop(1, "rgba(0,0,0,0.28)")
			context.globalCompositeOperation = "multiply"
			context.fillStyle = vignette
			context.fillRect(0, 0, w, h)
			context.globalCompositeOperation = "source-over"
		}

		context.fillStyle = css(paper)
		context.fillRect(0, 0, w, h)
		p.loop()
	}

	p.draw = (): void => {
		if (finished) return
		const start = performance.now()
		const rows = Math.ceil((gh - 1) / block)
		while (blockRow < rows && performance.now() - start < STEP_BUDGET_MS) {
			const j0 = blockRow * block
			for (let i0 = 0; i0 < gw - 1; i0 += block) fillBlock(i0, j0)
			blockRow++
		}
		if (blockRow >= rows) {
			finished = true
			finish()
			context.canvas.dataset.done = "true"
			p.noLoop()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_basins",
	})
}

new p5(sketch)
