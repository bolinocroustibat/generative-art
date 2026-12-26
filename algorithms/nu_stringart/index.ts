import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import { paletteToRgb, type Rgb } from "../../helpers/paletteGradient.ts"

// String art. Nails are set on a circle, a polygon, the frame, several hoops, a spiral or a
// scattered cloud, and threads run from nail to nail. Each thread color has its own hidden
// picture, made of soft or crisp discs, bands, rings and noise, kept in a low-resolution
// buffer, sometimes confined to its own zone of a slow noise field. A greedy walk starts at a
// nail and goes to the nail whose straight line covers the most remaining darkness of its
// picture on average (among all nails, or a random few hundred when there are more), then
// subtracts that line from the picture, as much as the thread covers a cell, and goes on
// until the picture is used up. The colors are wound one after the other as thin translucent
// lines over a paper or a dark board, and the nails are drawn last, as small heads casting a
// shadow. Threads are wound over several frames.

type Nail = { x: number; y: number; group: number; side: number; index: number }
type Run = {
	nails: number[]
	steps: number
	current: number
	done: number
	fails: number
	minGap: number
	minDist: number
	maxDist: number
}
type Layer = {
	color: Rgb
	alpha: number
	width: number
	target: Float32Array
	strength: number
	runs: Run[]
}
type Blob = { x: number; y: number; r: number; v: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D
	let unit = 1
	let ground: Rgb = [255, 255, 255]
	let dark = false
	let nails: Nail[] = []
	let groupSizes: number[] = []
	let layers: Layer[] = []
	let layerIndex = 0
	let gw = 1
	let gh = 1
	let cell = 1
	let lineCache = new Map<number, Int32Array>()
	let regions = new Int16Array(1)
	let hoops: Array<{ x: number; y: number; r: number }> = []
	let hoopColor: Rgb = [0, 0, 0]
	let nailColor: Rgb = [0, 0, 0]
	let finished = false
	let framed = false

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

	// Nail layouts

	const ring = (
		cx: number,
		cy: number,
		rx: number,
		ry: number,
		count: number,
		group: number,
		turn: number,
	): void => {
		for (let i = 0; i < count; i++) {
			const a = turn + (i / count) * Math.PI * 2
			nails.push({
				x: cx + Math.cos(a) * rx,
				y: cy + Math.sin(a) * ry,
				group,
				side: -1,
				index: i,
			})
		}
		groupSizes[group] = count
	}

	const polygon = (
		cx: number,
		cy: number,
		r: number,
		sides: number,
		perSide: number,
		group: number,
	): void => {
		const turn = p.random(Math.PI * 2)
		let index = 0
		for (let s = 0; s < sides; s++) {
			const a0 = turn + (s / sides) * Math.PI * 2
			const a1 = turn + ((s + 1) / sides) * Math.PI * 2
			const x0 = cx + Math.cos(a0) * r
			const y0 = cy + Math.sin(a0) * r
			const x1 = cx + Math.cos(a1) * r
			const y1 = cy + Math.sin(a1) * r
			for (let i = 0; i < perSide; i++) {
				const t = i / perSide
				nails.push({
					x: x0 + (x1 - x0) * t,
					y: y0 + (y1 - y0) * t,
					group,
					side: s,
					index: index++,
				})
			}
		}
		groupSizes[group] = index
	}

	const frame = (inset: number, spacing: number): void => {
		const x0 = inset
		const y0 = inset
		const x1 = p.width - inset
		const y1 = p.height - inset
		const corners: Array<[number, number]> = [
			[x0, y0],
			[x1, y0],
			[x1, y1],
			[x0, y1],
		]
		let index = 0
		for (let s = 0; s < 4; s++) {
			const [ax, ay] = corners[s]
			const [bx, by] = corners[(s + 1) % 4]
			const count = Math.max(
				4,
				Math.round(Math.hypot(bx - ax, by - ay) / spacing),
			)
			// Each side starts at its own offset, so opposite nails do not line up
			const offset = p.random(1)
			for (let i = 0; i < count; i++) {
				const t = (i + offset) / count
				nails.push({
					x: ax + (bx - ax) * t,
					y: ay + (by - ay) * t,
					group: 0,
					side: s,
					index: index++,
				})
			}
		}
		groupSizes[0] = index
	}

	const spiral = (cx: number, cy: number, r: number, count: number): void => {
		const turns = p.random(2, 5)
		const turn = p.random(Math.PI * 2)
		for (let i = 0; i < count; i++) {
			const t = i / (count - 1)
			const a = turn + t * turns * Math.PI * 2
			const rr = r * (0.12 + 0.88 * t)
			nails.push({
				x: cx + Math.cos(a) * rr,
				y: cy + Math.sin(a) * rr,
				group: 0,
				side: -1,
				index: i,
			})
		}
		groupSizes[0] = count
	}

	const scatter = (count: number): void => {
		// A cloud of nails inside a noise-shaped region, kept apart by a minimum distance
		const nx = p.random(1000)
		const det = p.random(0.0015, 0.003) / unit
		const cx = p.width / 2
		const cy = p.height / 2
		const reach = p.height * 0.46
		const gap = p.random(16, 26) * unit
		let tries = 0
		let index = 0
		while (index < count && tries < 40000) {
			tries++
			const x = p.random(p.width * 0.06, p.width * 0.94)
			const y = p.random(p.height * 0.06, p.height * 0.94)
			const d = Math.hypot((x - cx) / (p.width / p.height), y - cy) / reach
			const n = simplexNoise(nx + x * det, nx + y * det) * 0.5 + 0.5
			if (n * 1.2 - d * 0.9 < 0.05) continue
			let free = true
			for (const other of nails) {
				if (Math.hypot(other.x - x, other.y - y) < gap) {
					free = false
					break
				}
			}
			if (!free) continue
			nails.push({ x, y, group: 0, side: -1, index: index++ })
		}
		groupSizes[0] = index
	}

	// Hidden pictures

	const makePicture = (shared: Blob[]): ((x: number, y: number) => number) => {
		const blobs: Blob[] = p.random(1) < 0.45 ? [...shared] : []
		const own = p.floor(p.random(1, 5))
		for (let i = 0; i < own; i++) {
			blobs.push({
				x: p.random(p.width),
				y: p.random(p.height),
				r: p.random(90, 380) * unit,
				v: p.random(0.4, 1),
			})
		}
		// 0: soft gaussian discs, near 1: discs with a crisp rim
		const hard = p.random(1) < 0.5 ? p.random(0.4, 0.85) : 0
		const bandAngle = p.random(Math.PI * 2)
		const bandFreq = p.random(0.005, 0.025) / unit
		const bandWeight = p.random(1) < 0.4 ? p.random(0.2, 0.6) : 0
		const ringX = p.random(p.width)
		const ringY = p.random(p.height)
		const ringFreq = p.random(0.01, 0.04) / unit
		const ringWeight = p.random(1) < 0.3 ? p.random(0.2, 0.6) : 0
		const nx = p.random(1000)
		const det = p.random(0.001, 0.005) / unit
		const noiseWeight = p.random(0.1, 0.6)
		const invert = p.random(1) < 0.25
		const cos = Math.cos(bandAngle)
		const sin = Math.sin(bandAngle)
		return (x: number, y: number): number => {
			let v = 0
			for (const b of blobs) {
				const d = Math.hypot(x - b.x, y - b.y) / b.r
				if (hard > 0) {
					const t = Math.max(0, Math.min(1, (d - hard) / (1 - hard)))
					v += b.v * (1 - t * t * (3 - 2 * t))
				} else v += b.v * Math.exp(-d * d * 2)
			}
			v += (Math.sin((x * cos + y * sin) * bandFreq) * 0.5 + 0.5) * bandWeight
			v +=
				(Math.sin(Math.hypot(x - ringX, y - ringY) * ringFreq) * 0.5 + 0.5) *
				ringWeight
			v += simplexNoise(nx + x * det, nx + y * det) * noiseWeight
			return invert ? -v : v
		}
	}

	// Fills a target from a picture, stretched between its 3rd and 97th percentiles within
	// each region (a hoop, or the whole board), curved, and lowered so that its empty parts
	// push threads away. Cells outside every region stay below zero.
	const fillTarget = (
		picture: (x: number, y: number) => number,
		mask: (x: number, y: number) => number,
	): Float32Array => {
		const target = new Float32Array(gw * gh)
		const values: number[][] = []
		for (let gy = 0; gy < gh; gy++) {
			for (let gx = 0; gx < gw; gx++) {
				const i = gy * gw + gx
				const v = picture((gx + 0.5) * cell, (gy + 0.5) * cell)
				target[i] = v
				const r = regions[i]
				if (r < 0) continue
				if (!values[r]) values[r] = []
				values[r].push(v)
			}
		}
		const ranges = values.map((list): [number, number] => {
			list.sort((a, b) => a - b)
			return [
				list[Math.floor(list.length * 0.03)],
				list[Math.floor(list.length * 0.97)],
			]
		})
		const gamma = p.random(0.8, 2.2)
		const bias = p.random(0.01, 0.06)
		const depth = p.random(0.7, 1.2)
		for (let gy = 0; gy < gh; gy++) {
			for (let gx = 0; gx < gw; gx++) {
				const i = gy * gw + gx
				const r = regions[i]
				const range = r >= 0 ? ranges[r] : undefined
				if (!range) {
					target[i] = -bias
					continue
				}
				const [lo, hi] = range
				const t = Math.max(0, Math.min(1, (target[i] - lo) / (hi - lo || 1)))
				const m = mask((gx + 0.5) * cell, (gy + 0.5) * cell)
				target[i] = t ** gamma * m * depth - bias
			}
		}
		return target
	}

	// Grid cells crossed by the line between two nails, cached per pair
	const lineCells = (a: number, b: number): Int32Array => {
		const key = a < b ? a * 100000 + b : b * 100000 + a
		const cached = lineCache.get(key)
		if (cached) return cached
		const na = nails[a]
		const nb = nails[b]
		const x0 = na.x / cell
		const y0 = na.y / cell
		const x1 = nb.x / cell
		const y1 = nb.y / cell
		const steps = Math.max(
			1,
			Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))),
		)
		const out: number[] = []
		let last = -1
		for (let k = 0; k <= steps; k++) {
			const t = k / steps
			const gx = Math.floor(x0 + (x1 - x0) * t)
			const gy = Math.floor(y0 + (y1 - y0) * t)
			if (gx < 0 || gy < 0 || gx >= gw || gy >= gh) continue
			const idx = gy * gw + gx
			if (idx !== last) out.push(idx)
			last = idx
		}
		const result = Int32Array.from(out)
		lineCache.set(key, result)
		return result
	}

	const generate = (): void => {
		p.randomSeed(seed)
		unit = p.height / 960
		const w = p.width
		const h = p.height
		finished = false
		lineCache = new Map()
		nails = []
		groupSizes = []
		hoops = []

		const sorted = paletteToRgb(p, colors).sort(
			(a, b) => luminance(a) - luminance(b),
		)
		dark = p.random(1) < 0.3
		ground = dark
			? mix(sorted[0], BLACK, p.random(0.3, 0.6))
			: mix(sorted[sorted.length - 1], WHITE, p.random(0.1, 0.4))
		// Thread colors: the rest of the palette, pushed away from the ground when too close;
		// on a dark board every thread is lifted a little, as threads catch the light
		let threads = dark ? sorted.slice(1) : sorted.slice(0, -1)
		if (threads.length === 0) threads = [dark ? WHITE : BLACK]
		threads = threads.map((c) => {
			const lifted = dark ? mix(c, WHITE, 0.2) : c
			const diff = Math.abs(luminance(lifted) - luminance(ground))
			if (diff > 110) return lifted
			return mix(lifted, dark ? WHITE : BLACK, (110 - diff) / 150)
		})
		threads = p.shuffle(threads)
		const count = Math.min(
			threads.length,
			p.floor(p.random(1, 5)) + (p.random(1) < 0.3 ? 1 : 0),
		)
		threads = threads.slice(0, count)
		hoopColor = mix(sorted[Math.floor(sorted.length / 2)], ground, 0.35)
		nailColor = dark
			? mix(sorted[sorted.length - 1], [190, 190, 190], 0.5)
			: mix(sorted[0], BLACK, 0.4)

		// Nail layout
		const layout = p.random([
			"circle",
			"circle",
			"polygon",
			"frame",
			"hoops",
			"hoops",
			"spiral",
			"scatter",
		])
		const cx = w / 2 + p.random(-0.08, 0.08) * w
		const cy = h / 2
		const R = h * p.random(0.38, 0.45)
		let minGap = 0
		let linked = false
		framed = layout === "frame"
		if (layout === "circle") {
			const squash = p.random(1) < 0.3 ? p.random(1.2, 1.6) : 1
			ring(cx, cy, R * squash, R, p.floor(p.random(140, 300)), 0, 0)
			hoops.push({ x: cx, y: cy, r: R })
			if (squash !== 1) hoops = []
			minGap = p.floor(p.random(4, 20))
		} else if (layout === "polygon") {
			const sides = p.floor(p.random(3, 9))
			polygon(cx, cy, R * 1.05, sides, p.floor(p.random(160, 320) / sides), 0)
		} else if (layout === "frame") {
			frame(p.random(40, 90) * unit, p.random(14, 26) * unit)
		} else if (layout === "hoops") {
			// Several packed hoops, each wound on its own or all linked together
			const n = p.floor(p.random(2, 7))
			linked = p.random(1) < 0.35
			let tries = 0
			while (hoops.length < n && tries < 3000) {
				tries++
				const r = p.random(0.12, 0.34) * h * (1 - tries / 6000)
				const x = p.random(r + 30 * unit, w - r - 30 * unit)
				const y = p.random(r + 30 * unit, h - r - 30 * unit)
				let free = true
				for (const o of hoops) {
					if (Math.hypot(o.x - x, o.y - y) < o.r + r + 26 * unit) free = false
				}
				if (free) hoops.push({ x, y, r })
			}
			hoops.forEach((hoop, g) => {
				const count = Math.max(
					40,
					Math.round((hoop.r / unit) * p.random(0.35, 0.7)),
				)
				ring(hoop.x, hoop.y, hoop.r, hoop.r, count, g, p.random(Math.PI * 2))
			})
			minGap = 6
		} else if (layout === "spiral") {
			spiral(cx, cy, R * 1.05, p.floor(p.random(160, 280)))
		} else {
			scatter(p.floor(p.random(120, 240)))
		}

		// Low-resolution target buffer
		gw = Math.round(p.random(170, 240))
		cell = w / gw
		gh = Math.ceil(h / cell)
		regions = new Int16Array(gw * gh)
		if (layout === "hoops" && !linked) {
			for (let gy = 0; gy < gh; gy++) {
				for (let gx = 0; gx < gw; gx++) {
					const x = (gx + 0.5) * cell
					const y = (gy + 0.5) * cell
					regions[gy * gw + gx] = hoops.findIndex(
						(hoop) => Math.hypot(x - hoop.x, y - hoop.y) < hoop.r,
					)
				}
			}
		}

		const shared: Blob[] = []
		const sharedCount = p.floor(p.random(2, 6))
		for (let i = 0; i < sharedCount; i++) {
			shared.push({
				x: p.random(w),
				y: p.random(h),
				r: p.random(100, 400) * unit,
				v: p.random(0.4, 1),
			})
		}

		const totalThreads = p.random(5000, 11000)
		const zones = threads.length > 1 && p.random(1) < 0.5
		const zx = p.random(1000)
		const zoneDet = p.random(0.0008, 0.002) / unit
		const width = p.random(0.5, 1.1) * unit
		layers = threads.map((color, li): Layer => {
			// With zones, each color keeps to its own band of a slow noise field
			const center = (li + 0.5) / threads.length
			const spread = 0.7 / threads.length
			const mask = zones
				? (x: number, y: number): number => {
						const f =
							simplexNoise(zx + x * zoneDet, zx + y * zoneDet) * 0.5 + 0.5
						const d = (f - center) / spread
						return Math.exp(-d * d)
					}
				: (): number => 1
			const target = fillTarget(makePicture(shared), mask)
			const share = (1 / threads.length) * p.random(0.7, 1.3)
			const steps = Math.round(totalThreads * share * (li === 0 ? 1.15 : 1))
			const runs: Run[] = []
			const groups = linked ? 1 : groupSizes.length
			const totalNails = nails.length
			for (let g = 0; g < groups; g++) {
				const members: number[] = []
				nails.forEach((nail, i) => {
					if (linked || nail.group === g) members.push(i)
				})
				if (members.length < 3) continue
				runs.push({
					nails: members,
					steps: Math.round((steps * members.length) / totalNails),
					current: members[p.floor(p.random(members.length))],
					done: 0,
					fails: 0,
					minGap,
					minDist: (layout === "scatter" ? 50 : 30) * unit,
					maxDist: layout === "scatter" ? h * p.random(0.18, 0.4) : w * 2,
				})
			}
			// A thread darkens a cell by about its share of the cell's width times its alpha
			const alpha = p.random(0.18, 0.42) * (dark ? 1.25 : 1)
			const lineWidth = width * p.random(0.8, 1.2)
			return {
				color,
				alpha,
				width: lineWidth,
				target,
				strength: ((lineWidth * alpha) / cell) * p.random(0.3, 0.75),
				runs,
			}
		})
		// The first wound color goes under the others
		layerIndex = 0

		// Ground: flat color, a soft light, and fine grain
		context.globalCompositeOperation = "source-over"
		context.fillStyle = css(ground)
		context.fillRect(0, 0, w, h)
		const light = context.createRadialGradient(
			w * p.random(0.3, 0.7),
			h * p.random(0.3, 0.7),
			0,
			w / 2,
			h / 2,
			Math.hypot(w, h) * 0.6,
		)
		light.addColorStop(0, css(WHITE, dark ? 0.06 : 0.18))
		light.addColorStop(1, css(BLACK, dark ? 0.35 : 0.12))
		context.fillStyle = light
		context.fillRect(0, 0, w, h)
		grain(0.5)

		// Wooden hoops under the threads
		for (const hoop of hoops) {
			context.save()
			context.shadowColor = css(BLACK, 0.3)
			context.shadowBlur = 10 * unit
			context.shadowOffsetX = 3 * unit
			context.shadowOffsetY = 5 * unit
			context.strokeStyle = css(hoopColor, 0.9)
			context.lineWidth = 9 * unit
			context.beginPath()
			context.arc(hoop.x, hoop.y, hoop.r + 9 * unit, 0, Math.PI * 2)
			context.stroke()
			context.restore()
			context.strokeStyle = css(mix(hoopColor, WHITE, 0.35), 0.6)
			context.lineWidth = 1.5 * unit
			context.beginPath()
			context.arc(hoop.x, hoop.y, hoop.r + 6.5 * unit, Math.PI, Math.PI * 1.8)
			context.stroke()
		}

		context.canvas.dataset.done = "false"
		p.loop()
	}

	// One greedy step of a run: pick the next nail, subtract the line, draw it
	const step = (layer: Layer, run: Run): boolean => {
		const from = run.current
		const a = nails[from]
		const n = run.nails.length
		const tries = n <= 320 ? n : 220
		let best = -1
		let bestScore = 0
		for (let t = 0; t < tries; t++) {
			const to = tries === n ? run.nails[t] : run.nails[p.floor(p.random(n))]
			if (to === from) continue
			const b = nails[to]
			if (a.side >= 0 && a.side === b.side && a.group === b.group) continue
			if (run.minGap > 0 && a.group === b.group && a.side < 0) {
				const size = groupSizes[a.group]
				const d = Math.abs(a.index - b.index)
				if (Math.min(d, size - d) < run.minGap) continue
			}
			const length = Math.hypot(a.x - b.x, a.y - b.y)
			if (length < run.minDist || length > run.maxDist) continue
			// Across a frame, threads nearly parallel to its sides would sit in one row of cells
			if (
				framed &&
				Math.abs(a.side - b.side) === 2 &&
				Math.min(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) < length * 0.06
			)
				continue
			const cells = lineCells(from, to)
			if (cells.length === 0) continue
			let sum = 0
			for (let k = 0; k < cells.length; k++) sum += layer.target[cells[k]]
			const score = sum / cells.length
			if (score > bestScore) {
				bestScore = score
				best = to
			}
		}
		if (best < 0 || bestScore < 0.005) {
			// Nothing worth winding from here: the thread moves on to another nail
			run.current = run.nails[p.floor(p.random(n))]
			return false
		}
		const cells = lineCells(from, best)
		for (let k = 0; k < cells.length; k++) {
			layer.target[cells[k]] -= layer.strength
		}
		const b = nails[best]
		context.beginPath()
		context.moveTo(a.x, a.y)
		context.lineTo(b.x, b.y)
		context.stroke()
		run.current = best
		return true
	}

	const grain = (amount: number): void => {
		const count = Math.floor(
			((p.width * p.height) / (unit * unit) / 50) * amount,
		)
		for (let i = 0; i < count; i++) {
			const light = p.random(1) < 0.5
			context.fillStyle = light ? css(WHITE, 0.08) : css(BLACK, 0.06)
			const s = p.random(0.5, 1.5) * unit
			context.fillRect(p.random(p.width), p.random(p.height), s, s)
		}
	}

	const drawNails = (): void => {
		const r = (nails.length > 260 ? 1.8 : 2.4) * unit
		context.save()
		context.shadowColor = css(BLACK, 0.45)
		context.shadowBlur = 3 * unit
		context.shadowOffsetX = 1.5 * unit
		context.shadowOffsetY = 2 * unit
		context.fillStyle = css(nailColor)
		for (const nail of nails) {
			context.beginPath()
			context.arc(nail.x, nail.y, r, 0, Math.PI * 2)
			context.fill()
		}
		context.restore()
		context.fillStyle = css(mix(nailColor, WHITE, 0.55), 0.85)
		for (const nail of nails) {
			context.beginPath()
			context.arc(nail.x - r * 0.3, nail.y - r * 0.3, r * 0.4, 0, Math.PI * 2)
			context.fill()
		}
	}

	p.draw = (): void => {
		if (finished || layers.length === 0) return
		const started = performance.now()
		while (layerIndex < layers.length && performance.now() - started < 40) {
			const layer = layers[layerIndex]
			context.strokeStyle = css(layer.color, layer.alpha)
			context.lineWidth = layer.width
			context.lineCap = "round"
			let active = false
			for (const run of layer.runs) {
				for (let k = 0; k < 20 && run.done < run.steps; k++) {
					if (step(layer, run)) {
						run.done++
						run.fails = 0
					} else if (++run.fails > 30) run.done = run.steps
				}
				if (run.done < run.steps) active = true
			}
			if (!active) layerIndex++
		}
		if (layerIndex < layers.length) return
		grain(0.25)
		drawNails()
		finished = true
		p.noLoop()
		context.canvas.dataset.done = "true"
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_stringart",
	})
}

new p5(sketch)
