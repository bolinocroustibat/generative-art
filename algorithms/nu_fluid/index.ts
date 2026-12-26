import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import { paletteToRgb, type Rgb } from "../../helpers/paletteGradient.ts"
import { softLightTexture } from "../../helpers/softLightTexture.ts"

// Ink frozen in a stirred fluid. A velocity grid follows Jos Stam's stable fluids: forces,
// vorticity confinement (which feeds the curls that the coarse grid would smear away), a
// little viscosity, semi-Lagrangian advection of the velocity by itself, and a pressure
// projection solved with red-black Gauss-Seidel that keeps the flow free of divergence inside
// closed walls. The forcing changes with the seed: jets (sometimes facing pairs), Lamb-Oseen
// vortices and self-propelled dipoles, shear layers that roll up into Kelvin-Helmholtz
// billows, stirrers dragged along a path, or a burst of curl-noise turbulence. The dye is
// never stored as pixels: a fine grid of points carries, for each point, where its fluid came
// from, advected with the flow by a backward RK2 trace. The map is advected from the identity
// and composed into the total map every few steps, so it is resampled rarely and stays sharp.
// When the flow stops, each pixel looks up its origin and reads the initial dye there, an
// exact pattern of bands, rings, wedges or blocks; the inks are printed flat or with a slight
// grade, with a fine contour where two inks meet, and paper grain over everything.

type Field = Float32Array
type Force = (step: number) => void

const STEP_BUDGET_MS = 40
// Steps between two compositions of the dye map
const COMPOSE_EVERY = 12

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D

	// Velocity grid, in cells per step, cell centers at integer coordinates
	let nx = 0
	let ny = 0
	let cell = 1
	let u: Field = new Float32Array(0)
	let v: Field = new Float32Array(0)
	let tu: Field = new Float32Array(0)
	let tv: Field = new Float32Array(0)
	let pressure: Field = new Float32Array(0)
	let div: Field = new Float32Array(0)
	let curl: Field = new Float32Array(0)

	// Dye maps: for each point of a fine grid (spacing `ms` canvas pixels), the canvas
	// position its fluid comes from. `ax, ay` is the total map up to the last composition,
	// `bx, by` the map since then
	let mw = 0
	let mh = 0
	let ms = 2
	let ax: Field = new Float32Array(0)
	let ay: Field = new Float32Array(0)
	let bx: Field = new Float32Array(0)
	let by: Field = new Float32Array(0)
	let tx: Field = new Float32Array(0)
	let ty: Field = new Float32Array(0)

	let forces: Force[] = []
	let totalSteps = 0
	let step = 0
	let viscosity = 0
	let confinement = 0
	let finished = true

	// Printing
	let paper: Rgb = [240, 235, 220]
	let dye: (x: number, y: number) => number = () => 0
	let inkSeq: Rgb[] = []
	let gradeTo: Rgb = [0, 0, 0]
	let grade = 0
	let contour: Rgb = [0, 0, 0]
	let contourAlpha = 0
	let frame = { x0: 0, y0: 0, x1: 0, y1: 0 }
	let framed = false
	let preview: HTMLCanvasElement | null = null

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

	const pick = <T>(items: readonly T[]): T =>
		items[Math.floor(p.random(items.length))]
	const weighted = <T>(items: ReadonlyArray<[T, number]>): T => {
		const total = items.reduce((s, [, wgt]) => s + wgt, 0)
		let r = p.random(total)
		for (const [item, wgt] of items) {
			r -= wgt
			if (r <= 0) return item
		}
		return items[items.length - 1][0]
	}

	// ---- Fluid ----

	const sampleGrid = (f: Field, x: number, y: number): number => {
		const gx = x < 0 ? 0 : Math.min(x, nx - 1.001)
		const gy = y < 0 ? 0 : Math.min(y, ny - 1.001)
		const i = gx | 0
		const j = gy | 0
		const fx = gx - i
		const fy = gy - j
		const k = j * nx + i
		const top = f[k] + (f[k + 1] - f[k]) * fx
		const bottom = f[k + nx] + (f[k + nx + 1] - f[k + nx]) * fx
		return top + (bottom - top) * fy
	}

	const sampleMap = (f: Field, x: number, y: number): number => {
		let gx = x / ms
		let gy = y / ms
		gx = gx < 0 ? 0 : Math.min(gx, mw - 1.001)
		gy = gy < 0 ? 0 : Math.min(gy, mh - 1.001)
		const i = gx | 0
		const j = gy | 0
		const fx = gx - i
		const fy = gy - j
		const k = j * mw + i
		const top = f[k] + (f[k + 1] - f[k]) * fx
		const bottom = f[k + mw] + (f[k + mw + 1] - f[k + mw]) * fx
		return top + (bottom - top) * fy
	}

	const closeWalls = (): void => {
		for (let j = 0; j < ny; j++) {
			u[j * nx] = 0
			u[j * nx + nx - 1] = 0
		}
		for (let i = 0; i < nx; i++) {
			v[i] = 0
			v[(ny - 1) * nx + i] = 0
		}
	}

	// Makes the velocity divergence-free: solves for a pressure whose gradient carries the
	// divergence away, with walls (no flow through them, no pressure gradient across them)
	const project = (iterations: number): void => {
		closeWalls()
		for (let j = 0; j < ny; j++) {
			for (let i = 0; i < nx; i++) {
				const k = j * nx + i
				const uR = i < nx - 1 ? u[k + 1] : 0
				const uL = i > 0 ? u[k - 1] : 0
				const vB = j < ny - 1 ? v[k + nx] : 0
				const vT = j > 0 ? v[k - nx] : 0
				div[k] = 0.5 * (uR - uL + vB - vT)
			}
		}
		const omega = 1.75
		for (let it = 0; it < iterations; it++) {
			for (let parity = 0; parity < 2; parity++) {
				for (let j = 0; j < ny; j++) {
					for (let i = (j + parity) & 1; i < nx; i += 2) {
						const k = j * nx + i
						let sum = 0
						let n = 0
						if (i > 0) {
							sum += pressure[k - 1]
							n++
						}
						if (i < nx - 1) {
							sum += pressure[k + 1]
							n++
						}
						if (j > 0) {
							sum += pressure[k - nx]
							n++
						}
						if (j < ny - 1) {
							sum += pressure[k + nx]
							n++
						}
						const target = (sum - div[k]) / n
						pressure[k] += omega * (target - pressure[k])
					}
				}
			}
		}
		for (let j = 0; j < ny; j++) {
			for (let i = 0; i < nx; i++) {
				const k = j * nx + i
				const pk = pressure[k]
				const pR = i < nx - 1 ? pressure[k + 1] : pk
				const pL = i > 0 ? pressure[k - 1] : pk
				const pB = j < ny - 1 ? pressure[k + nx] : pk
				const pT = j > 0 ? pressure[k - nx] : pk
				u[k] -= 0.5 * (pR - pL)
				v[k] -= 0.5 * (pB - pT)
			}
		}
		closeWalls()
	}

	const confine = (): void => {
		for (let j = 1; j < ny - 1; j++) {
			for (let i = 1; i < nx - 1; i++) {
				const k = j * nx + i
				curl[k] = 0.5 * (v[k + 1] - v[k - 1] - (u[k + nx] - u[k - nx]))
			}
		}
		for (let j = 2; j < ny - 2; j++) {
			for (let i = 2; i < nx - 2; i++) {
				const k = j * nx + i
				const gx = 0.5 * (Math.abs(curl[k + 1]) - Math.abs(curl[k - 1]))
				const gy = 0.5 * (Math.abs(curl[k + nx]) - Math.abs(curl[k - nx]))
				const len = Math.sqrt(gx * gx + gy * gy) + 1e-6
				const w = curl[k]
				u[k] += (confinement * gy * w) / len
				v[k] -= (confinement * gx * w) / len
			}
		}
	}

	const diffuse = (): void => {
		tu.set(u)
		tv.set(v)
		for (let j = 1; j < ny - 1; j++) {
			for (let i = 1; i < nx - 1; i++) {
				const k = j * nx + i
				u[k] +=
					viscosity *
					(tu[k - 1] + tu[k + 1] + tu[k - nx] + tu[k + nx] - 4 * tu[k])
				v[k] +=
					viscosity *
					(tv[k - 1] + tv[k + 1] + tv[k - nx] + tv[k + nx] - 4 * tv[k])
			}
		}
	}

	const advectVelocity = (): void => {
		for (let j = 0; j < ny; j++) {
			for (let i = 0; i < nx; i++) {
				const k = j * nx + i
				const x = i - u[k]
				const y = j - v[k]
				tu[k] = sampleGrid(u, x, y)
				tv[k] = sampleGrid(v, x, y)
			}
		}
		u.set(tu)
		v.set(tv)
	}

	// Moves the dye map one step: each point takes the map value where its fluid was a step
	// ago, found with a midpoint (RK2) trace back through the velocity
	const advectMap = (): void => {
		const w = p.width
		const h = p.height
		const toGrid = 1 / cell
		for (let b = 0; b < mh; b++) {
			for (let a = 0; a < mw; a++) {
				const k = b * mw + a
				const px = a * ms
				const py = b * ms
				const gx = px * toGrid - 0.5
				const gy = py * toGrid - 0.5
				const u1 = sampleGrid(u, gx, gy)
				const v1 = sampleGrid(v, gx, gy)
				const mx = gx - 0.5 * u1
				const my = gy - 0.5 * v1
				const u2 = sampleGrid(u, mx, my)
				const v2 = sampleGrid(v, mx, my)
				let qx = (gx - u2 + 0.5) * cell
				let qy = (gy - v2 + 0.5) * cell
				qx = qx < 0 ? 0 : Math.min(qx, w)
				qy = qy < 0 ? 0 : Math.min(qy, h)
				tx[k] = sampleMap(bx, qx, qy)
				ty[k] = sampleMap(by, qx, qy)
			}
		}
		const sx = bx
		const sy = by
		bx = tx
		by = ty
		tx = sx
		ty = sy
	}

	// Total map = previous total map after the map since the last composition
	const composeMaps = (): void => {
		for (let k = 0; k < mw * mh; k++) {
			tx[k] = sampleMap(ax, bx[k], by[k])
			ty[k] = sampleMap(ay, bx[k], by[k])
		}
		const sx = ax
		const sy = ay
		ax = tx
		ay = ty
		tx = sx
		ty = sy
		for (let b = 0; b < mh; b++) {
			for (let a = 0; a < mw; a++) {
				bx[b * mw + a] = a * ms
				by[b * mw + a] = b * ms
			}
		}
	}

	const simulate = (): void => {
		for (const force of forces) force(step)
		if (confinement > 0) confine()
		if (viscosity > 0) diffuse()
		project(24)
		advectVelocity()
		project(30)
		advectMap()
		step++
		if (step % COMPOSE_EVERY === 0 || step >= totalSteps) composeMaps()
	}

	// ---- Forcing ----

	// Pulls the velocity toward (tu0, tv0) inside a soft disc of radius r (grid units)
	const push = (
		cx: number,
		cy: number,
		r: number,
		tu0: number,
		tv0: number,
		rate: number,
	): void => {
		const i0 = Math.max(1, Math.floor(cx - r * 2))
		const i1 = Math.min(nx - 2, Math.ceil(cx + r * 2))
		const j0 = Math.max(1, Math.floor(cy - r * 2))
		const j1 = Math.min(ny - 2, Math.ceil(cy + r * 2))
		const inv = 1 / (r * r)
		for (let j = j0; j <= j1; j++) {
			for (let i = i0; i <= i1; i++) {
				const dx = i - cx
				const dy = j - cy
				const g = Math.exp(-(dx * dx + dy * dy) * inv) * rate
				if (g < 0.003) continue
				const k = j * nx + i
				u[k] += (tu0 - u[k]) * g
				v[k] += (tv0 - v[k]) * g
			}
		}
	}

	// Adds a Lamb-Oseen vortex of radius r and peak speed s (negative: clockwise)
	const addVortex = (cx: number, cy: number, r: number, s: number): void => {
		const reach = r * 4
		const i0 = Math.max(0, Math.floor(cx - reach))
		const i1 = Math.min(nx - 1, Math.ceil(cx + reach))
		const j0 = Math.max(0, Math.floor(cy - reach))
		const j1 = Math.min(ny - 1, Math.ceil(cy + reach))
		// Peak of (1 - exp(-q^2)) / q is about 0.638 at q = 1.12
		const gamma = (s * r) / 0.638
		for (let j = j0; j <= j1; j++) {
			for (let i = i0; i <= i1; i++) {
				const dx = i - cx
				const dy = j - cy
				const d2 = dx * dx + dy * dy
				if (d2 < 1e-6) continue
				const d = Math.sqrt(d2)
				const speed = (gamma * (1 - Math.exp(-d2 / (r * r)))) / d
				const k = j * nx + i
				u[k] += (-dy / d) * speed
				v[k] += (dx / d) * speed
			}
		}
	}

	// Sets a velocity from a stream function: divergence-free by construction
	const addStream = (
		psi: (i: number, j: number) => number,
		gain: number,
	): void => {
		for (let j = 1; j < ny - 1; j++) {
			for (let i = 1; i < nx - 1; i++) {
				const k = j * nx + i
				u[k] += gain * 0.5 * (psi(i, j + 1) - psi(i, j - 1))
				v[k] -= gain * 0.5 * (psi(i + 1, j) - psi(i - 1, j))
			}
		}
	}

	const normalizeSpeed = (peak: number): void => {
		let max = 1e-6
		for (let k = 0; k < nx * ny; k++) {
			const s = u[k] * u[k] + v[k] * v[k]
			if (s > max) max = s
		}
		const f = peak / Math.sqrt(max)
		for (let k = 0; k < nx * ny; k++) {
			u[k] *= f
			v[k] *= f
		}
	}

	const setupForcing = (): string => {
		const g = Math.min(nx, ny)
		const mode = weighted<string>([
			["jets", 3],
			["vortices", 2],
			["dipoles", 3],
			["shear", 3],
			["stir", 3],
			["turbulence", 2],
		])
		forces = []
		let lastJet = { cx: 0, cy: 0, angle: 0 }
		const once = (f: () => void): Force => {
			return (s: number): void => {
				if (s === 0) f()
			}
		}
		if (mode === "jets") {
			const count = weighted<number>([
				[2, 3],
				[3, 2],
				[4, 2],
				[6, 1],
			])
			const facing = count >= 2 && p.random(1) < 0.5
			const duration = p.floor(p.random(80, 160))
			totalSteps = duration + p.floor(p.random(40, 120))
			for (let k = 0; k < count; k++) {
				let cx: number
				let cy: number
				let angle: number
				if (facing && k % 2 === 1) {
					// The twin of the previous jet, across the canvas
					cx = nx - 1 - lastJet.cx
					cy = ny - 1 - lastJet.cy
					angle = lastJet.angle + Math.PI
				} else {
					const edge = p.random(1) < 0.6
					if (edge) {
						const side = p.floor(p.random(4))
						cx =
							side === 0 ? 6 : side === 1 ? nx - 7 : p.random(0.15, 0.85) * nx
						cy =
							side === 2 ? 6 : side === 3 ? ny - 7 : p.random(0.15, 0.85) * ny
						angle = Math.atan2(ny / 2 - cy, nx / 2 - cx) + p.random(-0.5, 0.5)
					} else {
						cx = p.random(0.2, 0.8) * nx
						cy = p.random(0.2, 0.8) * ny
						angle = p.random(Math.PI * 2)
					}
				}
				lastJet = { cx, cy, angle }
				const r = p.random(0.03, 0.07) * g
				const speed = p.random(1.6, 2.8)
				const pulse = p.random(1) < 0.4 ? p.random(10, 30) : 0
				const start = p.floor(p.random(0, duration * 0.3))
				const wobble = p.random(0, 0.5)
				const wobbleRate = p.random(0.02, 0.08)
				forces.push((s: number): void => {
					if (s < start || s > duration) return
					if (pulse > 0 && Math.floor(s / pulse) % 2 === 1) return
					const a = angle + wobble * Math.sin(s * wobbleRate)
					push(cx, cy, r, Math.cos(a) * speed, Math.sin(a) * speed, 0.5)
				})
			}
		} else if (mode === "vortices" || mode === "dipoles") {
			const count =
				mode === "vortices" ? p.floor(p.random(3, 16)) : p.floor(p.random(2, 7))
			const rMean = p.random(0.04, 0.11) * g
			totalSteps = p.floor(p.random(130, 240))
			const peak = p.random(1.2, 2)
			forces.push(
				once((): void => {
					for (let k = 0; k < count; k++) {
						const r = rMean * p.random(0.6, 1.4)
						const cx = p.random(0.12, 0.88) * nx
						const cy = p.random(0.12, 0.88) * ny
						if (mode === "vortices") {
							addVortex(cx, cy, r, peak * pick([1, -1]) * p.random(0.6, 1))
						} else {
							// Two opposite vortices side by side swim together
							const a = p.random(Math.PI * 2)
							const d = r * p.random(1.1, 1.6)
							const ox = -Math.sin(a) * d
							const oy = Math.cos(a) * d
							addVortex(cx + ox, cy + oy, r, peak)
							addVortex(cx - ox, cy - oy, r, -peak)
						}
					}
					normalizeSpeed(peak)
				}),
			)
		} else if (mode === "shear") {
			const horizontal = p.random(1) < 0.6
			const layers = weighted<number>([
				[1, 2],
				[2, 3],
				[3, 2],
				[4, 1],
			])
			const n = horizontal ? ny : nx
			const along = horizontal ? nx : ny
			const thickness = p.random(1.5, 5)
			const speed = p.random(0.9, 1.6)
			const interfaces: number[] = []
			for (let l = 0; l < layers; l++)
				interfaces.push(((l + p.random(0.6, 1.4)) / (layers + 1)) * n)
			const modes = Array.from({ length: 4 }, () => ({
				k: p.floor(p.random(2, 9)),
				a: p.random(0.02, 0.08),
				ph: p.random(Math.PI * 2),
			}))
			totalSteps = p.floor(p.random(160, 260))
			forces.push(
				once((): void => {
					for (let j = 0; j < ny; j++) {
						for (let i = 0; i < nx; i++) {
							const k = j * nx + i
							const c = horizontal ? j : i
							const t = horizontal ? i : j
							// Velocity flips sign across each interface
							let profile = 1
							for (const y0 of interfaces)
								profile *= -Math.tanh((c - y0) / thickness)
							let across = 0
							for (const m of modes) {
								for (const y0 of interfaces) {
									across +=
										m.a *
										Math.sin((t / along) * Math.PI * 2 * m.k + m.ph) *
										Math.exp(-(((c - y0) / (thickness * 3)) ** 2))
								}
							}
							if (horizontal) {
								u[k] = profile * speed
								v[k] = across * speed
							} else {
								v[k] = profile * speed
								u[k] = across * speed
							}
						}
					}
				}),
			)
			// The shear layers lose speed at the walls they run into: keep them fed
			const feed = p.random(1) < 0.6
			if (feed) {
				const until = p.floor(totalSteps * p.random(0.3, 0.7))
				forces.push((s: number): void => {
					if (s === 0 || s > until) return
					for (let j = 1; j < ny - 1; j++) {
						for (let i = 1; i < nx - 1; i++) {
							const c = horizontal ? j : i
							let profile = 1
							for (const y0 of interfaces)
								profile *= -Math.tanh((c - y0) / thickness)
							const k = j * nx + i
							if (horizontal) u[k] += (profile * speed - u[k]) * 0.02
							else v[k] += (profile * speed - v[k]) * 0.02
						}
					}
				})
			}
		} else if (mode === "stir") {
			const count = weighted<number>([
				[1, 3],
				[2, 2],
				[3, 1],
			])
			const duration = p.floor(p.random(90, 180))
			totalSteps = duration + p.floor(p.random(30, 90))
			for (let k = 0; k < count; k++) {
				const fx = p.random(0.5, 2.5)
				const fy = p.random(0.5, 2.5)
				const ph = p.random(Math.PI * 2)
				const rx = p.random(0.2, 0.4) * nx
				const ry = p.random(0.2, 0.4) * ny
				const ccx = p.random(0.4, 0.6) * nx
				const ccy = p.random(0.4, 0.6) * ny
				const r = p.random(0.02, 0.045) * g
				const rate = (Math.PI * 2 * p.random(0.6, 1.6)) / duration
				const at = (s: number): [number, number] => [
					ccx + rx * Math.sin(s * rate * fx + ph),
					ccy + ry * Math.sin(s * rate * fy),
				]
				forces.push((s: number): void => {
					if (s > duration) return
					const [x0, y0] = at(s)
					const [x1, y1] = at(s + 1)
					push(x0, y0, r, x1 - x0, y1 - y0, 0.6)
				})
			}
		} else {
			const scale = p.random(0.18, 0.45) * g
			const ox = p.random(1000)
			const oy = p.random(1000)
			const octaves = p.random(1) < 0.5 ? 1 : 2
			totalSteps = p.floor(p.random(110, 220))
			const peak = p.random(1.2, 2)
			forces.push(
				once((): void => {
					addStream((i: number, j: number): number => {
						let s = simplexNoise(ox + i / scale, oy + j / scale)
						if (octaves === 2)
							s +=
								0.4 *
								simplexNoise(oy + (i * 2.3) / scale, ox + (j * 2.3) / scale)
						return s
					}, 1)
					normalizeSpeed(peak)
				}),
			)
		}
		// A faint random flow breaks the symmetry of every set-up
		const noiseScale = p.random(0.1, 0.25) * g
		const nox = p.random(1000)
		forces.push(
			once((): void => {
				let max = 1e-6
				for (let k = 0; k < nx * ny; k++)
					max = Math.max(max, Math.abs(u[k]) + Math.abs(v[k]))
				const gain = mode === "jets" || mode === "stir" ? 0.15 : 0.04 * max
				addStream(
					(i: number, j: number): number =>
						simplexNoise(nox + i / noiseScale, j / noiseScale) * noiseScale,
					gain / noiseScale,
				)
			}),
		)
		return mode
	}
	// ---- Dye ----

	// Edges of bands of random widths covering [from, to]
	const bandEdges = (
		from: number,
		to: number,
		mean: number,
		spread: number,
	): number[] => {
		const edges = [from]
		let x = from
		while (x < to) {
			x += mean * (spread > 0 ? p.random(1 - spread, 1 + spread * 2) : 1)
			edges.push(x)
		}
		return edges
	}
	// Index of the band holding x, plus the position inside it
	const bandAt = (edges: number[], x: number): number => {
		let lo = 0
		let hi = edges.length - 1
		if (x <= edges[0]) return 0
		if (x >= edges[hi]) return hi
		while (hi - lo > 1) {
			const mid = (lo + hi) >> 1
			if (edges[mid] <= x) lo = mid
			else hi = mid
		}
		return lo + (x - edges[lo]) / (edges[hi] - edges[lo])
	}

	const setupDye = (forcing: string): string => {
		const w = p.width
		const h = p.height
		const unit = Math.min(w, h) / 960
		const diag = Math.hypot(w, h)
		const mode = weighted<string>([
			["bands", forcing === "shear" ? 6 : 4],
			["rings", 3],
			["wedges", 2],
			["blocks", 3],
			["checker", 1],
		])
		if (mode === "bands") {
			const angle =
				forcing === "shear"
					? p.random(1) < 0.7
						? 0
						: Math.PI / 2
					: p.random(1) < 0.5
						? pick([0, Math.PI / 2])
						: p.random(Math.PI)
			const mean =
				weighted<number>([
					[p.random(10, 24), 2],
					[p.random(30, 70), 3],
					[p.random(90, 240), 2],
				]) * unit
			const edges = bandEdges(
				-diag,
				diag,
				mean,
				p.random(1) < 0.5 ? 0 : p.random(0.3, 0.9),
			)
			const c = Math.cos(angle)
			const s = Math.sin(angle)
			const wavy = p.random(1) < 0.3 ? p.random(5, 30) * unit : 0
			const wf = p.random(0.004, 0.02) / unit
			dye = (x: number, y: number): number => {
				const dx = x - w / 2
				const dy = y - h / 2
				const along = dx * c + dy * s
				const across = -dx * s + dy * c + wavy * Math.sin(along * wf)
				return bandAt(edges, across)
			}
		} else if (mode === "rings") {
			const count = weighted<number>([
				[1, 3],
				[3, 2],
				[7, 1],
			])
			const centres = Array.from({ length: count }, () => [
				p.random(0.15, 0.85) * w,
				p.random(0.15, 0.85) * h,
			])
			const mean = p.random(12, 60) * unit
			const edges = bandEdges(
				0,
				diag,
				mean,
				p.random(1) < 0.5 ? 0 : p.random(0.3, 0.8),
			)
			dye = (x: number, y: number): number => {
				let best = Number.POSITIVE_INFINITY
				let which = 0
				for (let k = 0; k < centres.length; k++) {
					const d = (x - centres[k][0]) ** 2 + (y - centres[k][1]) ** 2
					if (d < best) {
						best = d
						which = k
					}
				}
				return bandAt(edges, Math.sqrt(best)) + which * 3
			}
		} else if (mode === "wedges") {
			const cx = p.random(0.3, 0.7) * w
			const cy = p.random(0.3, 0.7) * h
			const sectors = p.floor(p.random(4, 28))
			const twist = p.random(1) < 0.5 ? 0 : (p.random(-1, 1) * 6) / diag
			dye = (x: number, y: number): number => {
				const a =
					Math.atan2(y - cy, x - cx) + Math.hypot(x - cx, y - cy) * twist
				const f = ((a / (Math.PI * 2)) * sectors) % sectors
				return f < 0 ? f + sectors : f
			}
		} else {
			// A grid with uneven (blocks) or even (checker) columns and rows, on a tilt
			const angle = p.random(1) < 0.6 ? 0 : p.random(Math.PI)
			const mean =
				(mode === "checker" ? p.random(45, 110) : p.random(60, 220)) * unit
			const spread = mode === "checker" ? 0 : p.random(0.4, 1)
			const cols = bandEdges(-diag, diag, mean, spread)
			const rows = bandEdges(-diag, diag, mean * p.random(0.6, 1.4), spread)
			const c = Math.cos(angle)
			const s = Math.sin(angle)
			const salt = p.floor(p.random(1, 99999))
			dye = (x: number, y: number): number => {
				const dx = x - w / 2
				const dy = y - h / 2
				const fx = bandAt(cols, dx * c + dy * s)
				const fy = bandAt(rows, -dx * s + dy * c)
				const i = Math.floor(fx)
				const j = Math.floor(fy)
				if (mode === "checker") return ((i + j) & 1) + (fy - j) * 0.999
				const hash = Math.imul(i * 73856093 + salt, 1) ^ Math.imul(j, 19349663)
				return ((hash >>> 0) % 997) + (fy - j) * 0.999
			}
		}
		return mode
	}

	// ---- Printing ----

	const inkOf = (f: number): Rgb => {
		const i = Math.floor(f)
		const n = inkSeq.length
		return inkSeq[((i % n) + n) % n]
	}

	const shade = (f: number, out: Float32Array, o: number): void => {
		const c = inkOf(f)
		const t = grade * (f - Math.floor(f))
		out[o] = c[0] + (gradeTo[0] - c[0]) * t
		out[o + 1] = c[1] + (gradeTo[1] - c[1]) * t
		out[o + 2] = c[2] + (gradeTo[2] - c[2]) * t
	}

	const drawPreview = (): void => {
		if (!preview) {
			preview = document.createElement("canvas")
		}
		preview.width = mw
		preview.height = mh
		const ctx = preview.getContext("2d")
		if (!ctx) return
		const image = ctx.createImageData(mw, mh)
		const data = image.data
		const rgb = new Float32Array(3)
		for (let k = 0; k < mw * mh; k++) {
			const ox = sampleMap(ax, bx[k], by[k])
			const oy = sampleMap(ay, bx[k], by[k])
			shade(dye(ox, oy), rgb, 0)
			data[k * 4] = rgb[0]
			data[k * 4 + 1] = rgb[1]
			data[k * 4 + 2] = rgb[2]
			data[k * 4 + 3] = 255
		}
		ctx.putImageData(image, 0, 0)
		context.save()
		context.imageSmoothingEnabled = true
		context.drawImage(preview, 0, 0, (mw - 1) * ms, (mh - 1) * ms)
		context.restore()
	}

	// Gray texture centered on mid-gray, applied in soft-light so it lightens and darkens
	const texture = (scale: number, fine: boolean, amount: number): void => {
		const offset: [number, number] = [p.random(1000), p.random(1000)]
		softLightTexture(context, p.width, p.height, {
			scale,
			fine,
			amount,
			offset,
			speckle: () => p.random(-1, 1),
		})
	}

	// Each device pixel reads its origin in the total map and the dye there; pixels on an
	// edge between two inks are blended with their neighbour and darkened into a contour
	const render = (): void => {
		const dw = context.canvas.width
		const dh = context.canvas.height
		const dens = dw / p.width
		const fs = new Float32Array(dw * dh)
		const ids = new Int32Array(dw * dh)
		const inkIds = inkSeq.map((c) => inkSeq.indexOf(c))
		for (let y = 0; y < dh; y++) {
			const cy = (y + 0.5) / dens
			for (let x = 0; x < dw; x++) {
				const cx = (x + 0.5) / dens
				const k = y * dw + x
				const f = dye(sampleMap(ax, cx, cy), sampleMap(ay, cx, cy))
				fs[k] = f
				// Edges are drawn between different inks, not between bands of one ink
				const i = Math.floor(f) % inkSeq.length
				ids[k] = inkIds[i < 0 ? i + inkSeq.length : i]
			}
		}
		const image = context.createImageData(dw, dh)
		const data = image.data
		const own = new Float32Array(3)
		const other = new Float32Array(3)
		const fx0 = frame.x0 * dens
		const fy0 = frame.y0 * dens
		const fx1 = frame.x1 * dens
		const fy1 = frame.y1 * dens
		for (let y = 0; y < dh; y++) {
			for (let x = 0; x < dw; x++) {
				const k = y * dw + x
				const o = k * 4
				if (framed && (x < fx0 || x >= fx1 || y < fy0 || y >= fy1)) {
					data[o] = paper[0]
					data[o + 1] = paper[1]
					data[o + 2] = paper[2]
					data[o + 3] = 255
					continue
				}
				shade(fs[k], own, 0)
				const id = ids[k]
				let nb = -1
				if (x < dw - 1 && ids[k + 1] !== id) nb = k + 1
				else if (y < dh - 1 && ids[k + dw] !== id) nb = k + dw
				else if (x > 0 && ids[k - 1] !== id) nb = k - 1
				else if (y > 0 && ids[k - dw] !== id) nb = k - dw
				if (nb >= 0) {
					shade(fs[nb], other, 0)
					for (let c = 0; c < 3; c++) {
						const m = (own[c] + other[c]) * 0.5
						own[c] = m + (contour[c] - m) * contourAlpha
					}
				}
				data[o] = own[0]
				data[o + 1] = own[1]
				data[o + 2] = own[2]
				data[o + 3] = 255
			}
		}
		context.putImageData(image, 0, 0)
		const unit = Math.min(p.width, p.height) / 960
		if (framed) {
			// The plate's edge pressed into the paper
			context.save()
			context.strokeStyle = css(mix(paper, BLACK, 0.25), 0.5)
			context.lineWidth = 1.2 * unit
			context.strokeRect(
				frame.x0 - 0.5,
				frame.y0 - 0.5,
				frame.x1 - frame.x0 + 1,
				frame.y1 - frame.y0 + 1,
			)
			context.restore()
		}
		texture(10, false, 30)
		texture(1, true, 16)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const w = p.width
		const h = p.height
		const minDim = Math.min(w, h)
		const unit = minDim / 960

		// Grid
		const cellsShort = p.floor(p.random(150, 200))
		cell = minDim / cellsShort
		nx = Math.ceil(w / cell)
		ny = Math.ceil(h / cell)
		const n = nx * ny
		u = new Float32Array(n)
		v = new Float32Array(n)
		tu = new Float32Array(n)
		tv = new Float32Array(n)
		pressure = new Float32Array(n)
		div = new Float32Array(n)
		curl = new Float32Array(n)
		ms = 2 * unit
		mw = Math.ceil(w / ms) + 2
		mh = Math.ceil(h / ms) + 2
		const m = mw * mh
		ax = new Float32Array(m)
		ay = new Float32Array(m)
		bx = new Float32Array(m)
		by = new Float32Array(m)
		tx = new Float32Array(m)
		ty = new Float32Array(m)
		for (let b = 0; b < mh; b++) {
			for (let a = 0; a < mw; a++) {
				ax[b * mw + a] = a * ms
				ay[b * mw + a] = b * ms
				bx[b * mw + a] = a * ms
				by[b * mw + a] = b * ms
			}
		}

		const forcing = setupForcing()
		viscosity = weighted<number>([
			[p.random(0.015, 0.03), 3],
			[p.random(0.03, 0.08), 3],
			[p.random(0.08, 0.18), 1],
		])
		confinement = weighted<number>([
			[p.random(0.05, 0.15), 2],
			[p.random(0.15, 0.35), 3],
			[p.random(0.35, 0.45), 1],
		])
		step = 0

		// Colours
		const rgb = paletteToRgb(p, colors).sort(
			(a, b) => luminance(a) - luminance(b),
		)
		const darkGround =
			rgb.length > 3 && luminance(rgb[0]) < 70 && p.random(1) < 0.2
		const lightest = rgb[rgb.length - 1]
		paper = darkGround
			? rgb[0]
			: luminance(lightest) > 170
				? mix(lightest, CREAM, 0.25)
				: mix(lightest, CREAM, 0.65)
		const inks = (darkGround ? rgb.slice(1) : rgb.slice(0, -1)).sort(() =>
			p.random(-1, 1),
		)
		if (inks.length === 0) inks.push(mix(paper, BLACK, 0.6))
		const scheme = weighted<string>([
			["cycle", 3],
			["paper", 3],
			["duo", 2],
			["random", 2],
		])
		inkSeq = []
		if (scheme === "cycle") {
			inkSeq = inks.slice(0, Math.max(2, p.floor(p.random(2, inks.length + 1))))
		} else if (scheme === "paper") {
			// Inks separated by paper-coloured bands
			const used = inks.slice(
				0,
				Math.max(1, p.floor(p.random(1, inks.length + 1))),
			)
			for (const c of used) inkSeq.push(c, paper)
		} else if (scheme === "duo") {
			const a = inks[0]
			const b = inks.length > 1 ? inks[1] : paper
			const accent = inks.length > 2 ? inks[2] : paper
			for (let k = 0; k < 14; k++)
				inkSeq.push(p.random(1) < 0.1 ? accent : k % 2 ? a : b)
		} else {
			const pool = [...inks, paper]
			for (let k = 0; k < 17; k++) inkSeq.push(pick(pool))
		}
		if (inkSeq.length < 2) inkSeq.push(paper)
		const darkest = rgb[0]
		gradeTo = p.random(1) < 0.6 ? mix(darkest, BLACK, 0.4) : WHITE
		grade = p.random(1) < 0.45 ? 0 : p.random(0.06, 0.2)
		contour = darkGround ? mix(paper, WHITE, 0.6) : mix(darkest, BLACK, 0.5)
		contourAlpha = weighted<number>([
			[0, 1],
			[p.random(0.2, 0.35), 3],
			[p.random(0.45, 0.65), 1],
		])
		setupDye(forcing)

		framed = p.random(1) < 0.35
		const pad = p.random(0.04, 0.08) * minDim
		frame = framed
			? { x0: pad, y0: pad, x1: w - pad, y1: h - pad }
			: { x0: 0, y0: 0, x1: w, y1: h }

		context.save()
		context.fillStyle = css(paper)
		context.fillRect(0, 0, w, h)
		context.restore()
		finished = false
		context.canvas.dataset.done = "false"
		p.loop()
	}

	p.draw = (): void => {
		if (finished) return
		const start = performance.now()
		while (step < totalSteps && performance.now() - start < STEP_BUDGET_MS)
			simulate()
		if (step >= totalSteps) {
			render()
			finished = true
			p.noLoop()
			context.canvas.dataset.done = "true"
		} else {
			drawPreview()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_fluid",
	})
}

new p5(sketch)
