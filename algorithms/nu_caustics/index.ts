import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import { packDiscs } from "../../helpers/packedTree.ts"
import { paletteToRgb, type Rgb } from "../../helpers/paletteGradient.ts"

// Light caustics. Parallel light falls at a slant on a sheet of glass or water whose top is a
// height field, drawn per seed among plane waves, noise (smooth or ridged), droplet ripples,
// a pack of lenses, cushioned or faceted glass blocks, and straight or circular reeded glass. Every
// ray is bent at the surface by Snell's law and travels down to a floor, where it lands in a
// buffer of device pixels; the brighter the pixel, the more rays it caught. The floor lies at
// a depth set from the surface's slope and scale, so some seeds show soft swells and others
// the sharp folded lines past the focus. With dispersion, each ink is its own refractive
// index and its own buffer, so the lines split into colored fringes. An aperture can let the
// light through a disc or a few panes only. The light is tone-mapped onto the palette: glowing
// on a dark floor, mixed as colored light, or printed in ink on paper, and the floor carries a
// faint pattern and grain. Rays are traced over frames.

const RAYS_PER_FRAME = 1600000

type Mode = "ramp" | "light" | "print"
type HeightFn = (x: number, y: number) => number

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D
	let width = 0
	let height = 0
	let image: ImageData | null = null
	let buffers: Float32Array[] = []
	let indices: number[] = []
	// Surface gradient on a grid of device pixels
	let gradX = new Float32Array(0)
	let gradY = new Float32Array(0)
	let gridW = 0
	let gridH = 0
	let gridStep = 1
	let gridX0 = 0
	let gridY0 = 0
	// Rays start on a jittered lattice over the source rectangle
	let srcX0 = 0
	let srcY0 = 0
	let srcX1 = 0
	let srcY1 = 0
	let rayStep = 1
	let rowY = 0
	let raysPerPixel = 1
	let depthPx = 1
	let lightX = 0
	let lightY = 0
	let lightZ = -1
	let shiftX = 0
	let shiftY = 0
	let aperture: (x: number, y: number) => boolean = () => true
	let mode: Mode = "ramp"
	let exposure = 0.5
	let ambient = 0.05
	let albedo: Float32Array = new Float32Array(0)
	let ramp: Rgb[] = []
	let inks: Rgb[] = []
	let floorColor: Rgb = [0, 0, 0]
	let lightest: Rgb = [255, 255, 255]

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
	const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
		a[0] + (b[0] - a[0]) * t,
		a[1] + (b[1] - a[1]) * t,
		a[2] + (b[2] - a[2]) * t,
	]
	const colorDistance = (a: Rgb, b: Rgb): number =>
		Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
	const WHITE: Rgb = [255, 255, 255]
	const BLACK: Rgb = [0, 0, 0]

	// Fast generator for the jitter of millions of rays, seeded from p.random
	let state = 1
	const rand = (): number => {
		state ^= state << 13
		state ^= state >>> 17
		state ^= state << 5
		return (state >>> 0) / 4294967296
	}

	const fbm = (
		x: number,
		y: number,
		octaves: number,
		ridged: boolean,
	): number => {
		let sum = 0
		let amp = 1
		let f = 1
		for (let o = 0; o < octaves; o++) {
			const n = simplexNoise(x * f + o * 31.7, y * f - o * 17.3)
			sum += (ridged ? 1 - Math.abs(n) * 2 : n) * amp
			amp *= 0.38
			f *= 2.03
		}
		return sum
	}

	// Height fields in a space where the canvas is 960 units high. Each returns the field and
	// its feature length, which sets the floor's depth.
	const makeSurface = (
		w: number,
		h: number,
	): {
		name: string
		fn: HeightFn
		length: number
		focus: [number, number]
	} => {
		const kind = p.random([
			"waves",
			"waves",
			"noise",
			"noise",
			"ripples",
			"lenses",
			"blocks",
			"reeded",
			"rings",
		])
		const ox = p.random(1000)
		const oy = p.random(1000)
		if (kind === "waves") {
			const count = p.floor(p.random(3, 10))
			const base = p.random(p.TWO_PI)
			const spread = p.random([0.3, 0.8, p.PI])
			const lMin = p.random(30, 70)
			const lMax = lMin * p.random(1.5, 4)
			const waves: number[][] = []
			let mean = 0
			for (let i = 0; i < count; i++) {
				const a = base + p.random(-spread, spread)
				const l = p.random(lMin, lMax)
				const k = p.TWO_PI / l
				waves.push([
					Math.cos(a) * k,
					Math.sin(a) * k,
					l * p.random(0.4, 1),
					p.random(p.TWO_PI),
				])
				mean += l / count
			}
			const warp = p.random([0, 0, 1.5, 4])
			const warpF = p.random(0.002, 0.006)
			return {
				name: kind,
				length: mean,
				focus: [0.5, 1.8],
				fn: (x, y) => {
					const wp = warp * simplexNoise(ox + x * warpF, oy + y * warpF)
					let s = 0
					for (const [kx, ky, a, ph] of waves)
						s += a * Math.sin(kx * x + ky * y + ph + wp)
					return s
				},
			}
		}
		if (kind === "noise") {
			const f = p.random(0.003, 0.012)
			const ridged = p.random(1) < 0.45
			const octaves = p.floor(p.random(2, ridged ? 3.5 : 5))
			const warp = p.random([0, 0, 60, 160])
			return {
				name: kind,
				length: 1 / f,
				focus: ridged ? [0.12, 0.35] : [0.3, 1.1],
				fn: (x, y) => {
					let wx = x
					let wy = y
					if (warp > 0) {
						wx += warp * simplexNoise(ox + x * f * 0.5, oy + y * f * 0.5)
						wy += warp * simplexNoise(oy + y * f * 0.5, ox - x * f * 0.5)
					}
					return fbm(ox + wx * f, oy + wy * f, octaves, ridged) / f
				},
			}
		}
		if (kind === "ripples") {
			const count = p.floor(p.random(1, 7))
			const drops: number[][] = []
			const l = p.random(22, 70)
			for (let i = 0; i < count; i++) {
				drops.push([
					p.random(-0.1, 1.1) * w,
					p.random(-0.1, 1.1) * h,
					l * p.random(0.7, 1.4),
					p.random(200, 700),
					p.random(p.TWO_PI),
				])
			}
			const swell = p.random([0, 0.4, 1])
			const sf = p.random(0.002, 0.005)
			return {
				name: kind,
				length: l,
				focus: [0.5, 1.6],
				fn: (x, y) => {
					let s = (swell * simplexNoise(ox + x * sf, oy + y * sf)) / sf / 20
					for (const [cx, cy, dl, decay, ph] of drops) {
						const r = Math.hypot(x - cx, y - cy)
						s +=
							dl *
							Math.sin((r / dl) * p.TWO_PI - ph) *
							Math.exp(-r / decay) *
							(r / (r + dl))
					}
					return s
				},
			}
		}
		if (kind === "lenses") {
			const minS = p.random(30, 90)
			const maxS = minS * p.random(1.5, 5)
			const margin = maxS
			const concave = p.random(1) < 0.25
			const discs = packDiscs(9000, maxS, () => ({
				x: p.random(-margin, w + margin),
				y: p.random(-margin, h + margin),
				s: p.random(minS, maxS) * p.random([1, 1, 0.6]),
			}))
			const gap = p.random([0.97, 0.9, 0.75])
			// Discs bucketed on a grid as large as the largest disc
			const buckets = new Map<number, number[][]>()
			const key = (gx: number, gy: number): number =>
				(gx + 1000) * 4000 + gy + 1000
			for (const d of discs) {
				const r = (d.s / 2) * gap
				const entry = [d.x, d.y, r, concave ? -1 : p.random(1) < 0.15 ? -1 : 1]
				const gx = Math.floor(d.x / maxS)
				const gy = Math.floor(d.y / maxS)
				const list = buckets.get(key(gx, gy))
				if (list) list.push(entry)
				else buckets.set(key(gx, gy), [entry])
			}
			let mean = 0
			for (const d of discs) mean += d.s / discs.length
			return {
				name: kind,
				length: mean,
				focus: [0.6, 3],
				fn: (x, y) => {
					const gx = Math.floor(x / maxS)
					const gy = Math.floor(y / maxS)
					for (let a = -1; a <= 1; a++) {
						for (let b = -1; b <= 1; b++) {
							const list = buckets.get(key(gx + a, gy + b))
							if (!list) continue
							for (const [cx, cy, r, sign] of list) {
								const d2 = (x - cx) ** 2 + (y - cy) ** 2
								if (d2 < r * r) return (sign * (r * r - d2)) / r
							}
						}
					}
					return 0
				},
			}
		}
		if (kind === "blocks") {
			const size = p.random(45, 160)
			const angle = p.random([0, p.QUARTER_PI, p.random(p.TWO_PI)])
			const ca = Math.cos(angle)
			const sa = Math.sin(angle)
			const profile = p.random(["pillow", "pyramid", "dome"])
			const wobble = p.random([0, 0, 0.3])
			return {
				name: kind,
				length: size,
				focus: profile === "pyramid" ? [0.15, 0.45] : [0.5, 1.6],
				fn: (x, y) => {
					const u =
						(x * ca + y * sa) / size +
						wobble * simplexNoise(ox + x * 0.004, oy + y * 0.004)
					const v = (-x * sa + y * ca) / size
					const du = u - Math.floor(u) - 0.5
					const dv = v - Math.floor(v) - 0.5
					if (profile === "pillow")
						return Math.cos(du * Math.PI) * Math.cos(dv * Math.PI) * size * 0.3
					if (profile === "pyramid")
						return (0.5 - Math.max(Math.abs(du), Math.abs(dv))) * size * 0.3
					return (0.25 - du * du - dv * dv) * size * 0.6
				},
			}
		}
		if (kind === "reeded") {
			const size = p.random(18, 60)
			const angle = p.random(p.TWO_PI)
			const ca = Math.cos(angle)
			const sa = Math.sin(angle)
			const warp = p.random(20, 220)
			const wf = p.random(0.0015, 0.005)
			const round = p.random(1) < 0.6
			return {
				name: kind,
				length: size,
				focus: round ? [0.6, 2.4] : [0.3, 0.8],
				fn: (x, y) => {
					const t =
						x * ca + y * sa + warp * simplexNoise(ox + x * wf, oy + y * wf)
					const u = t / size
					const d = u - Math.floor(u) - 0.5
					return round ? (0.25 - d * d) * size : Math.abs(d) * size * 0.5
				},
			}
		}
		// Rings of rounded ribs around a few centers, each point taking the rings of its nearest
		// center; the rings widen away from it
		const count = p.random([1, 1, 2, 3, 5])
		const centers: number[][] = []
		for (let i = 0; i < count; i++)
			centers.push([p.random(0.1, 0.9) * w, p.random(0.1, 0.9) * h])
		const size = p.random(16, 45)
		const grow = p.random([0, 0.5, 1.2])
		const wobble = p.random([0, 0, 0.4])
		const facets = p.random(1) < 0.3
		return {
			name: kind,
			length: size,
			focus: facets ? [0.3, 0.8] : [0.6, 2.2],
			fn: (x, y) => {
				let best = Number.POSITIVE_INFINITY
				for (const [cx, cy] of centers)
					best = Math.min(best, (x - cx) ** 2 + (y - cy) ** 2)
				const r = Math.sqrt(best)
				const a = wobble * simplexNoise(ox + x * 0.006, oy + y * 0.006)
				const u =
					(grow > 0
						? (Math.log1p((grow * r) / size / 4) / grow) * 4
						: r / size) + a
				const d = u - Math.floor(u) - 0.5
				return facets ? Math.abs(d) * size * 0.5 : (0.25 - d * d) * size
			},
		}
	}

	// Calm and rough areas: a factor from `low` to 1 over the surface
	const makeEnvelope = (w: number, h: number): HeightFn => {
		const kind = p.random(["none", "none", "radial", "linear", "patches"])
		const low = p.random(0, 0.35)
		const smooth = (t: number): number => {
			const c = Math.min(1, Math.max(0, t))
			return low + (1 - low) * c * c * (3 - 2 * c)
		}
		if (kind === "radial") {
			const cx = w * p.random(0.2, 0.8)
			const cy = h * p.random(0.2, 0.8)
			const r0 = h * p.random(0.1, 0.4)
			const r1 = r0 + h * p.random(0.2, 0.6)
			const inside = p.random(1) < 0.5
			return (x, y) => {
				const t = (Math.hypot(x - cx, y - cy) - r0) / (r1 - r0)
				return smooth(inside ? t : 1 - t)
			}
		}
		if (kind === "linear") {
			const a = p.random(p.TWO_PI)
			const ca = Math.cos(a)
			const sa = Math.sin(a)
			const span = Math.hypot(w, h) * p.random(0.3, 0.7)
			return (x, y) =>
				smooth(0.5 + ((x - w / 2) * ca + (y - h / 2) * sa) / span)
		}
		if (kind === "patches") {
			const f = p.random(0.001, 0.0025)
			const ox = p.random(1000)
			return (x, y) => smooth(0.5 + 1.6 * simplexNoise(ox + x * f, ox - y * f))
		}
		return () => 1
	}

	const makeAperture = (): ((x: number, y: number) => boolean) => {
		const kind = p.random(["none", "none", "none", "disc", "panes", "band"])
		const w = width
		const h = height
		if (kind === "disc") {
			const cx = w * p.random(0.35, 0.65)
			const cy = h * p.random(0.35, 0.65)
			const r = h * p.random(0.3, 0.44)
			return (x, y) => (x - cx) ** 2 + (y - cy) ** 2 < r * r
		}
		if (kind === "panes") {
			const cols = p.floor(p.random(2, 5))
			const rows = p.floor(p.random(1, 4))
			const mx = w * p.random(0.08, 0.2)
			const my = h * p.random(0.08, 0.2)
			const gap = h * p.random(0.015, 0.05)
			const cw = (w - 2 * mx - gap * (cols - 1)) / cols
			const ch = (h - 2 * my - gap * (rows - 1)) / rows
			return (x, y) => {
				const u = x - mx
				const v = y - my
				if (u < 0 || v < 0 || u > w - 2 * mx || v > h - 2 * my) return false
				return u % (cw + gap) < cw && v % (ch + gap) < ch
			}
		}
		if (kind === "band") {
			const a = p.random(p.TWO_PI)
			const ca = Math.cos(a)
			const sa = Math.sin(a)
			const half = h * p.random(0.15, 0.32)
			return (x, y) => Math.abs((x - w / 2) * ca + (y - h / 2) * sa) < half
		}
		return () => true
	}

	const makeFloor = (unit: number): Float32Array => {
		const out = new Float32Array(width * height)
		const kind = p.random(["none", "grid", "lines", "rings", "noise"])
		const strength = p.random(0.04, 0.1)
		const size = p.random(60, 160) * unit
		const a = p.random(p.TWO_PI)
		const ca = Math.cos(a)
		const sa = Math.sin(a)
		const cx = p.random(width)
		const cy = p.random(height)
		const line = Math.max(1, 2.2 * unit)
		const ox = p.random(1000)
		for (let y = 0, k = 0; y < height; y++) {
			for (let x = 0; x < width; x++, k++) {
				let m = 0
				if (kind === "grid" || kind === "lines") {
					const u = x * ca + y * sa
					const v = -x * sa + y * ca
					const du = Math.abs(u - Math.round(u / size) * size)
					const dv = Math.abs(v - Math.round(v / size) * size)
					m = du < line ? 1 : 0
					if (kind === "grid" && dv < line) m = 1
				} else if (kind === "rings") {
					const r = Math.hypot(x - cx, y - cy)
					m =
						Math.abs(r - Math.round(r / (size * 0.5)) * size * 0.5) < line
							? 1
							: 0
				} else if (kind === "noise" && (x & 3) === 0 && (y & 3) === 0) {
					m =
						0.5 +
						0.5 * simplexNoise(ox + x / (size * 1.5), ox + y / (size * 1.5))
				} else if (kind === "noise") {
					m = out[k - (x & 3) - (y & 3) * width] ?? 0
				}
				out[k] = m
			}
		}
		for (let k = 0; k < out.length; k++) {
			const grain = (rand() - 0.5) * 0.06
			out[k] =
				(kind === "noise"
					? 1 - strength * 0.8 * out[k]
					: 1 - strength * out[k]) + grain
		}
		return out
	}

	const generate = (): void => {
		p.randomSeed(seed)
		state = p.floor(p.random(1, 2 ** 31))
		width = context.canvas.width
		height = context.canvas.height
		const unit = height / 960
		image = new ImageData(width, height)

		const surface = makeSurface(width / unit, height / unit)
		const envelope = makeEnvelope(width / unit, height / unit)
		const fn: HeightFn = (x, y) => surface.fn(x, y) * envelope(x, y)

		// Refractive indices: one per ink, spread by the dispersion
		const sorted = paletteToRgb(p, colors).sort(
			(c1, c2) => luminance(c1) - luminance(c2),
		)
		lightest = sorted[sorted.length - 1]
		mode = p.random(["ramp", "ramp", "light", "light", "print"]) as Mode
		const n0 = p.random(1.25, 1.6)
		const dispersion =
			mode === "ramp"
				? 0
				: mode === "light"
					? p.random(0.015, 0.055)
					: p.random([0, 0, 0.012, 0.03])
		let count = dispersion === 0 ? 1 : p.random([2, 3, 3])
		const candidates = mode === "print" ? sorted.slice(0, -1) : sorted.slice(1)
		const picked: Rgb[] = []
		for (const c of p.shuffle(candidates)) {
			if (picked.every((o) => colorDistance(o, c) > 90)) picked.push(c)
			if (picked.length >= count) break
		}
		if (picked.length === 0)
			picked.push(mode === "print" ? sorted[0] : lightest)
		count = picked.length
		inks = picked.sort((c1, c2) => luminance(c1) - luminance(c2))
		indices = []
		for (let i = 0; i < count; i++) {
			indices.push(
				n0 + dispersion * (count > 1 ? i / (count - 1) - 0.5 : 0) * 2,
			)
		}

		// Slope statistics before the envelope, to scale the field to a chosen mean slope
		let slope2 = 0
		const samples = 3000
		const e = 0.5
		for (let i = 0; i < samples; i++) {
			const x = p.random(width / unit)
			const y = p.random(height / unit)
			const gx = (surface.fn(x + e, y) - surface.fn(x - e, y)) / (2 * e)
			const gy = (surface.fn(x, y + e) - surface.fn(x, y - e)) / (2 * e)
			if (
				Number.isFinite(gx) &&
				Number.isFinite(gy) &&
				Math.abs(gx) < 20 &&
				Math.abs(gy) < 20
			) {
				slope2 += (gx * gx + gy * gy) / samples
			}
		}
		const targetSlope = p.random(0.08, 0.22)
		const amp = targetSlope / Math.max(1e-6, Math.sqrt(slope2))
		const focus = p.random(surface.focus[0], surface.focus[1])
		const depth =
			(focus * surface.length) / (p.TWO_PI * (1 - 1 / n0) * targetSlope)
		depthPx = depth * unit

		// Light direction, slanted up to about 30 degrees
		const theta = p.random([0, p.random(0.1, 0.5)])
		const phi = p.random(p.TWO_PI)
		lightX = Math.sin(theta) * Math.cos(phi)
		lightY = Math.sin(theta) * Math.sin(phi)
		lightZ = -Math.cos(theta)
		// Where a ray through flat glass lands, relative to where it entered
		const flat = refract(0, 0, n0)
		shiftX = (flat[0] / -flat[2]) * depthPx
		shiftY = (flat[1] / -flat[2]) * depthPx

		// Source rectangle: the canvas moved back by the shift, with room for bent rays
		const reach = Math.min(
			depthPx * (1 - 1 / n0) * targetSlope * 3,
			height * 0.35,
		)
		srcX0 = -shiftX - reach
		srcY0 = -shiftY - reach
		srcX1 = width - shiftX + reach
		srcY1 = height - shiftY + reach

		gridStep = Math.max(1, 1.5 * unit)
		gridX0 = srcX0 - gridStep * 2
		gridY0 = srcY0 - gridStep * 2
		gridW = Math.ceil((srcX1 - srcX0) / gridStep) + 5
		gridH = Math.ceil((srcY1 - srcY0) / gridStep) + 5
		const heights = new Float32Array(gridW * gridH)
		for (let j = 0, k = 0; j < gridH; j++) {
			const y = (gridY0 + j * gridStep) / unit
			for (let i = 0; i < gridW; i++, k++) {
				heights[k] = fn((gridX0 + i * gridStep) / unit, y) * amp
			}
		}
		gradX = new Float32Array(gridW * gridH)
		gradY = new Float32Array(gridW * gridH)
		const d = (2 * gridStep) / unit
		for (let j = 1; j < gridH - 1; j++) {
			for (let i = 1; i < gridW - 1; i++) {
				const k = j * gridW + i
				gradX[k] = (heights[k + 1] - heights[k - 1]) / d
				gradY[k] = (heights[k + gridW] - heights[k - gridW]) / d
			}
		}

		aperture = makeAperture()
		albedo = makeFloor(unit)

		raysPerPixel = count > 2 ? 5 : count > 1 ? 6 : 8
		rayStep = 1 / Math.sqrt(raysPerPixel)
		rowY = srcY0
		buffers = []
		for (let i = 0; i < count; i++)
			buffers.push(new Float32Array(width * height))

		exposure = p.random(0.25, 0.6)
		ambient = p.random(0.02, 0.08)
		ramp = sorted
		if (mode === "ramp" && p.random(1) < 0.4 && sorted.length > 3) {
			// A ramp through fewer colors, still from dark to light
			const mid = p.shuffle(sorted.slice(1, -1)).slice(0, 2)
			ramp = [
				sorted[0],
				...mid.sort((c1, c2) => luminance(c1) - luminance(c2)),
				lightest,
			]
		}
		floorColor =
			mode === "print"
				? mix(lightest, WHITE, 0.25)
				: mix(sorted[0], BLACK, 0.35)

		context.canvas.dataset.done = "false"
		p.loop()
	}

	// Refracted direction of the light through a surface of gradient (gx, gy) into index n
	const refract = (
		gx: number,
		gy: number,
		n: number,
	): [number, number, number] => {
		const len = Math.sqrt(gx * gx + gy * gy + 1)
		const nx = -gx / len
		const ny = -gy / len
		const nz = 1 / len
		const eta = 1 / n
		const cosi = -(nx * lightX + ny * lightY + nz * lightZ)
		const k = 1 - eta * eta * (1 - cosi * cosi)
		const f = eta * cosi - Math.sqrt(Math.max(0, k))
		return [eta * lightX + f * nx, eta * lightY + f * ny, eta * lightZ + f * nz]
	}

	const traceRows = (budget: number): void => {
		const raysPerRow = Math.ceil((srcX1 - srcX0) / rayStep)
		let done = 0
		const w = width
		const h = height
		while (rowY < srcY1 && done < budget) {
			for (let r = 0; r < raysPerRow; r++) {
				const u = srcX0 + (r + rand()) * rayStep
				const v = rowY + rand() * rayStep
				if (!aperture(u + shiftX, v + shiftY)) continue
				const fx = (u - gridX0) / gridStep
				const fy = (v - gridY0) / gridStep
				const ix = Math.floor(fx)
				const iy = Math.floor(fy)
				const tx = fx - ix
				const ty = fy - iy
				const k = iy * gridW + ix
				const gx =
					(gradX[k] * (1 - tx) + gradX[k + 1] * tx) * (1 - ty) +
					(gradX[k + gridW] * (1 - tx) + gradX[k + gridW + 1] * tx) * ty
				const gy =
					(gradY[k] * (1 - tx) + gradY[k + 1] * tx) * (1 - ty) +
					(gradY[k + gridW] * (1 - tx) + gradY[k + gridW + 1] * tx) * ty
				for (let c = 0; c < buffers.length; c++) {
					const t = refract(gx, gy, indices[c])
					const s = depthPx / -t[2]
					const x = u + t[0] * s - 0.5
					const y = v + t[1] * s - 0.5
					if (x < 0 || y < 0 || x >= w - 1 || y >= h - 1) continue
					const px = Math.floor(x)
					const py = Math.floor(y)
					const ax = x - px
					const ay = y - py
					const buf = buffers[c]
					const o = py * w + px
					buf[o] += (1 - ax) * (1 - ay)
					buf[o + 1] += ax * (1 - ay)
					buf[o + w] += (1 - ax) * ay
					buf[o + w + 1] += ax * ay
				}
			}
			done += raysPerRow
			rowY += rayStep
		}
	}

	const tone = (light: number): number => 1 - Math.exp(-light * exposure)

	const rampColor = (t: number): Rgb => {
		const v = Math.min(0.9999, Math.max(0, t)) * (ramp.length - 1)
		const i = Math.floor(v)
		return mix(ramp[i], ramp[i + 1] ?? ramp[i], v - i)
	}

	const render = (): void => {
		if (!image) return
		const out = image.data
		const count = buffers.length
		const scale = 1 / raysPerPixel
		const cx = width / 2
		const cy = height / 2
		const maxR = Math.hypot(cx, cy)
		for (let y = 0, k = 0; y < height; y++) {
			for (let x = 0; x < width; x++, k++) {
				const vignette = 1 - 0.35 * (Math.hypot(x - cx, y - cy) / maxR) ** 2.5
				const alb = albedo[k]
				let r: number
				let g: number
				let b: number
				if (mode === "ramp") {
					const c = rampColor(
						tone(buffers[0][k] * scale * alb + ambient) * vignette,
					)
					r = c[0]
					g = c[1]
					b = c[2]
				} else if (mode === "light") {
					r = floorColor[0] * alb
					g = floorColor[1] * alb
					b = floorColor[2] * alb
					let low = 1
					for (let c = 0; c < count; c++) {
						const t =
							tone(buffers[c][k] * scale * alb * vignette) *
							(1.6 / count + 0.25)
						low = Math.min(low, t)
						r += inks[c][0] * t
						g += inks[c][1] * t
						b += inks[c][2] * t
					}
					// Where every ink is bright the light turns to the lightest color
					const hot = Math.max(0, low - 0.35) * 1.5
					r += (lightest[0] - r) * hot
					g += (lightest[1] - g) * hot
					b += (lightest[2] - b) * hot
				} else {
					r = floorColor[0] * alb
					g = floorColor[1] * alb
					b = floorColor[2] * alb
					for (let c = 0; c < count; c++) {
						// Ink only where the light gathers above its mean
						const light = buffers[c][k] * scale * (2 - vignette)
						const t = tone(Math.max(0, light - 0.8) * 1.4) * 0.92
						r *= 1 - t * (1 - inks[c][0] / 255)
						g *= 1 - t * (1 - inks[c][1] / 255)
						b *= 1 - t * (1 - inks[c][2] / 255)
					}
				}
				const o = k * 4
				out[o] = r
				out[o + 1] = g
				out[o + 2] = b
				out[o + 3] = 255
			}
		}
		context.save()
		context.setTransform(1, 0, 0, 1, 0, 0)
		context.putImageData(image, 0, 0)
		context.restore()
	}

	p.draw = (): void => {
		if (!image) return
		traceRows(RAYS_PER_FRAME)
		if (rowY >= srcY1) {
			render()
			p.noLoop()
			context.canvas.dataset.done = "true"
		} else if (p.frameCount % 8 === 0) {
			render()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_caustics",
	})
}

new p5(sketch)
