import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import { paletteToRgb, type Rgb } from "../../helpers/paletteGradient.ts"

// Mathematical paper marbling. Ink drops fall one after another on a bath; a drop of radius r
// at c pushes every earlier ink boundary point p to c + (p - c) * sqrt(1 + r^2 / |p - c|^2),
// which keeps areas and nests the older inks around the newer ones. The boundaries are
// polygons, refined wherever a map stretches them: a segment whose image is too long gets its
// midpoint mapped too, recursively. Once the drops are down, tools rake the bath: tine combs
// shift points along the tines by z * 2^(-d / c) (d the distance to the nearest tine), wavy
// combs run the same comb between a wave and its inverse, and vortices turn points by an
// angle that fades with the distance to their center. Every map is a bijection, so the inks
// never cross and can be filled oldest first. The drop layout, the sizes, the colour order
// and the raking sequence all change with the seed; paper grain and a faint mottling finish
// the print.

type Ink = { pts: number[]; color: Rgb }
// A map writes its image of (x, y) into mapX, mapY
type PlaneMap = (x: number, y: number) => void

const STEP_BUDGET_MS = 45
const POINT_BUDGET = 1_000_000
// After this long, boundaries get coarser so that a busy bath still finishes in seconds
const SLOW_AFTER_MS = 5000

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D
	let target: CanvasRenderingContext2D
	let inks: Ink[] = []
	let queue: Array<() => void> = []
	let queueIndex = 0
	let finished = true
	let startedAt = 0
	let paper: Rgb = [240, 235, 220]
	let edgeLines = false
	let maxSeg = 1.6
	let unitSize = 1
	let margin = 200
	let mapX = 0
	let mapY = 0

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

	// Segments outside the canvas stay coarse: they matter for their topology, and a segment
	// that a later map brings back in is refined from its preimage then
	const segmentLimit = (
		ax: number,
		ay: number,
		bx: number,
		by: number,
	): number => {
		const w = p.width
		const h = p.height
		const outA =
			ax < -margin || ax > w + margin || ay < -margin || ay > h + margin
		const outB =
			bx < -margin || bx > w + margin || by < -margin || by > h + margin
		return outA && outB ? maxSeg * 8 : maxSeg
	}

	const subdivide = (
		map: PlaneMap,
		ax: number,
		ay: number,
		bx: number,
		by: number,
		tax: number,
		tay: number,
		tbx: number,
		tby: number,
		depth: number,
		out: number[],
	): void => {
		const limit = segmentLimit(tax, tay, tbx, tby)
		const dx = tbx - tax
		const dy = tby - tay
		if (dx * dx + dy * dy <= limit * limit || depth >= 12) return
		const mx = (ax + bx) * 0.5
		const my = (ay + by) * 0.5
		map(mx, my)
		const tmx = mapX
		const tmy = mapY
		subdivide(map, ax, ay, mx, my, tax, tay, tmx, tmy, depth + 1, out)
		out.push(tmx, tmy)
		subdivide(map, mx, my, bx, by, tmx, tmy, tbx, tby, depth + 1, out)
	}

	// The image of a closed polygon, refined where it stretches and thinned where it shrinks
	const refine = (pts: number[], map: PlaneMap): number[] => {
		const n = pts.length / 2
		const t = new Float64Array(pts.length)
		for (let k = 0; k < n; k++) {
			map(pts[2 * k], pts[2 * k + 1])
			t[2 * k] = mapX
			t[2 * k + 1] = mapY
		}
		const dense: number[] = []
		for (let a = 0; a < n; a++) {
			const b = (a + 1) % n
			dense.push(t[2 * a], t[2 * a + 1])
			subdivide(
				map,
				pts[2 * a],
				pts[2 * a + 1],
				pts[2 * b],
				pts[2 * b + 1],
				t[2 * a],
				t[2 * a + 1],
				t[2 * b],
				t[2 * b + 1],
				0,
				dense,
			)
		}
		const minSeg2 = (maxSeg * 0.35) ** 2
		const out: number[] = [dense[0], dense[1]]
		let lx = dense[0]
		let ly = dense[1]
		for (let k = 2; k < dense.length; k += 2) {
			const dx = dense[k] - lx
			const dy = dense[k + 1] - ly
			if (dx * dx + dy * dy < minSeg2) continue
			lx = dense[k]
			ly = dense[k + 1]
			out.push(lx, ly)
		}
		return out.length >= 6 ? out : dense
	}

	const applyMap = (map: PlaneMap): void => {
		let total = 0
		for (const ink of inks) {
			ink.pts = refine(ink.pts, map)
			total += ink.pts.length / 2
		}
		// Very busy baths get coarser boundaries rather than slower renders
		const slow = performance.now() - startedAt > SLOW_AFTER_MS
		if ((total > POINT_BUDGET || slow) && maxSeg < 3.5 * unitSize)
			maxSeg *= 1.25
	}

	const compose =
		(...maps: PlaneMap[]): PlaneMap =>
		(x: number, y: number): void => {
			let cx = x
			let cy = y
			for (const map of maps) {
				map(cx, cy)
				cx = mapX
				cy = mapY
			}
		}

	const dropMap =
		(cx: number, cy: number, r: number): PlaneMap =>
		(x: number, y: number): void => {
			const dx = x - cx
			const dy = y - cy
			const d2 = dx * dx + dy * dy
			const s = d2 > 1e-9 ? Math.sqrt(1 + (r * r) / d2) : 1
			mapX = cx + dx * s
			mapY = cy + dy * s
		}

	// Tines run along `angle`, every `spacing` (0: a single stylus line) across it
	const combMap = (
		angle: number,
		ox: number,
		oy: number,
		spacing: number,
		z: number,
		falloff: number,
	): PlaneMap => {
		const ux = Math.cos(angle)
		const uy = Math.sin(angle)
		const k = Math.LN2 / falloff
		// A soft core keeps the tine's wake round instead of a cusp
		const core = falloff * 0.5
		return (x: number, y: number): void => {
			let a = -(x - ox) * uy + (y - oy) * ux
			if (spacing > 0) a -= spacing * Math.round(a / spacing)
			const s = z * Math.exp(-(Math.sqrt(a * a + core * core) - core) * k)
			mapX = x + s * ux
			mapY = y + s * uy
		}
	}

	// Shifts points across `angle` by a sine of their position along it
	const waveMap = (
		angle: number,
		amplitude: number,
		wavelength: number,
		phase: number,
	): PlaneMap => {
		const ux = Math.cos(angle)
		const uy = Math.sin(angle)
		const f = (Math.PI * 2) / wavelength
		return (x: number, y: number): void => {
			const s = amplitude * Math.sin((x * ux + y * uy) * f + phase)
			mapX = x - s * uy
			mapY = y + s * ux
		}
	}

	const vortexMap =
		(cx: number, cy: number, strength: number, radius: number): PlaneMap =>
		(x: number, y: number): void => {
			const dx = x - cx
			const dy = y - cy
			const a = strength * Math.exp(-Math.hypot(dx, dy) / radius)
			const c = Math.cos(a)
			const s = Math.sin(a)
			mapX = cx + dx * c - dy * s
			mapY = cy + dx * s + dy * c
		}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const w = p.width
		const h = p.height
		const unit = Math.min(w, h) / 960
		const minDim = Math.min(w, h)
		maxSeg = 1.6 * unit
		unitSize = unit
		margin = 30 * unit
		inks = []
		queue = []
		queueIndex = 0

		// Paper: the lightest colour, pulled toward cream; sometimes the darkest one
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
		const inkPool = (darkGround ? rgb.slice(1) : rgb.slice(0, -1)).sort(() =>
			p.random(-1, 1),
		)
		if (inkPool.length === 0) inkPool.push(mix(paper, BLACK, 0.6))
		const inkCount = Math.max(
			1,
			Math.min(
				inkPool.length,
				weighted<number>([
					[2, 1],
					[3, 2],
					[4, 2],
					[9, 3],
				]),
			),
		)
		const palette = inkPool.slice(0, inkCount)
		edgeLines = p.random(1) < 0.6

		// Colour order, as a function of the drop index and the number of drops
		const order = weighted<string>([
			["cycle", 3],
			["random", 2],
			["duo", 2],
			["blocks", 2],
		])
		const accent = pick(palette)
		const duo = [palette[0], palette[1 % palette.length]]
		const colorOf = (k: number, total: number): Rgb => {
			let c: Rgb
			if (order === "cycle") c = palette[k % palette.length]
			else if (order === "random") c = pick(palette)
			else if (order === "duo") c = p.random(1) < 0.08 ? accent : duo[k % 2]
			else
				c =
					palette[
						Math.min(
							palette.length - 1,
							Math.floor((k / total) * palette.length),
						)
					]
			// A little variation in how much pigment each drop carries
			return mix(c, p.random(1) < 0.5 ? WHITE : BLACK, p.random(0, 0.08))
		}

		const drop = (x: number, y: number, r: number, color: Rgb): void => {
			queue.push(() => {
				applyMap(dropMap(x, y, r))
				const n = Math.max(12, Math.ceil((Math.PI * 2 * r) / maxSeg))
				const pts: number[] = []
				for (let k = 0; k < n; k++) {
					const a = (k / n) * Math.PI * 2
					pts.push(x + Math.cos(a) * r, y + Math.sin(a) * r)
				}
				inks.push({ pts, color })
			})
		}
		const rake = (map: PlaneMap): void => {
			queue.push(() => applyMap(map))
		}

		// Drop layout
		const layout = weighted<string>([
			["huge", 2],
			["scatter", 2],
			["stones", 3],
			["rows", 2],
			["rings", 3],
			["centres", 3],
			["trail", 2],
		])
		const ext = p.random(0.08, 0.3)
		const ex0 = -w * ext
		const ex1 = w * (1 + ext)
		const ey0 = -h * ext
		const ey1 = h * (1 + ext)
		const bathArea = (ex1 - ex0) * (ey1 - ey0)
		// Drop radius that covers `coverage` times `area` with `count` drops: drops keep their
		// area, so this is how much of the bath ends up inked
		const radiusFor = (
			coverage: number,
			count: number,
			area = bathArea,
		): number => Math.sqrt((coverage * area) / (count * Math.PI))
		if (layout === "huge") {
			const count = p.floor(p.random(4, 14))
			const r = radiusFor(p.random(1.2, 2.5), count, w * h)
			for (let k = 0; k < count; k++) {
				drop(
					p.random(-0.1, 1.1) * w,
					p.random(-0.1, 1.1) * h,
					r * p.random(0.6, 1.3),
					colorOf(k, count),
				)
			}
		} else if (layout === "scatter") {
			const count = p.floor(p.random(15, 120))
			const r = radiusFor(p.random(1, 2.2), count)
			for (let k = 0; k < count; k++) {
				drop(
					p.random(ex0, ex1),
					p.random(ey0, ey1),
					r * 1.6 * p.random(0.2, 1) ** 1.5,
					colorOf(k, count),
				)
			}
		} else if (layout === "stones") {
			// Layer after layer of sprinkled drops: the last ones crowd the first into veins
			const layers = p.floor(p.random(3, 7))
			for (let l = 0; l < layers; l++) {
				const count = p.floor(p.random(25, Math.min(160, 520 / layers)))
				const r = radiusFor(
					p.random(0.3, 0.8) * (l === layers - 1 ? 0.4 : 1),
					count,
				)
				const c = palette[(l + p.floor(p.random(2))) % palette.length]
				for (let k = 0; k < count; k++) {
					drop(
						p.random(ex0, ex1),
						p.random(ey0, ey1),
						r * p.random(0.6, 1.3),
						mix(c, WHITE, p.random(0, 0.06)),
					)
				}
			}
		} else if (layout === "rows") {
			const gap = p.random(45, 150) * unit
			const r = gap * p.random(0.3, 0.6)
			const angle = pick([0, Math.PI / 2, p.random(Math.PI)])
			const brick = p.random(1) < 0.5
			const ux = Math.cos(angle)
			const uy = Math.sin(angle)
			const reach = Math.hypot(w, h) * 0.5 * (1 + ext)
			const rows = Math.ceil((reach * 2) / gap)
			const total = rows * rows
			let k = 0
			for (let i = 0; i < rows; i++) {
				for (let j = 0; j < rows; j++) {
					const a = -reach + (j + (brick && i % 2 ? 0.5 : 0)) * gap
					const b = -reach + i * gap
					const x = w / 2 + a * ux - b * uy + p.random(-0.1, 0.1) * gap
					const y = h / 2 + a * uy + b * ux + p.random(-0.1, 0.1) * gap
					if (x > ex0 && x < ex1 && y > ey0 && y < ey1) {
						const c = order === "blocks" ? colorOf(i, rows) : colorOf(k, total)
						drop(x, y, r * p.random(0.85, 1.15), c)
					}
					k++
				}
			}
		} else if (layout === "rings" || layout === "centres") {
			// Suminagashi: drops on the same spot, often alternating ink and clear water
			const centres =
				layout === "rings"
					? [[p.random(0.25, 0.75) * w, p.random(0.25, 0.75) * h]]
					: Array.from({ length: p.floor(p.random(2, 8)) }, () => [
							p.random(-0.05, 1.05) * w,
							p.random(-0.05, 1.05) * h,
						])
			const clear = p.random(1) < 0.55
			const coverage = p.random(1, 2.5) / centres.length
			for (const [cx, cy] of centres) {
				const count =
					layout === "rings"
						? p.floor(p.random(60, 230))
						: p.floor(p.random(15, Math.min(140, 360 / centres.length)))
				const r = radiusFor(coverage * p.random(0.5, 1.5), count, w * h)
				const pulse = p.random(1) < 0.4
				const offset = p.floor(p.random(palette.length))
				for (let k = 0; k < count; k++) {
					const rr = pulse ? r * (1 + 0.8 * Math.sin(k * 0.45)) : r
					const c =
						clear && k % 2 === 1
							? paper
							: colorOf((clear ? k >> 1 : k) + offset, count)
					drop(
						cx + p.random(-0.15, 0.15) * r,
						cy + p.random(-0.15, 0.15) * r,
						rr,
						c,
					)
				}
			}
		} else {
			// Drops along a wandering path, growing or shrinking as they go
			const count = p.floor(p.random(40, 240))
			const rMean = radiusFor(p.random(1.2, 2.5), count, w * h)
			const r0 = rMean * p.random(0.3, 1.5)
			const r1 = rMean * p.random(0.3, 1.5)
			const fx = p.random(0.5, 3)
			const fy = p.random(0.5, 3)
			const phase = p.random(Math.PI * 2)
			const spiral = p.random(1) < 0.4
			for (let k = 0; k < count; k++) {
				const t = k / count
				let x: number
				let y: number
				if (spiral) {
					const a = t * Math.PI * 2 * fx * 2 + phase
					const rad = t * minDim * 0.55
					x = w / 2 + Math.cos(a) * rad
					y = h / 2 + Math.sin(a) * rad
				} else {
					x = w / 2 + Math.sin(t * Math.PI * 2 * fx + phase) * w * 0.42
					y = h / 2 + Math.sin(t * Math.PI * 2 * fy) * h * 0.42
				}
				drop(x, y, r0 + (r1 - r0) * t, colorOf(k, count))
			}
		}

		// Raking sequence
		let tool = weighted<string>([
			["none", 2],
			["pass", 2],
			["crossed", 2],
			["chevron", 2],
			["nonpareil", 2],
			["bouquet", 2],
			["strokes", 3],
			["swirls", 2],
		])
		// A grid of plain drops needs at least one pass of a tool
		if (tool === "none" && (layout === "rows" || layout === "trail"))
			tool = "pass"
		const axis = (): number =>
			p.random(1) < 0.6 ? pick([0, Math.PI / 2]) : p.random(Math.PI)
		const coarseComb = (angle: number, shift = 0, sign = 1): void => {
			const spacing = p.random(40, 170) * unit
			rake(
				combMap(
					angle,
					w / 2 + shift * Math.cos(angle + Math.PI / 2) * spacing,
					h / 2 + shift * Math.sin(angle + Math.PI / 2) * spacing,
					spacing,
					sign * p.random(0.5, 1.8) * spacing,
					spacing * p.random(0.15, 0.32),
				),
			)
		}
		const chevron = (angle: number): void => {
			const spacing = p.random(40, 160) * unit
			const z = p.random(0.5, 1.6) * spacing
			const c = spacing * p.random(0.15, 0.32)
			rake(combMap(angle, w / 2, h / 2, spacing, z, c))
			const nx = -Math.sin(angle) * spacing * 0.5
			const ny = Math.cos(angle) * spacing * 0.5
			rake(combMap(angle, w / 2 + nx, h / 2 + ny, spacing, -z, c))
		}
		const fineComb = (angle: number): number => {
			const spacing = p.random(12, 26) * unit
			rake(
				combMap(
					angle,
					w / 2,
					h / 2,
					spacing,
					spacing * p.random(0.6, 1.6) * pick([1, -1]),
					spacing * 0.42,
				),
			)
			return spacing
		}
		const swirl = (): void => {
			rake(
				vortexMap(
					p.random(0.1, 0.9) * w,
					p.random(0.1, 0.9) * h,
					p.random(2, 11) * pick([1, -1]),
					p.random(50, 280) * unit,
				),
			)
		}
		const a0 = axis()
		if (tool === "pass") coarseComb(a0)
		else if (tool === "crossed") {
			coarseComb(a0)
			coarseComb(a0 + Math.PI / 2)
		} else if (tool === "chevron") chevron(a0)
		else if (tool === "nonpareil" || tool === "bouquet") {
			chevron(a0)
			const s = fineComb(a0 + Math.PI / 2)
			if (tool === "bouquet") {
				// A fine comb dragged along a wave: rows of small loops
				const wave = waveMap(a0, s * p.random(0.6, 1.4), s * p.random(3, 8), 0)
				const unwave = waveMap(
					a0,
					-s * p.random(0.6, 1.4),
					s * p.random(3, 8),
					0,
				)
				const comb = combMap(
					a0 + Math.PI / 2,
					w / 2,
					h / 2,
					s * 2,
					s * 1.5,
					s * 0.3,
				)
				rake(compose(wave, comb, unwave))
			}
		} else if (tool === "strokes") {
			const count = p.floor(p.random(3, 15))
			const angle = p.random(Math.PI)
			const spread = p.random(0, Math.PI)
			for (let k = 0; k < count; k++) {
				rake(
					combMap(
						angle + p.random(-0.5, 0.5) * spread,
						p.random(0.1, 0.9) * w,
						p.random(0.1, 0.9) * h,
						0,
						p.random(60, 320) * unit * pick([1, -1]),
						p.random(12, 70) * unit,
					),
				)
			}
		} else if (tool === "swirls") {
			const count = p.floor(p.random(1, 6))
			for (let k = 0; k < count; k++) swirl()
		}
		// Extra breath on the bath
		if (tool !== "none" && p.random(1) < 0.3) swirl()
		if (p.random(1) < 0.25) {
			rake(
				waveMap(
					axis(),
					p.random(10, 60) * unit,
					p.random(150, 600) * unit,
					p.random(Math.PI * 2),
				),
			)
		}

		context.save()
		context.fillStyle = css(paper)
		context.fillRect(0, 0, w, h)
		context.restore()
		finished = false
		startedAt = performance.now()
		context.canvas.dataset.done = "false"
		p.loop()
	}

	const tracePolygon = (pts: number[]): void => {
		target.moveTo(pts[0], pts[1])
		for (let k = 2; k < pts.length; k += 2) target.lineTo(pts[k], pts[k + 1])
		target.closePath()
	}

	// Gray texture centered on mid-gray, applied in soft-light so it lightens and darkens
	const texture = (scale: number, fine: boolean, amount: number): void => {
		const tw = Math.max(1, Math.ceil(target.canvas.width / scale))
		const th = Math.max(1, Math.ceil(target.canvas.height / scale))
		const canvas = document.createElement("canvas")
		canvas.width = tw
		canvas.height = th
		const ctx = canvas.getContext("2d")
		if (!ctx) return
		const image = ctx.createImageData(tw, th)
		const data = image.data
		const ox = p.random(1000)
		const oy = p.random(1000)
		const f = 0.02 * (scale / 8)
		for (let y = 0; y < th; y++) {
			for (let x = 0; x < tw; x++) {
				let v: number
				if (fine) {
					v = (Math.random() * 2 - 1) * amount
				} else {
					v =
						(simplexNoise(ox + x * f, oy + y * f) * 0.7 +
							simplexNoise(oy + x * f * 3, ox + y * f * 3) * 0.3) *
						amount
				}
				const g = 128 + v
				const i = (y * tw + x) * 4
				data[i] = g
				data[i + 1] = g
				data[i + 2] = g
				data[i + 3] = 255
			}
		}
		ctx.putImageData(image, 0, 0)
		target.save()
		target.globalCompositeOperation = "soft-light"
		target.imageSmoothingEnabled = !fine
		target.drawImage(canvas, 0, 0, p.width, p.height)
		target.restore()
	}

	// Drawn on a canvas meant for reading back, which browsers keep on the CPU: its path
	// filling stays fast with a million vertices, where a software-emulated GPU crawls
	const render = (): void => {
		const unit = Math.min(p.width, p.height) / 960
		const canvas = document.createElement("canvas")
		canvas.width = context.canvas.width
		canvas.height = context.canvas.height
		const ctx = canvas.getContext("2d", { willReadFrequently: true })
		if (!ctx) return
		target = ctx
		target.scale(canvas.width / p.width, canvas.height / p.height)
		target.save()
		target.fillStyle = css(paper)
		target.fillRect(0, 0, p.width, p.height)
		target.lineJoin = "round"
		for (const ink of inks) {
			target.beginPath()
			tracePolygon(ink.pts)
			target.fillStyle = css(ink.color)
			target.fill()
			if (edgeLines) {
				// Pigment gathers a little at the rim of each film
				target.strokeStyle = css(mix(ink.color, BLACK, 0.35), 0.35)
				target.lineWidth = 0.8 * unit
				target.stroke()
			}
		}
		target.restore()
		texture(10, false, 34)
		texture(1, true, 18)
		context.drawImage(canvas, 0, 0, p.width, p.height)
	}

	p.draw = (): void => {
		if (finished) return
		const start = performance.now()
		while (
			queueIndex < queue.length &&
			performance.now() - start < STEP_BUDGET_MS
		) {
			queue[queueIndex]()
			queueIndex++
		}
		if (queueIndex >= queue.length) {
			render()
			finished = true
			p.noLoop()
			context.canvas.dataset.done = "true"
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_marbling",
	})
}

new p5(sketch)
