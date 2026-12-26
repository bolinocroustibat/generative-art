import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import { type Disc, packDiscs } from "../../helpers/packedTree.ts"
import { paletteToRgb, type Rgb } from "../../helpers/paletteGradient.ts"

// A flat graphic print seen through glass lenses lying on it. The print is one of stripes,
// concentric rings (circles, squares, confocal ellipses or hyperbolas), a checkerboard,
// truchet arcs or two fine line screens that beat against each other; sometimes two of
// them meet along a line or a circle. The lenses are packed discs whose size follows a
// noise field (many small ones, a few big ones, one giant among small ones, a cluster or a
// regular array). Every pixel is computed by hand: inside a lens, the point read from the
// print is bent by the lens profile (a dome that magnifies and flips near the rim, a
// hollow that shrinks the world, a cylinder, a cone, faceted glass or a twist), then turned,
// mirrored or zoomed, and red, green and blue are read at slightly different strengths, so
// edges split into colored fringes. Each lens has a dark rim, a bright inner edge, a
// specular highlight and a soft cast shadow, with light gathered at its focus when the
// lens is convex. The picture is rendered row by row over several frames.

type Pattern = (x: number, y: number, aa: number) => void

const PROFILES = [
	"dome",
	"hollow",
	"cylinder",
	"cone",
	"facets",
	"twist",
] as const
type Profile = (typeof PROFILES)[number]

type Lens = {
	x: number
	y: number
	r: number
	profile: Profile
	power: number
	cos: number
	sin: number
	flip: number
	zoom: number
	axisX: number
	axisY: number
	sides: number
	shiftX: number
	shiftY: number
	tint: number
}

const ROWS_BUDGET_MS = 40

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D
	let image: ImageData | null = null
	let row = 0
	let renderRow: ((py: number) => void) | null = null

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
	const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
		a[0] + (b[0] - a[0]) * t,
		a[1] + (b[1] - a[1]) * t,
		a[2] + (b[2] - a[2]) * t,
	]
	const WHITE: Rgb = [255, 255, 255]
	const BLACK: Rgb = [0, 0, 0]
	const smooth = (a: number, b: number, x: number): number => {
		const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
		return t * t * (3 - 2 * t)
	}
	const hash = (ix: number, iy: number, k: number): number => {
		let h = (ix * 374761393 + iy * 668265263 + k * 2147483647) | 0
		h = Math.imul(h ^ (h >>> 13), 1274126177)
		h ^= h >>> 16
		return (h >>> 0) / 4294967296
	}

	// The color a pattern writes
	const out = new Float64Array(3)
	const setOut = (c: Rgb): void => {
		out[0] = c[0]
		out[1] = c[1]
		out[2] = c[2]
	}
	const mixOut = (c: Rgb, t: number): void => {
		out[0] += (c[0] - out[0]) * t
		out[1] += (c[1] - out[1]) * t
		out[2] += (c[2] - out[2]) * t
	}

	// Bands of given widths repeated along a coordinate s, antialiased at their borders
	const makeBands = (
		list: Array<{ c: Rgb; w: number }>,
	): ((s: number, aa: number) => void) => {
		const n = list.length
		const cum = new Float64Array(n + 1)
		for (let k = 0; k < n; k++) cum[k + 1] = cum[k] + list[k].w
		const total = cum[n]
		const mean: Rgb = [0, 0, 0]
		for (const b of list) {
			for (let c = 0; c < 3; c++) mean[c] += (b.c[c] * b.w) / total
		}
		return (s: number, aa: number): void => {
			let cycle = s % total
			if (cycle < 0) cycle += total
			let k = 0
			while (k < n - 1 && cycle >= cum[k + 1]) k++
			const d0 = cycle - cum[k]
			const d1 = cum[k + 1] - cycle
			const nb = d0 < d1 ? (k + n - 1) % n : (k + 1) % n
			const dist = Math.min(d0, d1)
			setOut(list[k].c)
			if (dist < aa) mixOut(list[nb].c, 0.5 * (1 - dist / aa))
			// Bands finer than the pixel footprint fade to their average color
			if (aa > total * 0.3) mixOut(mean, smooth(total * 0.3, total, aa))
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		context.canvas.dataset.done = "false"
		const w = p.width
		const h = p.height
		const unit = Math.min(w, h) / 960
		const sorted = paletteToRgb(p, colors).sort(
			(a, b) => luminance(a) - luminance(b),
		)
		const darkest = mix(sorted[0], BLACK, 0.25)
		const lightest = mix(sorted[sorted.length - 1], WHITE, 0.15)
		const shuffled = [...sorted].sort(() => p.random(-1, 1))
		const middle =
			sorted.length > 2 ? sorted.slice(1, sorted.length - 1) : sorted
		const pick = (list: Rgb[]): Rgb => list[p.floor(p.random(list.length))]

		// Band sets: the whole palette, two contrasting colors, or thin lines on a ground
		const bandSet = (period: number): ((s: number, aa: number) => void) => {
			const kind = p.random(1)
			if (kind < 0.4) {
				const count = p.floor(p.random(3, Math.min(7, shuffled.length + 1)))
				const list: Array<{ c: Rgb; w: number }> = []
				const start = p.floor(p.random(shuffled.length))
				for (let k = 0; k < count; k++) {
					list.push({
						c: shuffled[(start + k) % shuffled.length],
						w: period * p.random(0.4, 1.6),
					})
				}
				return makeBands(list)
			}
			if (kind < 0.7) {
				const duty = p.random(0.3, 0.7)
				const a = p.random(1) < 0.5 ? darkest : pick(middle)
				return makeBands([
					{ c: a, w: period * duty },
					{ c: lightest, w: period * (1 - duty) },
				])
			}
			const ground = p.random(1) < 0.7 ? lightest : pick(middle)
			const line = luminance(ground) > 128 ? darkest : lightest
			const list: Array<{ c: Rgb; w: number }> = [
				{ c: ground, w: period * p.random(0.55, 0.8) },
				{ c: line, w: period * p.random(0.08, 0.2) },
			]
			if (p.random(1) < 0.5) {
				list.push({ c: ground, w: period * p.random(0.1, 0.3) })
				list.push({ c: pick(middle), w: period * p.random(0.1, 0.3) })
			}
			return makeBands(list)
		}

		const makePattern = (): Pattern => {
			const kind = p.random([
				"stripes",
				"stripes",
				"rings",
				"rings",
				"checker",
				"truchet",
				"truchet",
				"moire",
			])
			const angle = p.random(Math.PI * 2)
			const ca = Math.cos(angle)
			const sa = Math.sin(angle)
			if (kind === "stripes") {
				const period = p.random(10, 70) * unit
				const bands = bandSet(period)
				const amp = p.random(1) < 0.45 ? p.random(5, 60) * unit : 0
				const freq = p.random(0.002, 0.012) / unit
				const phase = p.random(Math.PI * 2)
				return (x, y, aa) => {
					const along = -x * sa + y * ca
					bands(x * ca + y * sa + amp * Math.sin(along * freq + phase), aa)
				}
			}
			if (kind === "rings") {
				const period = p.random(10, 55) * unit
				const bands = bandSet(period)
				const cx = p.random(-0.2, 1.2) * w
				const cy = p.random(-0.2, 1.2) * h
				const shape = p.random([
					"circle",
					"circle",
					"square",
					"ellipse",
					"hyper",
				])
				const fx = cx + p.random(-0.5, 0.5) * w
				const fy = cy + p.random(-0.5, 0.5) * h
				return (x, y, aa) => {
					const dx = x - cx
					const dy = y - cy
					let s: number
					if (shape === "circle") s = Math.sqrt(dx * dx + dy * dy)
					else if (shape === "square") {
						s = Math.max(
							Math.abs(dx * ca + dy * sa),
							Math.abs(-dx * sa + dy * ca),
						)
					} else {
						const d1 = Math.sqrt(dx * dx + dy * dy)
						const d2 = Math.hypot(x - fx, y - fy)
						s = shape === "ellipse" ? (d1 + d2) * 0.5 : (d1 - d2) * 0.5 + w
					}
					bands(s, aa)
				}
			}
			if (kind === "checker") {
				const size = p.random(18, 90) * unit
				const two = p.random(1) < 0.6
				const pair: Rgb[] = two
					? [p.random(1) < 0.5 ? darkest : pick(middle), lightest]
					: [...shuffled].slice(0, Math.min(4, shuffled.length))
				const n = pair.length
				const step = p.floor(p.random(1, 3))
				const bulge = p.random(1) < 0.4 ? p.random(0.2, 0.9) : 0
				const bx = p.random(w)
				const by = p.random(h)
				const bulgeR = p.random(200, 600) * unit
				const cell = (iu: number, iv: number): Rgb => {
					const k = two ? (iu + iv) & 1 : (iu + iv * step) % n
					return pair[(k + n) % n]
				}
				const mean: Rgb = [0, 0, 0]
				for (const c of pair) {
					for (let k = 0; k < 3; k++) mean[k] += c[k] / n
				}
				return (x, y, aa) => {
					let px = x
					let py = y
					if (bulge > 0) {
						// Op-art swelling: the grid is pushed away from one point
						const dx = x - bx
						const dy = y - by
						const d = Math.sqrt(dx * dx + dy * dy)
						const f = 1 - bulge * Math.exp(-((d / bulgeR) ** 2))
						px = bx + dx * f
						py = by + dy * f
					}
					const u = (px * ca + py * sa) / size
					const v = (-px * sa + py * ca) / size
					const iu = Math.floor(u)
					const iv = Math.floor(v)
					const fu = u - iu
					const fv = v - iv
					const du = Math.min(fu, 1 - fu) * size
					const dv = Math.min(fv, 1 - fv) * size
					setOut(cell(iu, iv))
					if (du < dv) {
						if (du < aa)
							mixOut(cell(iu + (fu < 0.5 ? -1 : 1), iv), 0.5 * (1 - du / aa))
					} else if (dv < aa) {
						mixOut(cell(iu, iv + (fv < 0.5 ? -1 : 1)), 0.5 * (1 - dv / aa))
					}
					if (aa > size * 0.3) mixOut(mean, smooth(size * 0.3, size, aa))
				}
			}
			if (kind === "truchet") {
				const size = p.random(40, 140) * unit
				const lines = p.floor(p.random(2, 6))
				const bands = bandSet((size * 0.5) / lines)
				const salt = p.floor(p.random(100000))
				return (x, y, aa) => {
					const u = (x * ca + y * sa) / size
					const v = (-x * sa + y * ca) / size
					const iu = Math.floor(u)
					const iv = Math.floor(v)
					let fu = u - iu
					const fv = v - iv
					if (hash(iu, iv, salt) < 0.5) fu = 1 - fu
					const r0 = Math.hypot(fu, fv)
					const r1 = Math.hypot(1 - fu, 1 - fv)
					bands(Math.abs(Math.min(r0, r1) - 0.5) * size, aa)
				}
			}
			// Two fine line screens, nearly parallel or ring-shaped, beating against each other
			const ground = p.random(1) < 0.75 ? lightest : pick(middle)
			const inkA = luminance(ground) > 128 ? darkest : lightest
			const inkB = p.random(1) < 0.5 ? inkA : pick(middle)
			const period = p.random(5, 11) * unit
			const lineW = period * p.random(0.3, 0.5)
			const screens: Array<(x: number, y: number) => number> = []
			for (let k = 0; k < 2; k++) {
				if (p.random(1) < 0.55) {
					const a =
						angle + (k === 0 ? 0 : p.random(0.03, 0.2) * p.random([-1, 1]))
					const c = Math.cos(a)
					const s = Math.sin(a)
					const scale = k === 0 ? 1 : p.random(0.97, 1.03)
					screens.push((x, y) => (x * c + y * s) * scale)
				} else {
					const cx = p.random(-0.3, 1.3) * w
					const cy = p.random(-0.3, 1.3) * h
					screens.push((x, y) => Math.hypot(x - cx, y - cy))
				}
			}
			const coverage = (s: number, aa: number): number => {
				let f = (s / period) % 1
				if (f < 0) f += 1
				const d = Math.min(f, 1 - f) * period
				const sharp = Math.min(1, Math.max(0, (lineW * 0.5 - d) / aa + 0.5))
				// Lines finer than the pixel footprint fade to their average cover
				const t = smooth(period * 0.3, period, aa)
				return sharp + (lineW / period - sharp) * t
			}
			return (x, y, aa) => {
				setOut(ground)
				mixOut(inkA, coverage(screens[0](x, y), aa) * 0.92)
				mixOut(inkB, coverage(screens[1](x, y), aa) * 0.8)
			}
		}

		let pattern = makePattern()
		if (p.random(1) < 0.35) {
			// Two prints meeting along a line or a circle
			const a = makePattern()
			const b = makePattern()
			const round = p.random(1) < 0.5
			const mx = p.random(0.25, 0.75) * w
			const my = p.random(0.25, 0.75) * h
			const mr = p.random(0.2, 0.45) * Math.min(w, h)
			const ma = p.random(Math.PI * 2)
			const mc = Math.cos(ma)
			const ms = Math.sin(ma)
			const tmp = new Float64Array(3)
			pattern = (x, y, aa) => {
				const m = round
					? Math.hypot(x - mx, y - my) - mr
					: (x - mx) * mc + (y - my) * ms
				if (m > aa) b(x, y, aa)
				else if (m < -aa) a(x, y, aa)
				else {
					a(x, y, aa)
					tmp.set(out)
					b(x, y, aa)
					const t = (m / aa + 1) * 0.5
					out[0] = tmp[0] + (out[0] - tmp[0]) * t
					out[1] = tmp[1] + (out[1] - tmp[1]) * t
					out[2] = tmp[2] + (out[2] - tmp[2]) * t
				}
			}
		}

		// Lens layout
		const layout = p.random([
			"many",
			"many",
			"few",
			"giant",
			"cluster",
			"array",
		])
		const sx = p.random(1000)
		const sy = p.random(1000)
		const sizeDet = p.random(0.001, 0.003) / unit
		let discs: Disc[] = []
		if (layout === "array") {
			const size = p.random(70, 190) * unit
			const hex = p.random(1) < 0.6
			const stepY = hex ? size * 0.866 : size
			for (let j = -1; j * stepY < h + size; j++) {
				for (let i = -1; i * size < w + size; i++) {
					const x = i * size + (hex && j % 2 !== 0 ? size * 0.5 : 0)
					discs.push({ x, y: j * stepY, s: size })
				}
			}
		} else {
			let minS = p.random(18, 40) * unit
			let maxS = p.random(80, 170) * unit
			let tries = 40000
			let giant: Disc | null = null
			if (layout === "few") {
				minS = p.random(140, 260) * unit
				maxS = p.random(320, 620) * unit
				tries = 4000
			} else if (layout === "giant") {
				const s = p.random(0.55, 0.85) * Math.min(w, h)
				giant = {
					x: p.random(0.3, 0.7) * w,
					y: p.random(0.35, 0.65) * h,
					s,
				}
				maxS = p.random(60, 140) * unit
			}
			const cx = p.random(0.25, 0.75) * w
			const cy = p.random(0.25, 0.75) * h
			const reach = p.random(0.3, 0.55) * Math.min(w, h)
			const bound = giant ? giant.s : maxS
			let first = true
			discs = packDiscs(tries, bound, () => {
				if (first && giant) {
					first = false
					return giant
				}
				const x = p.random(-maxS * 0.3, w + maxS * 0.3)
				const y = p.random(-maxS * 0.3, h + maxS * 0.3)
				let n = simplexNoise(sx + x * sizeDet, sy + y * sizeDet) * 0.5 + 0.5
				if (layout === "cluster") {
					// Lenses grow toward one point and vanish far from it
					const d = Math.hypot(x - cx, y - cy) / reach
					if (d > 1 + p.random(0.3)) return { x: -1e6, y: -1e6, s: 0 }
					n = n * 0.3 + (1 - Math.min(1, d)) * 0.7
				}
				return { x, y, s: minS + (maxS - minS) * n ** 1.5 }
			}).filter((d) => d.s > 0)
		}

		// Lens families: one profile or a mix, convex or concave or both, transforms
		const familySize = p.random([1, 1, 2, 3, 6])
		const family: Profile[] = []
		for (let k = 0; k < familySize; k++) family.push(p.random([...PROFILES]))
		const fill = p.random(0.86, 0.99)
		const strength = p.random(0.5, 1.2)
		const turnMode = p.random(["none", "none", "flip", "same", "random"])
		const sameTurn = p.random(Math.PI * 2)
		const powerField = p.random(1) < 0.4
		const zoomMode = p.random(1) < 0.3
		const lenses: Lens[] = discs.map((d) => {
			let profile: Profile = p.random(family)
			if (p.random(1) < 0.06) profile = p.random([...PROFILES])
			let power = p.random(0.35, 0.75) * strength
			if (powerField) {
				const n = simplexNoise(sx + 50 + d.x * sizeDet, sy + d.y * sizeDet)
				power = (0.25 + 0.6 * (n * 0.5 + 0.5)) * strength
			}
			if (profile === "hollow") power = -power * 1.6
			let turn = 0
			let flip = 1
			if (turnMode === "flip") turn = Math.PI
			else if (turnMode === "same") turn = sameTurn
			else if (turnMode === "random") turn = p.random(Math.PI * 2)
			if (p.random(1) < 0.15) flip = -1
			const axis = p.random(Math.PI)
			const shift = p.random(1) < 0.2 ? p.random(0.2, 0.8) : 0
			const shiftA = p.random(Math.PI * 2)
			return {
				x: d.x,
				y: d.y,
				r: d.s * 0.5 * fill,
				profile,
				power,
				cos: Math.cos(turn),
				sin: Math.sin(turn),
				flip,
				zoom: zoomMode ? p.random(0.4, 1.8) : 1,
				axisX: Math.cos(axis),
				axisY: Math.sin(axis),
				sides: p.floor(p.random(3, 9)),
				shiftX: Math.cos(shiftA) * shift,
				shiftY: Math.sin(shiftA) * shift,
				tint: p.random(0, 0.12),
			}
		})

		// Light from one side: highlights on that side, shadows on the other
		const lightA = p.random(Math.PI * 2)
		const lx = Math.cos(lightA)
		const ly = Math.sin(lightA)
		const lz = p.random(0.9, 1.6)
		const ln = Math.hypot(lx, ly, lz)
		const Lx = lx / ln
		const Ly = ly / ln
		const Lz = lz / ln
		const Hn = Math.hypot(Lx, Ly, Lz + 1)
		const Hx = Lx / Hn
		const Hy = Ly / Hn
		const Hz = (Lz + 1) / Hn
		const shininess = p.random(30, 120)
		const specular = p.random(0.55, 0.95)
		const shadowLift = p.random(4, 14) * unit
		const shadowScale = p.random(0.04, 0.12)
		const shadowDark = p.random(0.2, 0.38)
		const aberration =
			p.random(1) < 0.15 ? p.random(0.12, 0.25) : p.random(0.03, 0.1)
		const glassTint = pick(sorted.length > 2 ? sorted.slice(2) : sorted)
		const rimTone = mix(darkest, BLACK, 0.3)

		// Grid of lenses touching each cell, shadows included
		const cell = 24 * unit
		const cols = Math.ceil(w / cell) + 1
		const rowsN = Math.ceil(h / cell) + 1
		const grid: number[][] = Array.from({ length: cols * rowsN }, () => [])
		lenses.forEach((l, index) => {
			const ext = l.r * (1 + shadowScale) + shadowLift + 4 * unit
			const ox = -lx * (shadowLift + l.r * shadowScale)
			const oy = -ly * (shadowLift + l.r * shadowScale)
			const x0 = Math.max(0, Math.floor((l.x + Math.min(0, ox) - ext) / cell))
			const x1 = Math.min(
				cols - 1,
				Math.floor((l.x + Math.max(0, ox) + ext) / cell),
			)
			const y0 = Math.max(0, Math.floor((l.y + Math.min(0, oy) - ext) / cell))
			const y1 = Math.min(
				rowsN - 1,
				Math.floor((l.y + Math.max(0, oy) + ext) / cell),
			)
			for (let gy = y0; gy <= y1; gy++) {
				for (let gx = x0; gx <= x1; gx++) grid[gy * cols + gx].push(index)
			}
		})

		// Point of the print read through a lens for one channel, at normalized offset (qx, qy)
		const sample = new Float64Array(2)
		const refract = (l: Lens, qx: number, qy: number, k: number): void => {
			const r2 = qx * qx + qy * qy
			const pw = l.power * (1 + aberration * (k - 1))
			let sx2 = qx
			let sy2 = qy
			switch (l.profile) {
				case "dome":
				case "hollow": {
					const f = pw / Math.sqrt(Math.max(0.015, 1 - r2))
					sx2 = qx * (1 - f)
					sy2 = qy * (1 - f)
					break
				}
				case "cylinder": {
					const a = qx * l.axisX + qy * l.axisY
					const f = (pw * 1.3 * a) / Math.sqrt(Math.max(0.015, 1 - a * a))
					sx2 = qx - l.axisX * f
					sy2 = qy - l.axisY * f
					break
				}
				case "cone": {
					const r = Math.sqrt(r2) + 1e-6
					const f = pw * 0.7
					sx2 = qx * (1 - f / r) * 0.9
					sy2 = qy * (1 - f / r) * 0.9
					break
				}
				case "facets": {
					const step = (Math.PI * 2) / l.sides
					const a = Math.round(Math.atan2(qy, qx) / step) * step
					sx2 = qx * 0.75 - Math.cos(a) * pw * 0.8
					sy2 = qy * 0.75 - Math.sin(a) * pw * 0.8
					break
				}
				case "twist": {
					// The angle uses the mean strength: split channels would turn fine prints to noise
					const t = l.power * 4 * (1 - r2) ** 2
					const c = Math.cos(t)
					const s = Math.sin(t)
					sx2 = (qx * c - qy * s) * (1 - pw * 0.4)
					sy2 = (qx * s + qy * c) * (1 - pw * 0.4)
					break
				}
			}
			sx2 = sx2 * l.flip + l.shiftX
			sy2 += l.shiftY
			const rx = (sx2 * l.cos - sy2 * l.sin) * l.zoom * l.r
			const ry = (sx2 * l.sin + sy2 * l.cos) * l.zoom * l.r
			sample[0] = l.x + rx
			sample[1] = l.y + ry
		}

		const density = context.canvas.width / w
		const W = context.canvas.width
		const H = context.canvas.height
		image = context.createImageData(W, H)
		const data = image.data
		const aa = 0.9 / density
		const lensColor = new Float64Array(3)
		let grain = (seed % 2147483646) + 1
		const vignette = p.random(0.15, 0.35)
		const diag = Math.hypot(w, h) * 0.5

		renderRow = (py: number): void => {
			const y = (py + 0.5) / density
			const gy = Math.min(rowsN - 1, Math.floor(y / cell))
			for (let px = 0; px < W; px++) {
				const x = (px + 0.5) / density
				const list = grid[gy * cols + Math.min(cols - 1, Math.floor(x / cell))]
				pattern(x, y, aa)
				let r = out[0]
				let g = out[1]
				let b = out[2]
				// Shadows on the print, with light gathered at the focus of convex lenses
				let shade = 1
				let inside = -1
				let insideD = 0
				for (let k = 0; k < list.length; k++) {
					const l = lenses[list[k]]
					const off = shadowLift + l.r * shadowScale
					const sdx = x - (l.x - lx * off)
					const sdy = y - (l.y - ly * off)
					const sd = Math.sqrt(sdx * sdx + sdy * sdy) / (l.r * 1.03)
					if (sd < 1.25) {
						const edge = 1 - smooth(0.8, 1.22, sd)
						if (l.power > 0 && l.profile !== "facets") {
							shade *= 1 - shadowDark * edge * smooth(0.15, 0.85, sd)
							shade += 0.35 * Math.exp(-((sd / 0.22) ** 2)) * l.power
						} else {
							shade *= 1 - shadowDark * edge * (0.6 + 0.4 * sd * sd)
						}
					}
					const dx = x - l.x
					const dy = y - l.y
					const d = Math.sqrt(dx * dx + dy * dy)
					if (d < l.r + aa) {
						inside = list[k]
						insideD = d
					}
				}
				r *= shade
				g *= shade
				b *= shade
				if (inside >= 0) {
					const l = lenses[inside]
					const qx = (x - l.x) / l.r
					const qy = (y - l.y) / l.r
					const q = Math.min(1, insideD / l.r)
					// Footprint of one device pixel on the print, from two neighbouring rays
					const e = 1 / (density * l.r)
					refract(l, qx, qy, 1)
					const s0x = sample[0]
					const s0y = sample[1]
					refract(l, qx + e, qy, 1)
					const fx = Math.hypot(sample[0] - s0x, sample[1] - s0y)
					refract(l, qx, qy + e, 1)
					const fy = Math.hypot(sample[0] - s0x, sample[1] - s0y)
					const localAA = Math.min(
						60 * unit,
						Math.max(aa * 0.6, Math.max(fx, fy) * density * aa),
					)
					for (let k = 0; k < 3; k++) {
						refract(l, qx, qy, k)
						pattern(sample[0], sample[1], localAA)
						lensColor[k] = out[k]
					}
					// Glass tint, thicker toward the rim of a hollow lens
					const tint = l.tint + (l.power < 0 ? 0.15 * q * q : 0)
					let lr = lensColor[0] + (glassTint[0] - lensColor[0]) * tint
					let lg = lensColor[1] + (glassTint[1] - lensColor[1]) * tint
					let lb = lensColor[2] + (glassTint[2] - lensColor[2]) * tint
					// Surface normal of a dome, inverted for a hollow
					const nz = Math.sqrt(Math.max(0, 1 - q * q))
					const sign = l.power < 0 ? -1 : 1
					const nx = qx * sign * 0.8
					const ny = qy * sign * 0.8
					const nn = Math.hypot(nx, ny, nz) || 1
					const facing = (qx * lx + qy * ly) / (q + 1e-6)
					// Dark rim, deeper on the side away from the light
					const rim = smooth(0.78, 1, q) ** 2 * (0.55 - 0.25 * facing)
					lr *= 1 - rim
					lg *= 1 - rim
					lb *= 1 - rim
					// Light caught in the inner edge, opposite the highlight
					const glow =
						smooth(0.84, 0.95, q) *
						(1 - smooth(0.95, 0.99, q)) *
						Math.max(0, -facing) *
						0.55
					const spec =
						Math.max(0, (nx * Hx + ny * Hy + nz * Hz) / nn) ** shininess *
						specular
					const light = glow + spec
					lr += (255 - lr) * Math.min(1, light)
					lg += (255 - lg) * Math.min(1, light)
					lb += (255 - lb) * Math.min(1, light)
					// Thin outline at the very edge
					const outline = smooth(0.965, 1, q) * 0.8
					lr += (rimTone[0] - lr) * outline
					lg += (rimTone[1] - lg) * outline
					lb += (rimTone[2] - lb) * outline
					const cover = Math.min(1, Math.max(0, (l.r - insideD) / aa + 0.5))
					r += (lr - r) * cover
					g += (lg - g) * cover
					b += (lb - b) * cover
				}
				// Vignette and paper grain
				const vd = Math.hypot(x - w / 2, y - h / 2) / diag
				const v = 1 - vignette * vd * vd
				grain = (grain * 16807) % 2147483647
				const n = (grain / 2147483647 - 0.5) * 14
				const i = (py * W + px) * 4
				data[i] = r * v + n
				data[i + 1] = g * v + n
				data[i + 2] = b * v + n
				data[i + 3] = 255
			}
		}
		row = 0
		p.loop()
	}

	p.draw = (): void => {
		if (!renderRow || !image) return
		const start = performance.now()
		const first = row
		while (row < image.height && performance.now() - start < ROWS_BUDGET_MS) {
			renderRow(row)
			row++
		}
		context.putImageData(image, 0, 0, 0, first, image.width, row - first)
		if (row >= image.height) {
			renderRow = null
			p.noLoop()
			context.canvas.dataset.done = "true"
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_lenses",
	})
}

new p5(sketch)
