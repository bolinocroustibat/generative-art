import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import { packDiscs } from "../../helpers/packedTree.ts"
import {
	gradientColor,
	paletteToRgb,
	type Rgb,
} from "../../helpers/paletteGradient.ts"

// Sand on vibrating Chladni plates. Each plate vibrates in a random sum of modes: on a
// rectangle, cos(nπu)cos(mπv) ± cos(mπu)cos(nπv) terms; on a disc, Bessel J_n(kr)cos(nθ)
// terms. The displacement is sampled once on a grid per plate and normalised. Hundreds of
// thousands of grains start anywhere on a plate and bounce: each step moves a grain towards
// the nearest zero of the displacement (a Newton step on the bilinear field) and shakes it by
// a jitter proportional to the local amplitude, so sand leaves the antinodes and piles up on
// the nodal lines. Grains are written straight into the canvas pixels, each over a faint
// shadow. Per seed: the layout (one plate, a grid, a subdivided frame, a cluster of discs, or
// one plate filling the page), the plate shapes, the mode numbers, how settled the sand is,
// a light or dark theme, and the coloring (by plate, by the side a grain started on, by the
// distance it travelled, or by a noise field) all change. Drawn over several frames.

type Plate = {
	disc: boolean
	cx: number
	cy: number
	hw: number
	hh: number
	cos: number
	sin: number
	cell: number
	margin: number
	gw: number
	gh: number
	field: Float32Array
	fill: Rgb
	sand: Rgb[]
	drawn: boolean
	grains: number
}

type ColorMode = "plate" | "side" | "travel" | "field"

const DENSITY = 2

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D
	let plates: Plate[] = []
	let image: ImageData | null = null
	let plateIndex = 0
	let grainIndex = 0
	let colorMode: ColorMode = "plate"
	let steps = 40
	let jitter = 4
	let dust = 0.5
	let restless = 0.05
	let thickness = 0.03
	let grainSize = 1
	let grainAlpha = 0.6
	let shadowAlpha = 0.3
	let shadow: Rgb = [0, 0, 0]
	let pool: Rgb[] = []
	let noiseX = 0
	let noiseY = 0
	let noiseDet = 0.002
	let rand: () => number = Math.random

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(DENSITY)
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

	// Pushes c away from the background until their luminances differ by `gap`
	const contrast = (c: Rgb, back: Rgb, gap: number): Rgb => {
		const target = luminance(back) > 128 ? BLACK : WHITE
		let out = c
		for (let k = 0; k < 10; k++) {
			if (Math.abs(luminance(out) - luminance(back)) >= gap) break
			out = mix(out, target, 0.15)
		}
		return out
	}

	const mulberry = (a: number): (() => number) => {
		let s = a >>> 0
		return (): number => {
			s = (s + 0x6d2b79f5) >>> 0
			let t = s
			t = Math.imul(t ^ (t >>> 15), t | 1)
			t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
			return ((t ^ (t >>> 14)) >>> 0) / 4294967296
		}
	}

	// J_n on [0, xMax], from Bessel's integral
	const besselCache = new Map<string, Float32Array>()
	const BESSEL_SAMPLES = 4096
	const bessel = (n: number, xMax: number): Float32Array => {
		const key = `${n}:${xMax}`
		const cached = besselCache.get(key)
		if (cached) return cached
		const table = new Float32Array(BESSEL_SAMPLES + 1)
		const parts = 200
		for (let i = 0; i <= BESSEL_SAMPLES; i++) {
			const x = (i / BESSEL_SAMPLES) * xMax
			let sum = 0
			for (let k = 0; k < parts; k++) {
				const t = ((k + 0.5) / parts) * Math.PI
				sum += Math.cos(n * t - x * Math.sin(t))
			}
			table[i] = sum / parts
		}
		besselCache.set(key, table)
		return table
	}

	const makePlate = (
		disc: boolean,
		cx: number,
		cy: number,
		hw: number,
		hh: number,
		angle: number,
		richness: number,
		warp: number,
	): Plate => {
		const size = Math.min(hw, hh)
		const cell = Math.min(2.5, Math.max(1, size / 140))
		const margin = cell * 2
		const gw = Math.ceil((hw * 2 + margin * 2) / cell) + 2
		const gh = Math.ceil((hh * 2 + margin * 2) / cell) + 2
		const field = new Float32Array(gw * gh)
		const terms = p.floor(p.random(1, 3.6))
		const wx = p.random(1000)
		const wy = p.random(1000)
		const wDet = p.random(0.8, 2.2) / size
		if (disc) {
			const kMax = Math.max(8, 4 + (size / 14) * richness)
			const modes: Array<{
				table: Float32Array
				n: number
				k: number
				a: number
				phi: number
			}> = []
			for (let t = 0; t < terms; t++) {
				const n = p.floor(p.random(0, Math.min(14, 2 + kMax * 0.45)))
				const k = p.random(Math.min(kMax - 1, n + 2.5), kMax)
				modes.push({
					table: bessel(n, k),
					n,
					k,
					a: (t === 0 ? 1 : p.random(0.3, 0.9)) * (p.random(1) < 0.5 ? -1 : 1),
					phi: p.random(Math.PI * 2),
				})
			}
			for (let j = 0; j < gh; j++) {
				for (let i = 0; i < gw; i++) {
					let x = i * cell - hw - margin
					let y = j * cell - hh - margin
					if (warp > 0) {
						x += simplexNoise(wx + x * wDet, wy + y * wDet) * warp * size
						y += simplexNoise(wy + x * wDet, wx + y * wDet) * warp * size
					}
					const r = Math.min(1, Math.hypot(x, y) / hw)
					const th = Math.atan2(y, x)
					let f = 0
					for (const m of modes) {
						const v = m.table[Math.round(r * BESSEL_SAMPLES)]
						f += m.a * v * Math.cos(m.n * th + m.phi)
					}
					field[j * gw + i] = f
				}
			}
		} else {
			const maxN = Math.max(2, Math.min(22, Math.round((size / 24) * richness)))
			const modes: Array<{
				n: number
				m: number
				s: number
				a: number
				rx: number
				ry: number
			}> = []
			const aspect = hw / hh
			for (let t = 0; t < terms; t++) {
				let n = 1 + p.floor(p.random(maxN))
				let m = 1 + p.floor(p.random(maxN))
				if (n === m) m = n + 1 + p.floor(p.random(3))
				if (p.random(1) < 0.5) [n, m] = [m, n]
				modes.push({
					n,
					m,
					s: p.random(1) < 0.5 ? 1 : -1,
					a: t === 0 ? 1 : p.random(0.3, 1),
					// Wide plates take more waves along their long side
					rx: aspect > 1.2 ? Math.max(1, Math.round(aspect)) : 1,
					ry: aspect < 0.8 ? Math.max(1, Math.round(1 / aspect)) : 1,
				})
			}
			for (let j = 0; j < gh; j++) {
				for (let i = 0; i < gw; i++) {
					let x = i * cell - hw - margin
					let y = j * cell - hh - margin
					if (warp > 0) {
						x += simplexNoise(wx + x * wDet, wy + y * wDet) * warp * size
						y += simplexNoise(wy + x * wDet, wx + y * wDet) * warp * size
					}
					const u = ((x + hw) / (2 * hw)) * Math.PI
					const v = ((y + hh) / (2 * hh)) * Math.PI
					let f = 0
					for (const md of modes) {
						const nu = md.n * md.rx
						const mu = md.m * md.rx
						const nv = md.n * md.ry
						const mv = md.m * md.ry
						f +=
							md.a *
							(Math.cos(nu * u) * Math.cos(mv * v) +
								md.s * Math.cos(mu * u) * Math.cos(nv * v))
					}
					field[j * gw + i] = f
				}
			}
		}
		let max = 1e-6
		for (let k = 0; k < field.length; k++)
			max = Math.max(max, Math.abs(field[k]))
		for (let k = 0; k < field.length; k++) field[k] /= max
		return {
			disc,
			cx,
			cy,
			hw,
			hh,
			cos: Math.cos(angle),
			sin: Math.sin(angle),
			cell,
			margin,
			gw,
			gh,
			field,
			fill: [0, 0, 0],
			sand: [],
			drawn: true,
			grains: 0,
		}
	}

	type Box = { x: number; y: number; w: number; h: number }

	const subdivide = (box: Box, depth: number, out: Box[]): void => {
		const long = Math.max(box.w, box.h)
		if (
			depth <= 0 ||
			long < p.height * 0.18 ||
			(depth < 3 && p.random(1) < 0.25)
		) {
			out.push(box)
			return
		}
		const t = p.random(0.3, 0.7)
		if (box.w > box.h * p.random(0.8, 1.25)) {
			subdivide({ x: box.x, y: box.y, w: box.w * t, h: box.h }, depth - 1, out)
			subdivide(
				{ x: box.x + box.w * t, y: box.y, w: box.w * (1 - t), h: box.h },
				depth - 1,
				out,
			)
		} else {
			subdivide({ x: box.x, y: box.y, w: box.w, h: box.h * t }, depth - 1, out)
			subdivide(
				{ x: box.x, y: box.y + box.h * t, w: box.w, h: box.h * (1 - t) },
				depth - 1,
				out,
			)
		}
	}

	const layout = (): Plate[] => {
		const w = p.width
		const h = p.height
		const u = h / 960
		const richness = p.random(0.6, 1.5)
		const warp = p.random(1) < 0.3 ? p.random(0.02, 0.09) : 0
		const kind = p.random([
			"single",
			"single",
			"grid",
			"grid",
			"split",
			"cluster",
			"bleed",
		])
		const out: Plate[] = []
		if (kind === "single") {
			const shape = p.random(["square", "disc", "disc", "square", "wide"])
			if (shape === "disc") {
				out.push(
					makePlate(true, w / 2, h / 2, h * 0.42, h * 0.42, 0, richness, warp),
				)
			} else if (shape === "wide") {
				const hw = Math.min(w * 0.44, h * 0.8)
				out.push(
					makePlate(false, w / 2, h / 2, hw, h * 0.38, 0, richness, warp),
				)
			} else {
				const r = p.random(1)
				const angle =
					r < 0.55 ? 0 : r < 0.75 ? Math.PI / 4 : p.random(-0.2, 0.2)
				const half = angle === Math.PI / 4 ? h * 0.32 : h * 0.4
				out.push(
					makePlate(false, w / 2, h / 2, half, half, angle, richness, warp),
				)
			}
		} else if (kind === "grid") {
			const [cols, rows] = p.random([
				[2, 1],
				[3, 1],
				[3, 2],
				[4, 2],
				[4, 3],
				[5, 3],
				[6, 4],
				[2, 2],
			]) as [number, number]
			const m = 60 * u
			const size = Math.min((w - 2 * m) / cols, (h - 2 * m) / rows)
			const ox = (w - size * cols) / 2
			const oy = (h - size * rows) / 2
			const shapes = p.random(["square", "disc", "checker", "mixed"])
			const fill = p.random(0.78, 0.88)
			for (let j = 0; j < rows; j++) {
				for (let i = 0; i < cols; i++) {
					const disc =
						shapes === "disc" ||
						(shapes === "checker" && (i + j) % 2 === 1) ||
						(shapes === "mixed" && p.random(1) < 0.5)
					const half = (size * fill) / 2
					out.push(
						makePlate(
							disc,
							ox + (i + 0.5) * size,
							oy + (j + 0.5) * size,
							half,
							half,
							0,
							richness,
							warp,
						),
					)
				}
			}
		} else if (kind === "split") {
			const m = 50 * u
			const boxes: Box[] = []
			subdivide(
				{ x: m, y: m, w: w - 2 * m, h: h - 2 * m },
				p.floor(p.random(2, 5)),
				boxes,
			)
			const gap = p.random(14, 30) * u
			const discs = p.random(1) < 0.5 ? p.random(0.2, 0.6) : 0
			for (const b of boxes) {
				const hw = (b.w - gap) / 2
				const hh = (b.h - gap) / 2
				const ratio = hw / hh
				if (ratio > 0.75 && ratio < 1.33 && p.random(1) < discs) {
					const r = Math.min(hw, hh)
					out.push(
						makePlate(
							true,
							b.x + b.w / 2,
							b.y + b.h / 2,
							r,
							r,
							0,
							richness,
							warp,
						),
					)
				} else {
					out.push(
						makePlate(
							false,
							b.x + b.w / 2,
							b.y + b.h / 2,
							hw,
							hh,
							0,
							richness,
							warp,
						),
					)
				}
			}
		} else if (kind === "cluster") {
			const m = 40 * u
			const maxS = p.random(0.45, 0.75) * h
			const minS = p.random(0.08, 0.16) * h
			const discs = packDiscs(4000, maxS * 1.1, () => {
				const s = minS + (maxS - minS) * p.random(1) ** 3
				return {
					x: p.random(m + s / 2, w - m - s / 2),
					y: p.random(m + s / 2, h - m - s / 2),
					s: s * 1.1,
				}
			})
			discs.sort((a, b) => b.s - a.s)
			const allDiscs = p.random(1) < 0.7
			for (const d of discs.slice(0, 40)) {
				const r = d.s / 2 / 1.1 - 6 * u
				if (allDiscs || p.random(1) < 0.6) {
					out.push(makePlate(true, d.x, d.y, r, r, 0, richness, warp))
				} else {
					const half = r * 0.8
					out.push(
						makePlate(
							false,
							d.x,
							d.y,
							half,
							half,
							p.random(-0.6, 0.6),
							richness,
							warp,
						),
					)
				}
			}
		} else {
			const plate = makePlate(
				false,
				w / 2,
				h / 2,
				w / 2 + 4,
				h / 2 + 4,
				0,
				richness * p.random(0.9, 1.4),
				p.random(1) < 0.6 ? p.random(0.02, 0.07) : 0,
			)
			plate.drawn = false
			out.push(plate)
		}
		return out
	}

	const generate = (): void => {
		p.randomSeed(seed)
		rand = mulberry(p.floor(p.random(4294967296)))
		const w = p.width
		const h = p.height
		const u = h / 960
		besselCache.clear()

		const sorted = paletteToRgb(p, colors).sort(
			(a, b) => luminance(a) - luminance(b),
		)
		const dark = p.random(1) < 0.4
		const lightest = sorted[sorted.length - 1]
		const darkest = sorted[0]
		const paper = dark ? mix(darkest, BLACK, 0.35) : mix(lightest, WHITE, 0.25)
		const rest =
			sorted.length > 2
				? dark
					? sorted.slice(1)
					: sorted.slice(0, -1)
				: sorted
		pool = p.shuffle(
			rest.map((c) => (dark ? mix(c, WHITE, 0.08) : mix(c, BLACK, 0.1))),
		)
		shadow = mix(paper, BLACK, dark ? 0.7 : 0.55)

		plates = layout()
		const tinted = p.random(1) < 0.5
		colorMode = p.random([
			"plate",
			"side",
			"travel",
			"field",
			"side",
			"travel",
		]) as ColorMode
		if (plates.length === 1 && colorMode === "plate") colorMode = "side"
		const metal = mix(paper, dark ? WHITE : darkest, dark ? 0.06 : 0.08)
		plates.forEach((plate, k) => {
			const tint = pool[k % pool.length]
			plate.fill = !plate.drawn
				? paper
				: tinted
					? mix(paper, tint, p.random(0.12, 0.3))
					: mix(metal, tint, 0.04)
			const a = pool[(k * 2) % pool.length]
			const b = pool[(k * 2 + 1) % pool.length]
			plate.sand = [contrast(a, plate.fill, 70), contrast(b, plate.fill, 70)]
		})
		const gradientPool = pool.map((c) => c)

		// Settling: from sharp nodal lines to sand still in motion
		steps = p.floor(p.random(40, 80))
		restless = p.random(1) < 0.3 ? p.random(0.15, 0.4) : p.random(0.01, 0.08)
		thickness = p.random(1) < 0.3 ? p.random(0.06, 0.14) : p.random(0.015, 0.06)
		jitter = p.random(2, 6) * u
		dust = p.random(0.2, 0.9) * u
		grainSize = p.random(1) < 0.6 ? 1 : 2
		grainAlpha = grainSize === 1 ? p.random(0.55, 0.85) : p.random(0.35, 0.6)
		shadowAlpha = p.random(0.18, 0.35)
		noiseX = p.random(1000)
		noiseY = p.random(1000)
		noiseDet = p.random(0.0008, 0.002) / u
		travelPool = gradientPool

		// Grains, shared between the plates by area
		let area = 0
		for (const plate of plates)
			area += plate.disc
				? Math.PI * plate.hw * plate.hw
				: 4 * plate.hw * plate.hh
		const total =
			p.random(380000, 950000) *
			((w * h) / (1500 * 960)) *
			(grainSize === 2 ? 0.6 : 1)
		for (const plate of plates) {
			const a = plate.disc
				? Math.PI * plate.hw * plate.hw
				: 4 * plate.hw * plate.hh
			plate.grains = Math.round((total * a) / area)
		}

		// Paper, plates and their shadows
		context.save()
		context.setTransform(DENSITY, 0, 0, DENSITY, 0, 0)
		context.fillStyle = css(paper)
		context.fillRect(0, 0, w, h)
		const vignette = context.createRadialGradient(
			w / 2,
			h / 2,
			h * 0.2,
			w / 2,
			h / 2,
			Math.hypot(w, h) * 0.6,
		)
		vignette.addColorStop(0, css(BLACK, 0))
		vignette.addColorStop(1, css(BLACK, dark ? 0.35 : 0.12))
		context.fillStyle = vignette
		context.fillRect(0, 0, w, h)
		const bolt = p.random(1) < 0.5
		for (const plate of plates) {
			if (!plate.drawn) continue
			context.save()
			context.translate(plate.cx, plate.cy)
			context.transform(plate.cos, plate.sin, -plate.sin, plate.cos, 0, 0)
			const shape = (): void => {
				context.beginPath()
				if (plate.disc) context.arc(0, 0, plate.hw, 0, Math.PI * 2)
				else context.rect(-plate.hw, -plate.hh, plate.hw * 2, plate.hh * 2)
			}
			const size = Math.min(plate.hw, plate.hh)
			context.shadowColor = css(BLACK, dark ? 0.6 : 0.3)
			context.shadowBlur = Math.min(40, size * 0.15) * DENSITY
			context.shadowOffsetX = Math.min(10, size * 0.04) * DENSITY
			context.shadowOffsetY = Math.min(14, size * 0.06) * DENSITY
			shape()
			context.fillStyle = css(plate.fill)
			context.fill()
			context.shadowColor = "transparent"
			const sheen = context.createLinearGradient(
				-plate.hw,
				-plate.hh,
				plate.hw,
				plate.hh,
			)
			sheen.addColorStop(0, css(WHITE, 0.12))
			sheen.addColorStop(0.5, css(WHITE, 0))
			sheen.addColorStop(1, css(BLACK, 0.1))
			context.fillStyle = sheen
			context.fill()
			context.lineWidth = 1.2 * u
			context.strokeStyle = css(mix(plate.fill, WHITE, 0.35), 0.8)
			context.stroke()
			if (bolt && size > 60 * u) {
				const r = Math.max(3, size * 0.035)
				const g = context.createRadialGradient(-r * 0.3, -r * 0.3, 0, 0, 0, r)
				g.addColorStop(0, css(mix(plate.fill, WHITE, 0.5)))
				g.addColorStop(1, css(mix(plate.fill, BLACK, 0.45)))
				context.beginPath()
				context.arc(0, 0, r, 0, Math.PI * 2)
				context.fillStyle = g
				context.fill()
			}
			context.restore()
		}
		context.restore()

		// Paper grain and a faint shading of the vibration on each plate
		const W = w * DENSITY
		const H = h * DENSITY
		image = context.getImageData(0, 0, W, H)
		const data = image.data
		const grainRand = mulberry(p.floor(p.random(4294967296)))
		for (let k = 0; k < data.length; k += 4) {
			const n = (grainRand() - 0.5) * 10
			data[k] += n
			data[k + 1] += n
			data[k + 2] += n
		}
		for (const plate of plates) {
			const reach = Math.hypot(plate.hw, plate.hh)
			const x0 = Math.max(0, Math.floor((plate.cx - reach) * DENSITY))
			const x1 = Math.min(W, Math.ceil((plate.cx + reach) * DENSITY))
			const y0 = Math.max(0, Math.floor((plate.cy - reach) * DENSITY))
			const y1 = Math.min(H, Math.ceil((plate.cy + reach) * DENSITY))
			for (let Y = y0; Y < y1; Y += 1) {
				for (let X = x0; X < x1; X += 1) {
					const dx = X / DENSITY - plate.cx
					const dy = Y / DENSITY - plate.cy
					const lx = dx * plate.cos + dy * plate.sin
					const ly = -dx * plate.sin + dy * plate.cos
					if (!inside(plate, lx, ly, 0)) continue
					const a = Math.abs(sampleField(plate, lx, ly))
					const k = (Y * W + X) * 4
					const f = 1 - 0.07 * Math.sqrt(a)
					data[k] *= f
					data[k + 1] *= f
					data[k + 2] *= f
				}
			}
		}
		context.putImageData(image, 0, 0)

		plateIndex = 0
		grainIndex = 0
		context.canvas.dataset.done = "false"
		p.loop()
	}

	let travelPool: Rgb[] = []

	const inside = (
		plate: Plate,
		x: number,
		y: number,
		inset: number,
	): boolean => {
		if (plate.disc) {
			const r = plate.hw - inset
			return x * x + y * y < r * r
		}
		return Math.abs(x) < plate.hw - inset && Math.abs(y) < plate.hh - inset
	}

	const sampleField = (plate: Plate, x: number, y: number): number => {
		const gx = (x + plate.hw + plate.margin) / plate.cell
		const gy = (y + plate.hh + plate.margin) / plate.cell
		const i = Math.min(plate.gw - 2, Math.max(0, Math.floor(gx)))
		const j = Math.min(plate.gh - 2, Math.max(0, Math.floor(gy)))
		const fx = gx - i
		const fy = gy - j
		const f = plate.field
		const o = j * plate.gw + i
		const a = f[o] + (f[o + 1] - f[o]) * fx
		const b = f[o + plate.gw] + (f[o + plate.gw + 1] - f[o + plate.gw]) * fx
		return a + (b - a) * fy
	}

	// Simulates one grain and writes it into the image
	const dropGrain = (plate: Plate): void => {
		if (!image) return
		const inset = 2
		let x = 0
		let y = 0
		for (let t = 0; t < 30; t++) {
			x = (rand() * 2 - 1) * plate.hw
			y = (rand() * 2 - 1) * plate.hh
			if (inside(plate, x, y, inset)) break
		}
		const sx = x
		const sy = y
		const f = plate.field
		const gw = plate.gw
		const cell = plate.cell
		const offX = plate.hw + plate.margin
		const offY = plate.hh + plate.margin
		let startSign = 0
		let travel = 0
		// A grain stops once the plate barely moves under it, so lines are wider where the
		// field is flat; a few grains give up early and stay scattered
		const rest = thickness * Math.sqrt(rand())
		const life = rand() < restless ? Math.floor(rand() * steps) : steps
		for (let s = 0; s < life; s++) {
			const gx = (x + offX) / cell
			const gy = (y + offY) / cell
			const i = Math.min(gw - 2, Math.max(0, Math.floor(gx)))
			const j = Math.min(plate.gh - 2, Math.max(0, Math.floor(gy)))
			const fx = gx - i
			const fy = gy - j
			const o = j * gw + i
			const a00 = f[o]
			const a10 = f[o + 1]
			const a01 = f[o + gw]
			const a11 = f[o + gw + 1]
			const top = a00 + (a10 - a00) * fx
			const bottom = a01 + (a11 - a01) * fx
			const a = top + (bottom - top) * fy
			if (s === 0) startSign = a >= 0 ? 1 : 0
			const dx = ((a10 - a00) * (1 - fy) + (a11 - a01) * fy) / cell
			const dy = (bottom - top) / cell
			const g2 = dx * dx + dy * dy + 1e-9
			let mx = (-a * dx) / g2
			let my = (-a * dy) / g2
			const len = Math.hypot(mx, my)
			const cap = 1.5 + jitter
			if (len > cap) {
				mx *= cap / len
				my *= cap / len
			}
			const amp = Math.abs(a)
			mx = mx * 0.45 + (rand() * 2 - 1) * jitter * amp
			my = my * 0.45 + (rand() * 2 - 1) * jitter * amp
			let nx = x + mx
			let ny = y + my
			// Held back by the rim: slide along it
			if (plate.disc) {
				const r = Math.hypot(nx, ny)
				const max = plate.hw - inset
				if (r > max) {
					nx *= max / r
					ny *= max / r
				}
			} else {
				nx = Math.max(inset - plate.hw, Math.min(plate.hw - inset, nx))
				ny = Math.max(inset - plate.hh, Math.min(plate.hh - inset, ny))
			}
			travel += Math.abs(nx - x) + Math.abs(ny - y)
			x = nx
			y = ny
			if (amp < rest) break
		}
		x += (rand() * 2 - 1) * dust
		y += (rand() * 2 - 1) * dust

		let col: Rgb
		if (colorMode === "plate") col = plate.sand[0]
		else if (colorMode === "side") col = plate.sand[startSign]
		else if (colorMode === "travel") {
			const t = Math.min(1, travel / (jitter * steps * 0.5 + 1))
			col = contrast(
				gradientColor(travelPool, t * (travelPool.length - 1) * 0.999, 1),
				plate.fill,
				60,
			)
		} else {
			const n =
				simplexNoise(
					noiseX + (plate.cx + sx) * noiseDet,
					noiseY + (plate.cy + sy) * noiseDet,
				) *
					0.5 +
				0.5
			col = contrast(
				gradientColor(travelPool, n * travelPool.length * 1.3, 1.5),
				plate.fill,
				60,
			)
		}

		const px = (plate.cx + x * plate.cos - y * plate.sin) * DENSITY
		const py = (plate.cy + x * plate.sin + y * plate.cos) * DENSITY
		const W = image.width
		const H = image.height
		const data = image.data
		const X = Math.floor(px)
		const Y = Math.floor(py)
		const put = (cx: number, cy: number, c: Rgb, alpha: number): void => {
			for (let oy = 0; oy < grainSize; oy++) {
				for (let ox = 0; ox < grainSize; ox++) {
					const xx = cx + ox
					const yy = cy + oy
					if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue
					const k = (yy * W + xx) * 4
					data[k] += (c[0] - data[k]) * alpha
					data[k + 1] += (c[1] - data[k + 1]) * alpha
					data[k + 2] += (c[2] - data[k + 2]) * alpha
				}
			}
		}
		put(X + 1, Y + 1, shadow, shadowAlpha)
		put(X, Y, col, grainAlpha)
	}

	p.draw = (): void => {
		if (!image || plateIndex >= plates.length) return
		const start = performance.now()
		while (performance.now() - start < 45 && plateIndex < plates.length) {
			const plate = plates[plateIndex]
			for (let k = 0; k < 2000 && grainIndex < plate.grains; k++) {
				dropGrain(plate)
				grainIndex++
			}
			if (grainIndex >= plate.grains) {
				plateIndex++
				grainIndex = 0
			}
		}
		context.putImageData(image, 0, 0)
		if (plateIndex >= plates.length) {
			p.noLoop()
			context.canvas.dataset.done = "true"
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_chladni",
	})
}

new p5(sketch)
