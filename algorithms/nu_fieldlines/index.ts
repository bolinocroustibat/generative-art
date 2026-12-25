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

// Electric field lines around point charges, line charges and dipoles. The field
// E = Σ q·(p − c)/|p − c|³ is traced with an adaptive RK4 step (step doubling), from seeds
// spread evenly around each charge, and lines stop at a charge, at the frame, or when they
// come too close to an earlier line (evenly spaced streamline placement). Gaps can be
// filled with lines seeded beside existing ones. Behind the lines, the potential Σ q/|p − c|
// can be quantised into palette bands or contour lines. A second field, rotated, sometimes
// weaves across the first. Lines are drawn as ribbons whose width follows the field.
// Drawn over several frames.

const DENSITY = 2
const FRAME_BUDGET_MS = 45
const SEGMENT_SOURCES = 28

type Pole = {
	x1: number
	y1: number
	x2: number
	y2: number
	q: number
	seeds: number
	exempt: number
	stop: number
	color: number
}

type Line = {
	xs: number[]
	ys: number[]
	mags: number[]
	poleA: number
	poleB: number
}

type Background = "flat" | "bands" | "contours" | "dark"
type ColorMode = "origin" | "potential" | "gradient" | "single" | "shift"
type WidthMode = "field" | "inverse" | "constant" | "swell"

// Points of accepted lines in a bucket grid, for spacing tests
class SpacingGrid {
	private cell: number
	private cols: number
	private rows: number
	private cells: number[][]
	private xs: number[] = []
	private ys: number[] = []
	private ids: number[] = []
	private arcs: number[] = []
	private log: number[] = []

	constructor(width: number, height: number, cell: number) {
		this.cell = cell
		this.cols = Math.ceil(width / cell) + 2
		this.rows = Math.ceil(height / cell) + 2
		this.cells = Array.from({ length: this.cols * this.rows }, () => [])
	}

	private index(x: number, y: number): number {
		const cx = Math.min(
			this.cols - 1,
			Math.max(0, Math.floor(x / this.cell) + 1),
		)
		const cy = Math.min(
			this.rows - 1,
			Math.max(0, Math.floor(y / this.cell) + 1),
		)
		return cy * this.cols + cx
	}

	// Starts recording the points of a line, so they can be removed if it is rejected
	begin(): void {
		this.log = []
	}

	add(x: number, y: number, id: number, arc: number): void {
		const c = this.index(x, y)
		this.cells[c].push(this.xs.length)
		this.xs.push(x)
		this.ys.push(y)
		this.ids.push(id)
		this.arcs.push(arc)
		this.log.push(c)
	}

	// Removes the points added since begin()
	rollback(): void {
		for (let i = this.log.length - 1; i >= 0; i--) this.cells[this.log[i]].pop()
		const keep = this.xs.length - this.log.length
		this.xs.length = keep
		this.ys.length = keep
		this.ids.length = keep
		this.arcs.length = keep
		this.log = []
	}

	// True when a point closer than r belongs to another line, or to the same line
	// further than selfGap away along it (the line closing on itself)
	near(
		x: number,
		y: number,
		r: number,
		id: number,
		arc: number,
		selfGap: number,
	): boolean {
		const r2 = r * r
		const cx = Math.floor(x / this.cell) + 1
		const cy = Math.floor(y / this.cell) + 1
		const reach = Math.ceil(r / this.cell)
		for (let j = cy - reach; j <= cy + reach; j++) {
			if (j < 0 || j >= this.rows) continue
			for (let i = cx - reach; i <= cx + reach; i++) {
				if (i < 0 || i >= this.cols) continue
				for (const k of this.cells[j * this.cols + i]) {
					const dx = this.xs[k] - x
					const dy = this.ys[k] - y
					if (dx * dx + dy * dy >= r2) continue
					if (this.ids[k] !== id || Math.abs(this.arcs[k] - arc) > selfGap)
						return true
				}
			}
		}
		return false
	}
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D
	let work: Generator<void, void, void> | null = null

	// Field sources: every point charge, and each line charge split into many
	let ns = 0
	let sx = new Float64Array(0)
	let sy = new Float64Array(0)
	let sq = new Float64Array(0)
	let soft2 = 1
	let poles: Pole[] = []

	// Scratch outputs of the field functions
	let fx = 0
	let fy = 0
	let lastMag = 0
	let dirX = 0
	let dirY = 0
	let stepX = 0
	let stepY = 0

	let W = 1
	let H = 1
	let u = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(DENSITY)
		context = p.drawingContext as CanvasRenderingContext2D
		context.canvas.dataset.done = "false"
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11
	const css = (c: Rgb): string =>
		`rgb(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])})`
	const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
		a[0] + (b[0] - a[0]) * t,
		a[1] + (b[1] - a[1]) * t,
		a[2] + (b[2] - a[2]) * t,
	]

	const evalField = (x: number, y: number): void => {
		let ex = 0
		let ey = 0
		for (let i = 0; i < ns; i++) {
			const dx = x - sx[i]
			const dy = y - sy[i]
			const r2 = dx * dx + dy * dy + soft2
			const inv = sq[i] / (r2 * Math.sqrt(r2))
			ex += dx * inv
			ey += dy * inv
		}
		fx = ex
		fy = ey
	}

	const potential = (x: number, y: number): number => {
		let v = 0
		for (let i = 0; i < ns; i++) {
			const dx = x - sx[i]
			const dy = y - sy[i]
			v += sq[i] / Math.sqrt(dx * dx + dy * dy + soft2)
		}
		return v
	}

	// Unit field direction, rotated by (c, s) and signed; false where the field vanishes
	const direction = (
		x: number,
		y: number,
		c: number,
		s: number,
		sign: number,
	): boolean => {
		evalField(x, y)
		const m = Math.hypot(fx, fy)
		lastMag = m
		if (m < 1e-14) return false
		const ux = fx / m
		const uy = fy / m
		dirX = sign * (ux * c - uy * s)
		dirY = sign * (ux * s + uy * c)
		return true
	}

	const rk4 = (
		x: number,
		y: number,
		h: number,
		c: number,
		s: number,
		sign: number,
	): boolean => {
		if (!direction(x, y, c, s, sign)) return false
		const k1x = dirX
		const k1y = dirY
		if (!direction(x + k1x * h * 0.5, y + k1y * h * 0.5, c, s, sign))
			return false
		const k2x = dirX
		const k2y = dirY
		if (!direction(x + k2x * h * 0.5, y + k2y * h * 0.5, c, s, sign))
			return false
		const k3x = dirX
		const k3y = dirY
		if (!direction(x + k3x * h, y + k3y * h, c, s, sign)) return false
		stepX = x + (h / 6) * (k1x + 2 * k2x + 2 * k3x + dirX)
		stepY = y + (h / 6) * (k1y + 2 * k2y + 2 * k3y + dirY)
		return true
	}

	const poleDistance = (k: number, x: number, y: number): number => {
		const pole = poles[k]
		const dx = pole.x2 - pole.x1
		const dy = pole.y2 - pole.y1
		const l2 = dx * dx + dy * dy
		let t = 0
		if (l2 > 0)
			t = Math.max(
				0,
				Math.min(1, ((x - pole.x1) * dx + (y - pole.y1) * dy) / l2),
			)
		return Math.hypot(x - pole.x1 - dx * t, y - pole.y1 - dy * t)
	}

	const poleProjection = (
		k: number,
		x: number,
		y: number,
	): [number, number] => {
		const pole = poles[k]
		const dx = pole.x2 - pole.x1
		const dy = pole.y2 - pole.y1
		const l2 = dx * dx + dy * dy
		let t = 0
		if (l2 > 0)
			t = Math.max(
				0,
				Math.min(1, ((x - pole.x1) * dx + (y - pole.y1) * dy) / l2),
			)
		return [pole.x1 + dx * t, pole.y1 + dy * t]
	}

	// ---- Charges ----

	const addPoint = (x: number, y: number, q: number): void => {
		poles.push({
			x1: x,
			y1: y,
			x2: x,
			y2: y,
			q,
			seeds: 0,
			exempt: 0,
			stop: 0,
			color: 0,
		})
	}

	const randomStrength = (): number => 0.35 + p.random(1) ** 2 * 2.2

	const placeCharges = (): string => {
		const margin = Math.min(W, H) * p.random(0.06, 0.16)
		const layout = p.random([
			"random",
			"random",
			"ring",
			"lattice",
			"clusters",
			"spiral",
		])
		const positive = p.random([0.5, 0.5, 0.35, 0.65, 0.8])
		const sign = (): number => (p.random(1) < positive ? 1 : -1)
		const rx = (): number => p.random(margin, W - margin)
		const ry = (): number => p.random(margin, H - margin)

		if (layout === "random") {
			const n = p.floor(p.random(2, 23))
			for (let i = 0; i < n; i++)
				addPoint(rx(), ry(), sign() * randomStrength())
		} else if (layout === "ring") {
			const n = p.floor(p.random(3, 16))
			const cx = W / 2 + p.random(-0.1, 0.1) * W
			const cy = H / 2 + p.random(-0.1, 0.1) * H
			const r = Math.min(W, H) * p.random(0.2, 0.4)
			const stretch = p.random([1, 1, W / H])
			const a0 = p.random(p.TWO_PI)
			const alternate = p.random(1) < 0.6
			const q = randomStrength()
			for (let i = 0; i < n; i++) {
				const a = a0 + (i / n) * p.TWO_PI
				const s = alternate ? (i % 2 === 0 ? 1 : -1) : sign()
				addPoint(cx + Math.cos(a) * r * stretch, cy + Math.sin(a) * r, s * q)
			}
			if (p.random(1) < 0.5) addPoint(cx, cy, sign() * randomStrength() * 2)
		} else if (layout === "lattice") {
			const cols = p.floor(p.random(2, 6))
			const rows = p.floor(p.random(2, 5))
			const pattern = p.random(["checker", "rows", "random"])
			const jitter = p.random(0, 0.25)
			const q = randomStrength()
			for (let j = 0; j < rows; j++) {
				for (let i = 0; i < cols; i++) {
					const x =
						margin +
						((i + 0.5 + p.random(-jitter, jitter)) / cols) * (W - 2 * margin)
					const y =
						margin +
						((j + 0.5 + p.random(-jitter, jitter)) / rows) * (H - 2 * margin)
					const s =
						pattern === "checker"
							? (i + j) % 2 === 0
								? 1
								: -1
							: pattern === "rows"
								? j % 2 === 0
									? 1
									: -1
								: sign()
					addPoint(x, y, s * q * p.random(0.8, 1.2))
				}
			}
		} else if (layout === "clusters") {
			const k = p.floor(p.random(2, 5))
			for (let c = 0; c < k; c++) {
				const cx = rx()
				const cy = ry()
				const s = c % 2 === 0 ? 1 : -1
				const n = p.floor(p.random(2, 8))
				const spread = Math.min(W, H) * p.random(0.03, 0.1)
				for (let i = 0; i < n; i++) {
					const x = Math.min(
						W - margin,
						Math.max(margin, cx + p.randomGaussian(0, spread)),
					)
					const y = Math.min(
						H - margin,
						Math.max(margin, cy + p.randomGaussian(0, spread)),
					)
					addPoint(x, y, s * randomStrength() * 0.6)
				}
			}
		} else {
			// Golden-angle spiral
			const n = p.floor(p.random(8, 30))
			const cx = W / 2
			const cy = H / 2
			const r = Math.min(W, H) * p.random(0.3, 0.45)
			const golden = Math.PI * (3 - Math.sqrt(5))
			const q = randomStrength()
			const period = p.random([2, 3])
			for (let i = 1; i <= n; i++) {
				const rr = r * Math.sqrt(i / n)
				const a = i * golden
				addPoint(
					cx + Math.cos(a) * rr * (W / H) ** 0.5,
					cy + Math.sin(a) * rr,
					(i % period === 0 ? -1 : 1) * q * p.random(0.7, 1.1),
				)
			}
		}

		// Dipoles
		if (p.random(1) < 0.35) {
			const n = p.floor(p.random(1, 5))
			for (let i = 0; i < n; i++) {
				const x = rx()
				const y = ry()
				const a = p.random(p.TWO_PI)
				const d = p.random(14, 50) * u
				const q = randomStrength()
				addPoint(x + Math.cos(a) * d, y + Math.sin(a) * d, q)
				addPoint(x - Math.cos(a) * d, y - Math.sin(a) * d, -q)
			}
		}
		// Line charges
		if (p.random(1) < 0.35) {
			const n = p.floor(p.random(1, 4))
			for (let i = 0; i < n; i++) {
				const x = rx()
				const y = ry()
				const a = p.random([0, Math.PI / 2, p.random(p.TWO_PI)])
				const l = Math.min(W, H) * p.random(0.12, 0.4)
				poles.push({
					x1: x - (Math.cos(a) * l) / 2,
					y1: y - (Math.sin(a) * l) / 2,
					x2: x + (Math.cos(a) * l) / 2,
					y2: y + (Math.sin(a) * l) / 2,
					q: sign() * randomStrength() * p.random(1.5, 3),
					seeds: 0,
					exempt: 0,
					stop: 0,
					color: 0,
				})
			}
		}
		if (poles.length > 30) poles.length = 30
		if (!poles.some((c) => c.q > 0)) poles[0].q = Math.abs(poles[0].q)
		return layout
	}

	const buildSources = (): void => {
		const list: [number, number, number][] = []
		for (const pole of poles) {
			if (pole.x1 === pole.x2 && pole.y1 === pole.y2) {
				list.push([pole.x1, pole.y1, pole.q])
			} else {
				for (let i = 0; i < SEGMENT_SOURCES; i++) {
					const t = (i + 0.5) / SEGMENT_SOURCES
					list.push([
						pole.x1 + (pole.x2 - pole.x1) * t,
						pole.y1 + (pole.y2 - pole.y1) * t,
						pole.q / SEGMENT_SOURCES,
					])
				}
			}
		}
		ns = list.length
		sx = new Float64Array(ns)
		sy = new Float64Array(ns)
		sq = new Float64Array(ns)
		for (let i = 0; i < ns; i++) {
			sx[i] = list[i][0]
			sy[i] = list[i][1]
			sq[i] = list[i][2]
		}
	}

	// ---- Generation ----

	const generate = (): void => {
		p.randomSeed(seed)
		W = p.width
		H = p.height
		u = Math.min(W, H) / 960
		poles = []
		placeCharges()
		soft2 = (3 * u) ** 2
		buildSources()
		context.canvas.dataset.done = "false"
		work = run()
		p.loop()
	}

	function* run(): Generator<void, void, void> {
		const rgb = paletteToRgb(p, colors).sort(
			(a, b) => luminance(a) - luminance(b),
		)
		if (rgb.length === 0) rgb.push([20, 20, 20], [240, 240, 240])
		if (rgb.length === 1)
			rgb.push(luminance(rgb[0]) > 128 ? [20, 20, 20] : [240, 240, 240])
		const darkest = rgb[0]
		const lightest = rgb[rgb.length - 1]

		const background: Background = p.random([
			"flat",
			"flat",
			"bands",
			"bands",
			"contours",
			"dark",
			"dark",
		])
		let ground: Rgb
		if (background === "dark") ground = darkest
		else if (background === "flat" && rgb.length > 3 && p.random(1) < 0.3)
			ground = rgb[1 + p.floor(p.random(rgb.length - 2))]
		else ground = p.random(1) < 0.7 ? lightest : darkest
		const groundLum = luminance(ground)

		// Inks: the colors that read on the ground
		let inks = rgb.filter((c) => Math.abs(luminance(c) - groundLum) > 55)
		if (inks.length === 0)
			inks = [groundLum > 128 ? [15, 15, 18] : [245, 242, 235]]
		inks = p.shuffle(inks)

		// Potential mapping: asinh of the scaled potential, quantised into bands
		const samples: number[] = []
		const mags: number[] = []
		for (let i = 0; i < 600; i++) {
			const x = p.random(W)
			const y = p.random(H)
			samples.push(potential(x, y))
			evalField(x, y)
			mags.push(Math.hypot(fx, fy))
		}
		const absSorted = samples.map(Math.abs).sort((a, b) => a - b)
		const vScale =
			1 /
			(absSorted[Math.floor(absSorted.length / 2)] || 1) /
			p.random(0.4, 1.4)
		const tSorted = samples
			.map((v) => Math.asinh(v * vScale))
			.sort((a, b) => a - b)
		const tLow = tSorted[Math.floor(tSorted.length * 0.03)]
		const tHigh = tSorted[Math.floor(tSorted.length * 0.97)]
		const bandCount = p.floor(p.random(7, 26))
		const bandStep = Math.max(1e-6, (tHigh - tLow) / bandCount)
		const bandOffset = p.random(bandStep)
		const magRef = mags.sort((a, b) => a - b)[Math.floor(mags.length / 2)] || 1
		const transformed = (x: number, y: number): number =>
			Math.asinh(potential(x, y) * vScale)
		const bandOf = (t: number): number =>
			Math.floor((t - bandOffset) / bandStep)

		// Band colors
		const bandScheme = p.random(["cycle", "ramp", "stripes"])
		const bandPool = p.shuffle(rgb.filter((c) => c !== ground))
		if (bandPool.length === 0) bandPool.push(inks[0])
		const bandMix =
			background === "bands"
				? p.random(0.8, 1)
				: background === "dark"
					? p.random(0.06, 0.16)
					: 0
		const rampSpeed = p.random(0.15, 0.5)
		const stripeInk = bandPool[0]
		const bandColor = (b: number): Rgb => {
			let c: Rgb
			if (bandScheme === "cycle")
				c =
					bandPool[((b % bandPool.length) + bandPool.length) % bandPool.length]
			else if (bandScheme === "ramp") {
				const ping = [...bandPool, ...bandPool.slice(1, -1).reverse()]
				c = gradientColor(ping, Math.abs(b * rampSpeed + 100), 1)
			} else c = b % 2 === 0 ? ground : mix(ground, stripeInk, 0.55)
			return mix(ground, c, bandMix)
		}

		// ---- Background ----
		const D = DENSITY
		const dw = context.canvas.width
		const dh = context.canvas.height
		const image = new ImageData(dw, dh)
		const out = image.data
		const grain = p.random([0, 3, 6, 9])
		const useField =
			background === "bands" || background === "contours" || bandMix > 0
		const cw = Math.ceil(W) + 2
		const ch = Math.ceil(H) + 2
		const coarse = new Float32Array(useField ? cw * ch : 0)
		if (useField) {
			for (let j = 0; j < ch; j++) {
				for (let i = 0; i < cw; i++) coarse[j * cw + i] = transformed(i, j)
				if (j % 24 === 0) yield
			}
		}
		const contourInk = inks[inks.length - 1]
		const contourWidth = p.random(0.5, 1.4) * D * u
		const contourAlpha = p.random(0.45, 0.9)
		for (let y = 0; y < dh; y++) {
			const cy = (y + 0.5) / D
			const j0 = Math.min(ch - 2, Math.floor(cy))
			const ty = cy - j0
			for (let x = 0; x < dw; x++) {
				let r = ground[0]
				let g = ground[1]
				let b = ground[2]
				if (useField) {
					const cx = (x + 0.5) / D
					const i0 = Math.min(cw - 2, Math.floor(cx))
					const tx = cx - i0
					const k = j0 * cw + i0
					const a00 = coarse[k]
					const a10 = coarse[k + 1]
					const a01 = coarse[k + cw]
					const a11 = coarse[k + cw + 1]
					const t =
						a00 +
						(a10 - a00) * tx +
						(a01 - a00) * ty +
						(a00 - a10 - a01 + a11) * tx * ty
					const gx = ((a10 - a00) * (1 - ty) + (a11 - a01) * ty) / D
					const gy = ((a01 - a00) * (1 - tx) + (a11 - a10) * tx) / D
					const grad = Math.hypot(gx, gy) + 1e-9
					const f = (t - bandOffset) / bandStep
					const band = Math.floor(f)
					const frac = f - band
					if (background === "contours") {
						const dist = (Math.min(frac, 1 - frac) * bandStep) / grad
						const spacing = bandStep / grad
						const fade = Math.max(
							0,
							Math.min(1, (spacing - 3 * contourWidth) / (3 * contourWidth)),
						)
						const a =
							Math.max(0, Math.min(1, contourWidth * 0.5 + 0.5 - dist)) *
							fade *
							contourAlpha
						r += (contourInk[0] - r) * a
						g += (contourInk[1] - g) * a
						b += (contourInk[2] - b) * a
					} else {
						let c = bandColor(band)
						const dl = (frac * bandStep) / grad
						const du = ((1 - frac) * bandStep) / grad
						if (dl < 0.5) c = mix(c, bandColor(band - 1), 0.5 - dl)
						else if (du < 0.5) c = mix(c, bandColor(band + 1), 0.5 - du)
						r = c[0]
						g = c[1]
						b = c[2]
					}
				}
				const o = (y * dw + x) * 4
				if (grain > 0) {
					let h = (x * 374761393 + y * 668265263) ^ seed
					h = Math.imul(h ^ (h >>> 13), 1274126177)
					const n = (((h ^ (h >>> 16)) & 255) / 255 - 0.5) * grain
					r += n
					g += n
					b += n
				}
				out[o] = r
				out[o + 1] = g
				out[o + 2] = b
				out[o + 3] = 255
			}
			if (y % 64 === 0) yield
		}
		context.save()
		context.setTransform(1, 0, 0, 1, 0, 0)
		context.putImageData(image, 0, 0)
		context.restore()
		yield

		// ---- Line style ----
		const colorMode: ColorMode =
			background === "bands"
				? p.random(["single", "shift", "shift"])
				: p.random(["origin", "origin", "potential", "gradient", "single"])
		const widthMode: WidthMode = p.random([
			"field",
			"field",
			"inverse",
			"constant",
			"swell",
		])
		const dsep = p.random(5, 17) * u
		const widthBase = Math.min(
			dsep * 0.42,
			p.random(background === "dark" ? 0.9 : 0.6, 2.6) * u,
		)
		const glow = background === "dark" && p.random(1) < 0.7
		const markers = p.random(["none", "none", "dot", "rings"])
		const swirl =
			p.random(1) < 0.2 ? p.random([-1, 1]) * p.random(0.15, 0.6) : 0
		const fill = p.random(1) < 0.55
		const lineDensity = p.random(10, 34) * (dsep < 8 * u ? 1.5 : 1)
		const singleInk =
			background === "bands" ? (groundLum > 128 ? darkest : lightest) : inks[0]
		const gradientInks =
			inks.length > 1 ? inks : [inks[0], mix(inks[0], ground, 0.5)]
		poles.forEach((pole, k) => {
			pole.color = k % inks.length
		})

		const colorAt = (line: Line, i: number, t: number): Rgb => {
			if (colorMode === "single") {
				if (background !== "bands") return singleInk
				// On bands, the extreme that reads on the band under the line
				return luminance(bandColor(bandOf(t))) > 115 ? darkest : lightest
			}
			if (colorMode === "origin") {
				let k =
					line.poleA >= 0 && poles[line.poleA].q > 0 ? line.poleA : line.poleB
				if (k < 0) k = line.poleA
				if (k < 0) {
					let best = Number.POSITIVE_INFINITY
					const mx = line.xs[i]
					const my = line.ys[i]
					poles.forEach((_, n) => {
						const d = poleDistance(n, mx, my)
						if (d < best) {
							best = d
							k = n
						}
					})
				}
				return inks[poles[Math.max(0, k)].color]
			}
			if (colorMode === "potential") {
				const b = bandOf(t)
				return inks[((b % inks.length) + inks.length) % inks.length]
			}
			if (colorMode === "shift") {
				// The pool color half a cycle away from the band under the line
				const b = bandOf(t) + Math.max(1, Math.floor(bandPool.length / 2))
				const c =
					bandPool[((b % bandPool.length) + bandPool.length) % bandPool.length]
				const under = bandColor(bandOf(t))
				if (Math.abs(luminance(c) - luminance(under)) > 40) return c
				return luminance(under) > 115 ? darkest : lightest
			}
			return gradientColor(
				gradientInks,
				Math.abs((t - tLow) / (tHigh - tLow + 1e-9)) *
					(gradientInks.length - 1) +
					0.001,
				1,
			)
		}

		// ---- Tracing ----
		const traceField = function* (
			rotation: number,
			spacing: number,
			withPoles: boolean,
			fillGaps: boolean,
			draw: (line: Line) => void,
		): Generator<void, void, void> {
			const c = Math.cos(rotation)
			const s = Math.sin(rotation)
			const dtest = spacing * 0.5
			const grid = new SpacingGrid(W, H, spacing)
			const hMax = Math.min(3.5 * u, spacing * 0.4)
			const hMin = 0.15 * u
			const tol = 0.01 * u
			const selfGap = spacing * 4
			const magTiny = magRef * 1e-4
			const endsAtPoles = rotation === 0
			let id = 0
			const queue: [number, number][] = []

			const exemptAt = (x: number, y: number): boolean => {
				for (let k = 0; k < poles.length; k++)
					if (poleDistance(k, x, y) < poles[k].exempt) return true
				return false
			}

			// Traces one direction; returns the pole reached, -1 otherwise
			const trace = (
				x0: number,
				y0: number,
				sign: number,
				arcSign: number,
				xs: number[],
				ys: number[],
				ms: number[],
			): number => {
				let x = x0
				let y = y0
				let arc = 0
				let h = hMax * 0.5
				for (let step = 0; step < 6000; step++) {
					let accepted = false
					for (let tries = 0; tries < 10; tries++) {
						if (!rk4(x, y, h, c, s, sign)) return -1
						const ax = stepX
						const ay = stepY
						if (!rk4(x, y, h * 0.5, c, s, sign)) return -1
						if (!rk4(stepX, stepY, h * 0.5, c, s, sign)) return -1
						const err = Math.hypot(ax - stepX, ay - stepY)
						if (err > tol && h > hMin) {
							h = Math.max(hMin, h * 0.5)
							continue
						}
						if (err < tol * 0.1) h = Math.min(hMax, h * 1.6)
						accepted = true
						break
					}
					if (!accepted) return -1
					arc += Math.hypot(stepX - x, stepY - y) * arcSign
					x = stepX
					y = stepY
					if (x < -3 * u || x > W + 3 * u || y < -3 * u || y > H + 3 * u) {
						xs.push(x)
						ys.push(y)
						ms.push(lastMag)
						return -1
					}
					let inExempt = false
					for (let k = 0; k < poles.length; k++) {
						const d = poleDistance(k, x, y)
						if (d < poles[k].stop) {
							if (endsAtPoles) {
								const [px, py] = poleProjection(k, x, y)
								xs.push(px)
								ys.push(py)
								ms.push(lastMag)
							}
							return k
						}
						if (d < poles[k].exempt) inExempt = true
					}
					if (!inExempt && grid.near(x, y, dtest, id, arc, selfGap)) return -1
					xs.push(x)
					ys.push(y)
					ms.push(lastMag)
					grid.add(x, y, id, arc)
					if (lastMag < magTiny) return -1
				}
				return -1
			}

			const lineLength = (xs: number[], ys: number[]): number => {
				let l = 0
				for (let i = 1; i < xs.length; i++)
					l += Math.hypot(xs[i] - xs[i - 1], ys[i] - ys[i - 1])
				return l
			}

			const accept = (line: Line): void => {
				draw(line)
				if (!fillGaps) return
				let acc = 0
				for (let i = 1; i < line.xs.length - 1; i++) {
					acc += Math.hypot(
						line.xs[i] - line.xs[i - 1],
						line.ys[i] - line.ys[i - 1],
					)
					if (acc < spacing) continue
					acc = 0
					const tx = line.xs[i + 1] - line.xs[i - 1]
					const ty = line.ys[i + 1] - line.ys[i - 1]
					const l = Math.hypot(tx, ty) || 1
					queue.push([
						line.xs[i] - (ty / l) * spacing,
						line.ys[i] + (tx / l) * spacing,
					])
					queue.push([
						line.xs[i] + (ty / l) * spacing,
						line.ys[i] - (tx / l) * spacing,
					])
				}
			}

			// Lines from the charges, the strongest first, positive before negative
			if (withPoles) {
				const order = poles
					.map((_, k) => k)
					.sort(
						(a, b) =>
							Math.sign(poles[b].q) - Math.sign(poles[a].q) ||
							Math.abs(poles[b].q) - Math.abs(poles[a].q),
					)
				for (const k of order) {
					const pole = poles[k]
					const sign = pole.q > 0 ? 1 : -1
					const isPoint = pole.x1 === pole.x2 && pole.y1 === pole.y2
					const seeds: [number, number][] = []
					if (isPoint) {
						const a0 = p.random(p.TWO_PI)
						for (let i = 0; i < pole.seeds; i++) {
							const a = a0 + (i / pole.seeds) * p.TWO_PI
							seeds.push([
								pole.x1 + Math.cos(a) * pole.exempt,
								pole.y1 + Math.sin(a) * pole.exempt,
							])
						}
					} else {
						const dx = pole.x2 - pole.x1
						const dy = pole.y2 - pole.y1
						const l = Math.hypot(dx, dy)
						const nx = -dy / l
						const ny = dx / l
						const half = Math.max(2, Math.round(pole.seeds / 2))
						for (let i = 0; i < half; i++) {
							const t = (i + 0.5) / half
							for (const side of [1, -1])
								seeds.push([
									pole.x1 + dx * t + nx * side * pole.exempt,
									pole.y1 + dy * t + ny * side * pole.exempt,
								])
						}
					}
					const seedGap = isPoint
						? Math.min(
								spacing * 0.8,
								((p.TWO_PI * pole.exempt) / pole.seeds) * 0.85,
							)
						: spacing * 0.6
					for (const [x0, y0] of seeds) {
						if (x0 < 0 || x0 > W || y0 < 0 || y0 > H) continue
						if (grid.near(x0, y0, seedGap, -1, 0, 0)) continue
						grid.begin()
						const xs: number[] = []
						const ys: number[] = []
						const ms: number[] = []
						const [px, py] = poleProjection(k, x0, y0)
						xs.push(px, x0)
						ys.push(py, y0)
						evalField(x0, y0)
						const m0 = Math.hypot(fx, fy)
						ms.push(m0 * 4, m0)
						const end = trace(x0, y0, sign, 1, xs, ys, ms)
						if (lineLength(xs, ys) < pole.exempt + dtest) {
							grid.rollback()
							continue
						}
						accept({ xs, ys, mags: ms, poleA: k, poleB: end })
						id++
						yield
					}
				}
			} else {
				// Candidate seeds on a jittered grid
				const step = spacing * 3
				for (let y = step / 2; y < H; y += step)
					for (let x = step / 2; x < W; x += step)
						queue.push([
							x + p.random(-step, step) * 0.4,
							y + p.random(-step, step) * 0.4,
						])
				p.shuffle(queue, true)
			}

			// Lines beside existing ones, traced both ways
			const minLength = spacing * 2.5
			let processed = 0
			while (queue.length > 0) {
				const seedPoint = fillGaps && withPoles ? queue.shift() : queue.pop()
				if (!seedPoint) break
				const [x0, y0] = seedPoint
				if (x0 < 0 || x0 > W || y0 < 0 || y0 > H) continue
				if (exemptAt(x0, y0)) continue
				if (grid.near(x0, y0, spacing * 0.95, -1, 0, 0)) continue
				grid.begin()
				const bx: number[] = []
				const by: number[] = []
				const bm: number[] = []
				const startA = trace(x0, y0, -1, -1, bx, by, bm)
				bx.reverse()
				by.reverse()
				bm.reverse()
				evalField(x0, y0)
				bx.push(x0)
				by.push(y0)
				bm.push(Math.hypot(fx, fy))
				grid.add(x0, y0, id, 0)
				const endB = trace(x0, y0, 1, 1, bx, by, bm)
				if (lineLength(bx, by) < minLength) {
					grid.rollback()
					continue
				}
				accept({ xs: bx, ys: by, mags: bm, poleA: startA, poleB: endB })
				id++
				processed++
				if (processed % 2 === 0) yield
			}
		}

		// Seeds per charge, and the radius inside which lines may converge
		const sumPositive = poles.reduce((a, c) => a + Math.max(0, c.q), 0)
		for (const pole of poles) {
			const isPoint = pole.x1 === pole.x2 && pole.y1 === pole.y2
			const share = Math.abs(pole.q) / Math.max(1, sumPositive / 3)
			pole.seeds = Math.max(4, Math.min(150, Math.round(share * lineDensity)))
			pole.stop = isPoint ? 2.5 * u : 1.5 * u
			pole.exempt = isPoint
				? Math.max(pole.stop * 2, (pole.seeds * dsep * 0.5) / p.TWO_PI)
				: Math.max(pole.stop * 2, dsep * 0.6)
			if (!isPoint) {
				const l = Math.hypot(pole.x2 - pole.x1, pole.y2 - pole.y1)
				pole.seeds = Math.max(4, Math.round((l / dsep) * 2))
			}
		}

		// Ribbon drawing
		const ribbon = (
			line: Line,
			widthScale: number,
			halo: Rgb | null,
			colorFn: (line: Line, i: number, t: number) => Rgb,
		): void => {
			const n = line.xs.length
			if (n < 2) return
			const xs = line.xs
			const ys = line.ys
			const arcs = new Float64Array(n)
			for (let i = 1; i < n; i++)
				arcs[i] = arcs[i - 1] + Math.hypot(xs[i] - xs[i - 1], ys[i] - ys[i - 1])
			const total = arcs[n - 1] || 1
			const taper = Math.min(10 * u, total / 4)
			const ws = new Float64Array(n)
			const cols: string[] = []
			let firstColor: Rgb = singleInk
			for (let i = 0; i < n; i++) {
				const m = line.mags[i]
				let w = 1
				if (widthMode === "field")
					w = Math.min(2.4, Math.max(0.22, (m / magRef) ** 0.45))
				else if (widthMode === "inverse")
					w = Math.min(
						1.8,
						Math.max(0.25, (magRef / Math.max(m, 1e-12)) ** 0.3),
					)
				else if (widthMode === "swell")
					w = 0.15 + 0.85 * Math.sin((Math.PI * arcs[i]) / total) ** 0.7
				const tStart = line.poleA >= 0 ? 1 : Math.min(1, arcs[i] / taper)
				const tEnd =
					line.poleB >= 0 ? 1 : Math.min(1, (total - arcs[i]) / taper)
				w *= Math.sqrt(Math.min(tStart, tEnd))
				ws[i] = Math.max(0.18 * u, w * widthBase * widthScale)
				const t = colorMode === "origin" ? 0 : transformed(xs[i], ys[i])
				const col = colorFn(line, i, t)
				if (i === 0) firstColor = col
				cols.push(css(col))
			}
			if (glow || halo) {
				context.beginPath()
				context.moveTo(xs[0], ys[0])
				for (let i = 1; i < n; i++) context.lineTo(xs[i], ys[i])
				context.lineJoin = "round"
				context.lineCap = "round"
				if (halo) {
					context.strokeStyle = css(halo)
					context.lineWidth = widthBase * widthScale * 2 + 3 * u
					context.stroke()
				} else {
					context.globalCompositeOperation = "lighter"
					context.globalAlpha = 0.07
					context.strokeStyle = css(firstColor)
					context.lineWidth = widthBase * 7
					context.stroke()
					context.globalAlpha = 1
					context.globalCompositeOperation = "source-over"
				}
			}
			// Left and right edges
			const lx = new Float64Array(n)
			const ly = new Float64Array(n)
			const rx = new Float64Array(n)
			const ry = new Float64Array(n)
			for (let i = 0; i < n; i++) {
				const a = Math.max(0, i - 1)
				const b = Math.min(n - 1, i + 1)
				const tx = xs[b] - xs[a]
				const ty = ys[b] - ys[a]
				const l = Math.hypot(tx, ty) || 1
				const nx = (-ty / l) * ws[i] * 0.5
				const ny = (tx / l) * ws[i] * 0.5
				lx[i] = xs[i] + nx
				ly[i] = ys[i] + ny
				rx[i] = xs[i] - nx
				ry[i] = ys[i] - ny
			}
			let start = 0
			for (let i = 1; i <= n; i++) {
				if (i < n && cols[i] === cols[start]) continue
				const end = Math.min(i, n - 1)
				if (end > start) {
					context.beginPath()
					context.moveTo(lx[start], ly[start])
					for (let k = start + 1; k <= end; k++) context.lineTo(lx[k], ly[k])
					for (let k = end; k >= start; k--) context.lineTo(rx[k], ry[k])
					context.closePath()
					context.fillStyle = cols[start]
					context.fill()
				}
				start = i
			}
		}

		yield* traceField(swirl, dsep, true, fill, (line) =>
			ribbon(line, 1, null, colorAt),
		)

		// A second field, rotated, woven over the first
		if (background !== "bands" && dsep > 8 * u && p.random(1) < 0.35) {
			const rotation =
				p.random(1) < 0.6 ? Math.PI / 2 : p.random([-1, 1]) * p.random(0.6, 1.2)
			const ink =
				inks.length > 1 ? inks[inks.length - 1] : mix(inks[0], ground, 0.4)
			const halo = background === "contours" ? null : ground
			yield* traceField(
				rotation,
				dsep * p.random(1.4, 2.4),
				false,
				true,
				(line) => ribbon(line, 0.6, halo, () => ink),
			)
		}

		// Charge marks
		if (markers !== "none") {
			const ink = colorMode === "single" ? singleInk : inks[0]
			for (const pole of poles) {
				const isPoint = pole.x1 === pole.x2 && pole.y1 === pole.y2
				const r = (3 + Math.abs(pole.q) * 3) * u
				context.lineCap = "round"
				if (!isPoint) {
					context.strokeStyle = css(ink)
					context.lineWidth = 3 * u
					context.beginPath()
					context.moveTo(pole.x1, pole.y1)
					context.lineTo(pole.x2, pole.y2)
					context.stroke()
					continue
				}
				if (markers === "dot") {
					context.fillStyle = css(ground)
					context.strokeStyle = css(inks[pole.color])
					context.lineWidth = 1.5 * u
					context.beginPath()
					context.arc(pole.x1, pole.y1, r, 0, p.TWO_PI)
					context.fill()
					context.stroke()
					if (pole.q > 0) {
						context.fillStyle = css(inks[pole.color])
						context.beginPath()
						context.arc(pole.x1, pole.y1, r * 0.4, 0, p.TWO_PI)
						context.fill()
					}
				} else {
					context.strokeStyle = css(inks[pole.color])
					context.lineWidth = 0.8 * u
					for (let k = 1; k <= 3; k++) {
						context.beginPath()
						context.arc(
							pole.x1,
							pole.y1,
							pole.exempt * (0.35 + k * 0.3),
							0,
							p.TWO_PI,
						)
						context.stroke()
					}
				}
			}
		}
	}

	p.draw = (): void => {
		if (!work) return
		const start = performance.now()
		while (performance.now() - start < FRAME_BUDGET_MS) {
			if (work.next().done) {
				work = null
				p.noLoop()
				context.canvas.dataset.done = "true"
				return
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_fieldlines",
	})
}

new p5(sketch)
