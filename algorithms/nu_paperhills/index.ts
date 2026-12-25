import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	mixRgb,
	type Rgb,
	rgbaString,
	toRgb,
} from "../../helpers/rgbPalette.ts"

// Cut paper. Sheets of colored paper are stacked one over another; each casts a soft shadow
// on the sheets below, catches a thin light on its slightly irregular cut edge and shows the
// grain and fibers of the paper. Each picture draws its own arrangement: horizontal bands
// that read as layered hills, bands tilted or turned on end, sheets hanging from both sides,
// a fan of sheets turning around a pivot, crossed shards, or nested rings around one or more
// random centres. The number of sheets (from a few large ones to dozens of thin strips), the
// cut of their edges (smooth, ridged, stepped, wavy, zigzag, torn or nearly straight), the
// holes cut through some sheets, extra ring systems, the depth of the shadows and the order
// of the colors (by depth, alternating, random or a two-color blend) all change with the seed.
// Tiny cut-out trees on the crests appear only now and then, in the hill arrangement.
// Drawn in a space 960 units high, over several frames.

type Pt = [number, number]
type Edge = (s: number) => number
type EdgeStyle =
	"smooth" | "ridged" | "stepped" | "wavy" | "torn" | "straight" | "saw"
type ColorOrder = "depth" | "alternate" | "random" | "duo"

// One sheet of paper, in its own frame: translated to (x, y) and turned by angle
type Sheet = {
	x: number
	y: number
	angle: number
	outline: Pt[]
	edge: Pt[]
	closedEdge: boolean
	holes: Pt[][]
	extras: Pt[][]
	color: Rgb
	depth: number
	shadow: Pt
	inside: (x: number, y: number) => boolean
}

type Shape = {
	outline: Pt[]
	edge: Pt[]
	closed: boolean
	inside: (x: number, y: number) => boolean
}

const STEP = 5
const STYLES: EdgeStyle[] = [
	"smooth",
	"ridged",
	"stepped",
	"wavy",
	"torn",
	"straight",
	"saw",
]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D
	let grain: HTMLCanvasElement | undefined
	let queue: (() => void)[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		;(p.drawingContext as CanvasRenderingContext2D).canvas.dataset.done =
			"false"
		p.pixelDensity(2)
		context = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	// Draws queued sheets for about 40 ms a frame
	p.draw = (): void => {
		if (queue.length === 0) return
		const start = performance.now()
		while (queue.length > 0 && performance.now() - start < 40) {
			queue.shift()?.()
		}
		if (queue.length === 0) context.canvas.dataset.done = "true"
	}

	const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11

	const pick = <T>(items: [T, number][]): T => {
		const total = items.reduce((sum, [, weight]) => sum + weight, 0)
		let r = p.random(total)
		for (const [item, weight] of items) {
			r -= weight
			if (r <= 0) return item
		}
		return items[items.length - 1][0]
	}

	// Gray paper grain with fibers, tiled over every sheet
	const makeGrain = (): HTMLCanvasElement => {
		const size = 384
		const canvas = document.createElement("canvas")
		canvas.width = size
		canvas.height = size
		const g = canvas.getContext("2d")
		if (!g) return canvas
		const image = g.createImageData(size, size)
		for (let i = 0; i < size * size; i++) {
			const v = 128 + (p.random() + p.random() + p.random() - 1.5) * 70
			image.data[i * 4] = v
			image.data[i * 4 + 1] = v
			image.data[i * 4 + 2] = v
			image.data[i * 4 + 3] = 255
		}
		g.putImageData(image, 0, 0)
		g.lineCap = "round"
		for (let i = 0; i < 260; i++) {
			let x = p.random(size)
			let y = p.random(size)
			let a = p.random(p.TWO_PI)
			g.strokeStyle =
				p.random() < 0.5 ? "rgba(255,255,255,0.5)" : "rgba(0,0,0,0.35)"
			g.lineWidth = p.random(0.5, 1.4)
			g.beginPath()
			g.moveTo(x, y)
			const len = p.random(6, 30)
			for (let k = 0; k < len; k++) {
				a += p.random(-0.3, 0.3)
				x += Math.cos(a)
				y += Math.sin(a)
				g.lineTo(x, y)
			}
			g.stroke()
		}
		return canvas
	}

	// Offset of a cut edge along its length s, outward from the sheet; the small irregularity
	// of a hand cut is added on top of every style
	const makeEdge = (
		style: EdgeStyle,
		amp: number,
		wavelength: number,
	): Edge => {
		const off = p.random(1000)
		const cut = p.random(1000)
		const phase = p.random(1)
		const stepWidth = p.random(12, 90)
		const levels = p.floor(p.random(2, 6))
		const hand = (s: number): number => (p.noise(cut + s * 0.09, 7) - 0.5) * 2.2
		const noise = (s: number, scale = 1): number =>
			p.noise(off + (s / wavelength) * scale, scale)
		let shape: Edge
		switch (style) {
			case "smooth":
				shape = (s) => (noise(s) - 0.5) * 2.4 * amp
				break
			case "ridged":
				shape = (s) => {
					const n = noise(s) * 0.75 + noise(s, 3) * 0.25
					return amp * (1 - Math.abs(n - 0.5) * 5)
				}
				break
			case "stepped":
				shape = (s) => {
					const q = Math.floor((s + off * 9) / stepWidth) * stepWidth - off * 9
					const n = (noise(q) - 0.5) * 2.4
					return (Math.round(n * levels) / levels) * amp
				}
				break
			case "wavy":
				shape = (s) =>
					amp *
					Math.sin((s / wavelength + phase) * p.TWO_PI) *
					(0.8 + (noise(s, 0.25) - 0.5) * 0.8)
				break
			case "torn":
				shape = (s) =>
					(noise(s) - 0.5) * 2 * amp +
					(p.noise(off + s / 7, 5) - 0.5) * Math.min(14, amp * 0.6) +
					p.random(-1, 1) * Math.min(3, amp * 0.1)
				break
			case "straight":
				shape = (s) => (noise(s) - 0.5) * amp * 0.12
				break
			case "saw":
				shape = (s) => {
					const f = (((s / wavelength + phase) % 1) + 1) % 1
					return (
						amp * (Math.abs(f - 0.5) * 4 - 1) + (noise(s) - 0.5) * amp * 0.4
					)
				}
				break
		}
		return (s) => shape(s) + hand(s)
	}

	// Share of a grid of points over the frame that each sheet shows on top (index -1: the
	// background)
	const visibleShares = (
		sheets: Sheet[],
		w: number,
		h: number,
	): Map<number, number> => {
		const shares = new Map<number, number>()
		const columns = 36
		const rows = 24
		for (let i = 0; i < columns; i++) {
			for (let j = 0; j < rows; j++) {
				const x = ((i + 0.5) / columns) * w
				const y = ((j + 0.5) / rows) * h
				let top = -1
				for (let k = sheets.length - 1; k >= 0; k--) {
					const sheet = sheets[k]
					const dx = x - sheet.x
					const dy = y - sheet.y
					const cos = Math.cos(-sheet.angle)
					const sin = Math.sin(-sheet.angle)
					if (sheet.inside(dx * cos - dy * sin, dx * sin + dy * cos)) {
						top = k
						break
					}
				}
				shares.set(top, (shares.get(top) ?? 0) + 1 / (columns * rows))
			}
		}
		return shares
	}

	const generate = (attempt = 0): void => {
		if (!grain) grain = makeGrain()
		p.randomSeed(seed)
		p.noiseSeed(seed)
		context.canvas.dataset.done = "false"
		const unit = p.height / 960
		const w = p.width / unit
		const h = 960
		const diagonal = Math.hypot(w, h)
		const reach = diagonal * 1.7
		const far = reach * 1.7
		const device = unit * p.pixelDensity()
		const ctx = context
		const base = new DOMMatrix().scale(
			p.pixelDensity() * unit,
			p.pixelDensity() * unit,
		)

		// Colors: a background sheet and the colors left for the others
		let rgb = toRgb(p, colors).sort((a, b) => luminance(b) - luminance(a))
		if (rgb.length < 3)
			rgb = [mixRgb(rgb[0], [255, 255, 255], 0.6), ...rgb, [30, 30, 40]]
		const backIndex = pick<number>([
			[0, 5],
			[rgb.length - 1, 2],
			[p.floor(p.random(rgb.length)), 3],
		])
		const back = rgb[backIndex]
		const others = rgb.filter((_, i) => i !== backIndex)
		const shade = mixRgb(rgb[rgb.length - 1], [0, 0, 0], 0.5)

		const palette = (
			order: ColorOrder,
			fade: boolean,
		): ((t: number, i: number) => Rgb) => {
			if (order === "depth") {
				const ramp = [...others].sort(
					(a, b) =>
						Math.abs(luminance(a) - luminance(back)) -
						Math.abs(luminance(b) - luminance(back)),
				)
				if (p.random() < 0.3) ramp.reverse()
				return (t) => {
					const v = t * (ramp.length - 1)
					const i = Math.min(ramp.length - 2, Math.floor(v))
					const c =
						ramp.length === 1 ? ramp[0] : mixRgb(ramp[i], ramp[i + 1], v - i)
					return fade ? mixRgb(back, c, 0.3 + 0.7 * t) : c
				}
			}
			if (order === "alternate") {
				const set = p.shuffle([...others]).slice(0, p.floor(p.random(2, 4)))
				return (_, i) => set[i % set.length]
			}
			if (order === "duo") {
				const [a, b] = p.shuffle([...others])
				return (t) => mixRgb(a, b, t)
			}
			let last = -1
			return () => {
				let k = p.floor(p.random(others.length))
				if (k === last) k = (k + 1) % others.length
				last = k
				return others[k]
			}
		}
		const randomOrder = (): ColorOrder =>
			pick<ColorOrder>([
				["depth", 4],
				["alternate", 2],
				["random", 2],
				["duo", 1.5],
			])

		// Shapes, each in its own frame. A band is the part of the plane below a cut edge;
		// a ring is a closed cut around the origin.
		const band = (level: number, edge: Edge, taper = 0): Shape => {
			const top: Pt[] = []
			for (let s = -reach; s <= reach; s += STEP) {
				const scale = taper > 0 ? Math.min(1, Math.abs(s) / taper) : 1
				top.push([s, level - edge(s) * scale])
			}
			return {
				outline: [...top, [reach, far], [-reach, far]],
				edge: top,
				closed: false,
				inside: (x, y) => {
					const i = Math.round((x + reach) / STEP)
					return i >= 0 && i < top.length && y > top[i][1] + 6
				},
			}
		}
		const ring = (r: number, edge: Edge): Shape => {
			const n = Math.max(48, Math.ceil((p.TWO_PI * r) / STEP))
			const length = p.TWO_PI * r
			const radii: number[] = []
			const points: Pt[] = []
			for (let i = 0; i < n; i++) {
				const a = (i / n) * p.TWO_PI
				const s = a * r
				// Blended with the edge one turn back, so the cut closes without a seam
				const v = edge(s) * (1 - s / length) + edge(s - length) * (s / length)
				const rr = Math.max(r * 0.3, r + v)
				radii.push(rr)
				points.push([Math.cos(a) * rr, Math.sin(a) * rr])
			}
			return {
				outline: points,
				edge: points,
				closed: true,
				inside: (x, y) => {
					const a = (Math.atan2(y, x) + p.TWO_PI) % p.TWO_PI
					const i = Math.round((a / p.TWO_PI) * n) % n
					return Math.hypot(x, y) < radii[i] - 6
				},
			}
		}

		const sheets: Sheet[] = []
		const lightSide = p.random() < 0.5 ? -1 : 1
		const lightAngle = p.random(p.TWO_PI)
		const ringShadow: Pt = [Math.cos(lightAngle), Math.sin(lightAngle)]
		const holeChance = p.random() < 0.6 ? 0 : p.random(0.15, 0.6)
		const holeMax = p.random(25, 140)

		const addSheet = (
			shape: Shape,
			x: number,
			y: number,
			angle: number,
			color: Rgb,
			depth: number,
			style: EdgeStyle,
		): Sheet => {
			const sheet: Sheet = {
				x,
				y,
				angle,
				outline: shape.outline,
				edge: shape.edge,
				closedEdge: shape.closed,
				holes: [],
				extras: [],
				color,
				depth,
				shadow: shape.closed ? ringShadow : [lightSide * 0.6, -1],
				inside: shape.inside,
			}
			// Holes cut through the sheet, wholly inside it and apart from each other
			if (p.random() < holeChance) {
				const wanted = p.floor(p.random(1, 4))
				const placed: [number, number, number][] = []
				const cos = Math.cos(-angle)
				const sin = Math.sin(-angle)
				for (let t = 0; t < wanted * 8 && placed.length < wanted; t++) {
					const dx = p.random(w) - x
					const dy = p.random(h) - y
					const cx = dx * cos - dy * sin
					const cy = dx * sin + dy * cos
					const r = p.random(12, holeMax)
					if (
						placed.some(
							([px, py, pr]) => Math.hypot(px - cx, py - cy) < pr + r + 12,
						)
					)
						continue
					const cutEdge = makeEdge(
						p.random() < 0.6 ? style : p.random(STYLES),
						Math.min(r * 0.18, 14),
						p.random(20, 90),
					)
					const hole = ring(r, cutEdge).outline.map(
						([hx, hy]): Pt => [cx + hx, cy + hy],
					)
					if (!hole.every(([hx, hy]) => shape.inside(hx, hy))) continue
					placed.push([cx, cy, r])
					sheet.holes.push(hole.reverse())
				}
			}
			sheets.push(sheet)
			return sheet
		}

		const count = pick<() => number>([
			[() => p.floor(p.random(3, 6)), 2.5],
			[() => p.floor(p.random(6, 13)), 4.5],
			[() => p.floor(p.random(13, 31)), 3],
		])()
		const mixedEdges = p.random() < 0.25
		const mainStyle: EdgeStyle = p.random(STYLES)
		const styleFor = (): EdgeStyle =>
			mixedEdges ? p.random(STYLES) : mainStyle
		const wavelength = Math.exp(p.random(Math.log(30), Math.log(700)))
		const edgeFor = (style: EdgeStyle, amp: number): Edge =>
			makeEdge(style, amp, wavelength * p.random(0.7, 1.4))

		// Ring systems: nested rings around one centre
		const ringSystem = (
			cx: number,
			cy: number,
			rings: number,
			rMax: number,
			rMin: number,
			order: ColorOrder,
			depthBase: number,
		): void => {
			const color = palette(order, false)
			const amp = p.random(0.02, 0.25)
			for (let i = 0; i < rings; i++) {
				const t = rings === 1 ? 1 : i / (rings - 1)
				const r = p.lerp(rMax, rMin, t ** p.random(0.8, 1.3))
				const style = styleFor()
				const spacing = (rMax - rMin) / Math.max(1, rings)
				const edge = edgeFor(style, Math.min(r * amp, spacing * 1.5 + 4, 120))
				addSheet(
					ring(r, edge),
					cx,
					cy,
					0,
					color(t, i),
					depthBase + t * (1 - depthBase),
					style,
				)
			}
		}

		// Bands stacked across the frame in a frame turned by angle
		const bands = (
			angle: number,
			n: number,
			from: number,
			to: number,
			order: ColorOrder,
			fade: boolean,
		): Sheet[] => {
			const color = palette(order, fade)
			const curve = p.random(0.7, 1.7)
			const spacing = Math.abs(to - from) / n
			const ampBase = p.random(0.4, 2.6)
			const made: Sheet[] = []
			for (let i = 0; i < n; i++) {
				const t = n === 1 ? 1 : i / (n - 1)
				const level =
					p.lerp(from, to, t ** curve) + p.random(-0.2, 0.2) * spacing
				const style = styleFor()
				const amp = Math.max(
					3,
					Math.min(260, spacing * ampBase * p.random(0.6, 1.4)),
				)
				made.push(
					addSheet(
						band(level, edgeFor(style, amp)),
						w / 2,
						h / 2,
						angle,
						color(t, i),
						0.3 + t * 0.7,
						style,
					),
				)
			}
			return made
		}
		const halfExtent = (angle: number): number =>
			(w / 2) * Math.abs(Math.sin(angle)) + (h / 2) * Math.abs(Math.cos(angle))

		const mode = pick<string>([
			["hills", 2.2],
			["tilted", 1.4],
			["vertical", 1],
			["hanging", 1],
			["fan", 1.2],
			["shards", 1.2],
			["rings", 2],
		])
		const ringsOnTop: (() => void)[] = []
		const extraRings = (behind: boolean): void => {
			const systems = pick<number>([
				[1, 5],
				[2, 2],
				[3, 1],
			])
			for (let k = 0; k < systems; k++) {
				const rMax = p.random(40, behind ? 320 : 180)
				const make = (): void =>
					ringSystem(
						p.random(-0.05, 1.05) * w,
						p.random(-0.05, 1.05) * h,
						p.floor(p.random(2, 9)),
						rMax,
						p.random(6, rMax * 0.4),
						randomOrder(),
						0.2,
					)
				if (behind) make()
				else ringsOnTop.push(make)
			}
		}

		if (mode === "hills") {
			// Bands from a horizon to the bottom edge, nearly level
			const angle = p.random() < 0.8 ? 0 : p.random(-0.08, 0.08)
			if (p.random() < 0.45) extraRings(true)
			const order = p.random() < 0.6 ? "depth" : randomOrder()
			const made = bands(
				angle,
				count,
				h * p.random(-0.35, 0.05),
				h * p.random(0.36, 0.46),
				order,
				order === "depth" && p.random() < 0.6,
			)
			if (p.random() < 0.12 && angle === 0) {
				// Tiny trees on some crests, cut from the same sheet
				for (let l = 1; l < made.length; l++) {
					if (p.random() > 0.5) continue
					const sheet = made[l]
					const size = p.lerp(8, 30, l / made.length) * p.random(0.8, 1.2)
					const group = p.random(1000)
					for (const [x, y] of sheet.edge) {
						if (x < -w / 2 - 20 || x > w / 2 + 20) continue
						if (p.noise(group + x * 0.004) < 0.55 || p.random() > 0.12) continue
						const s = size * p.random(0.6, 1.3)
						const trunk = s * 0.35
						sheet.extras.push([
							[x - s * 0.06, y - trunk],
							[x + s * 0.06, y - trunk],
							[x + s * 0.06, y + 6],
							[x - s * 0.06, y + 6],
						])
						for (let k = 0; k < 3; k++) {
							const by = y - trunk * 0.6 - k * s * 0.42
							const bw = s * (0.42 - k * 0.1)
							sheet.extras.push([
								[x, by - s * 0.6],
								[x + bw, by],
								[x - bw, by],
							])
						}
					}
				}
			}
		} else if (mode === "tilted" || mode === "vertical") {
			const angle =
				mode === "vertical"
					? (p.random() < 0.5 ? 1 : -1) * p.HALF_PI + p.random(-0.1, 0.1)
					: (p.random() < 0.5 ? 1 : -1) * p.random(0.15, 0.8) +
						(p.random() < 0.25 ? p.PI : 0)
			const e = halfExtent(angle)
			if (p.random() < 0.3) extraRings(true)
			bands(
				angle,
				count,
				e * p.random(-0.85, 0.1),
				e * p.random(0.55, 0.9),
				randomOrder(),
				false,
			)
		} else if (mode === "hanging") {
			// Two stacks of bands from opposite sides, overlapping in the middle
			const angle =
				p.random() < 0.6
					? 0
					: p.random(-0.5, 0.5) + (p.random() < 0.4 ? p.HALF_PI : 0)
			const e = halfExtent(angle)
			const order = randomOrder()
			const half = Math.max(1, Math.ceil(count / 2))
			const meet = p.random(-0.3, 0.3) * e
			const a = bands(angle, half, -e * 0.2 + meet, e * 0.95, order, false)
			const b = bands(
				angle + p.PI,
				half,
				-e * 0.2 - meet,
				e * 0.95,
				order,
				false,
			)
			sheets.length = 0
			for (let i = 0; i < half; i++) sheets.push(a[i], b[i])
		} else if (mode === "fan") {
			// Half-planes turning around a pivot, often outside the frame
			const px = p.random(-0.15, 1.15) * w
			const py = p.random(-0.15, 1.15) * h
			const start = p.random(p.TWO_PI)
			const span = p.random(1.2, 3.2) * (p.random() < 0.5 ? 1 : -1)
			const color = palette(randomOrder(), false)
			const amp = p.random(4, 90)
			for (let i = 0; i < count; i++) {
				const t = count === 1 ? 1 : i / (count - 1)
				const style = styleFor()
				addSheet(
					band(p.random(-8, 8), edgeFor(style, amp * p.random(0.5, 1.5)), 250),
					px,
					py,
					start + span * t,
					color(t, i),
					0.3 + t * 0.7,
					style,
				)
			}
		} else if (mode === "shards") {
			// Half-planes through random points at random angles
			const color = palette(p.random() < 0.5 ? "random" : randomOrder(), false)
			const n = Math.min(count, 16)
			const amp = p.random(3, 70)
			for (let i = 0; i < n; i++) {
				const t = n === 1 ? 1 : i / (n - 1)
				const style = styleFor()
				addSheet(
					band(0, edgeFor(style, amp * p.random(0.5, 1.5))),
					p.random(w),
					p.random(h),
					p.random(p.TWO_PI),
					color(t, i),
					0.3 + t * 0.7,
					style,
				)
			}
		} else {
			// Nested rings around one or more random centres
			const systems = pick<number>([
				[1, 4.5],
				[2, 2.5],
				[3, 1.5],
				[4, 1],
			])
			const perSystem = Math.max(3, Math.round(count / systems))
			for (let k = 0; k < systems; k++) {
				const rMax = (diagonal * p.random(0.2, 0.8)) / Math.sqrt(k + 1)
				ringSystem(
					p.random(-0.2, 1.2) * w,
					p.random(-0.2, 1.2) * h,
					perSystem,
					rMax,
					p.random(8, Math.min(rMax * 0.2, 90)),
					randomOrder(),
					0.3,
				)
			}
		}
		if (mode !== "rings" && p.random() < 0.15) extraRings(false)
		for (const make of ringsOnTop) make()

		// A picture where the frame shows fewer than three sheets, or mostly background, is
		// drawn again from another seed
		const shares = visibleShares(sheets, w, h)
		const shown = [...shares].filter(
			([k, share]) => k >= 0 && share > 0.015,
		).length
		if ((shown < 3 || (shares.get(-1) ?? 0) > 0.6) && attempt < 12) {
			seed = (seed + 7919) % 999999
			generate(attempt + 1)
			return
		}

		// Shadow depth for the whole picture, lighter when the sheets are many and thin
		const shadowDepth = p.random(0.3, 2) * (sheets.length > 16 ? 0.6 : 1)
		const pattern = ctx.createPattern(grain, "repeat")
		pattern?.setTransform(new DOMMatrix().scale(0.5 / unit))

		const trace = (sheet: Sheet): void => {
			ctx.beginPath()
			for (const loop of [sheet.outline, ...sheet.extras, ...sheet.holes]) {
				ctx.moveTo(loop[0][0], loop[0][1])
				for (let i = 1; i < loop.length; i++) ctx.lineTo(loop[i][0], loop[i][1])
				ctx.closePath()
			}
		}
		const drawSheet = (sheet: Sheet): void => {
			ctx.setTransform(base)
			ctx.translate(sheet.x, sheet.y)
			ctx.rotate(sheet.angle)
			const d = sheet.depth * shadowDepth
			const cos = Math.cos(sheet.angle)
			const sin = Math.sin(sheet.angle)
			const [sx, sy] = sheet.shadow
			const offset = (1.5 + d * 4) * device
			ctx.save()
			ctx.shadowColor = rgbaString(shade, Math.min(230, 80 + d * 70))
			ctx.shadowBlur = (5 + d * 16) * device
			ctx.shadowOffsetX = (sx * cos - sy * sin) * offset
			ctx.shadowOffsetY = (sx * sin + sy * cos) * offset
			ctx.fillStyle = rgbaString(sheet.color)
			trace(sheet)
			ctx.fill()
			ctx.restore()
			if (pattern) {
				ctx.save()
				ctx.globalCompositeOperation = "overlay"
				ctx.globalAlpha = 0.16
				ctx.fillStyle = pattern
				trace(sheet)
				ctx.fill()
				ctx.restore()
			}
			// Light caught by the cut edges
			ctx.strokeStyle = rgbaString(
				mixRgb(sheet.color, [255, 255, 255], 0.5),
				90,
			)
			ctx.lineWidth = 1.2
			ctx.beginPath()
			for (let i = 0; i < sheet.edge.length; i++) {
				const [x, y] = sheet.edge[i]
				ctx.lineTo(x, sheet.closedEdge ? y : y + 1)
			}
			if (sheet.closedEdge) ctx.closePath()
			ctx.stroke()
		}

		queue = [
			() => {
				ctx.setTransform(base)
				ctx.fillStyle = rgbaString(back)
				ctx.fillRect(0, 0, w, h)
				if (pattern) {
					ctx.save()
					ctx.globalCompositeOperation = "overlay"
					ctx.globalAlpha = 0.16
					ctx.fillStyle = pattern
					ctx.fillRect(0, 0, w, h)
					ctx.restore()
				}
			},
			...sheets.map((sheet) => () => drawSheet(sheet)),
		]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_paperhills",
	})
}

new p5(sketch)
