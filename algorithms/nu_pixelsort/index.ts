import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import { paletteToRgb, type Rgb } from "../../helpers/paletteGradient.ts"

// Glitch pixel sorting. A source picture is first painted from the palette: domain-warped
// noise mapped to a palette ramp, soft overlapping shapes, stripes, concentric rings or hard
// geometric blocks, with a little grain. The pixels are then cut into lines (rows, columns, a
// slanted or waving direction, rays from a centre or circles around it) and each line into
// spans: runs whose brightness falls inside a band, runs inside a noise mask, or runs of
// random length, all limited to a region (the whole picture, bands, a blob, discs or a half).
// Each span is sorted by brightness, hue or saturation, ascending or descending. One or two
// passes, one per frame, on a typed array blitted with ImageData.

type SortKey = "brightness" | "hue" | "saturation"
type Direction = "rows" | "columns" | "angle" | "wave" | "radial" | "circular"
type Lines = { order: Int32Array; starts: Int32Array; flip: boolean }

// Small seeded generator for the per-pixel and per-span draws
const mulberry32 = (start: number): (() => number) => {
	let a = start | 0
	return (): number => {
		a = (a + 0x6d2b79f5) | 0
		let t = Math.imul(a ^ (a >>> 15), 1 | a)
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296
	}
}

const pack = (c: Rgb): number =>
	(0xff000000 |
		(Math.max(0, Math.min(255, c[2] | 0)) << 16) |
		(Math.max(0, Math.min(255, c[1] | 0)) << 8) |
		Math.max(0, Math.min(255, c[0] | 0))) >>>
	0

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
	a[0] + (b[0] - a[0]) * t,
	a[1] + (b[1] - a[1]) * t,
	a[2] + (b[2] - a[2]) * t,
]

const luminance = (c: Rgb): number => c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114

// Color at v (0 to 1) along a ramp through the colors
const ramp = (cols: readonly Rgb[], v: number): Rgb => {
	const n = cols.length
	if (n === 1) return cols[0]
	const t = Math.max(0, Math.min(0.99999, v)) * (n - 1)
	const i = Math.floor(t)
	return mix(cols[i], cols[i + 1], t - i)
}

const css = (c: Rgb, a = 1): string =>
	`rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D
	let work: HTMLCanvasElement
	let workContext: CanvasRenderingContext2D
	let image: ImageData
	let pix: Uint32Array
	let W = 0
	let H = 0
	let unit = 1
	let stage = 0
	let passes = 1
	let palette: Rgb[] = []
	let rng: () => number = Math.random
	let usedDirections: Direction[] = []
	let forceRandom = false
	let extraPass = false

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		context = p.drawingContext as CanvasRenderingContext2D
		context.canvas.dataset.done = "false"
		work = document.createElement("canvas")
		const wc = work.getContext("2d", { willReadFrequently: true })
		if (!wc) throw new Error("No 2D context")
		workContext = wc
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const pick = <T>(items: readonly T[]): T =>
		items[Math.floor(p.random(items.length))]

	const weighted = <T>(items: readonly [T, number][]): T => {
		const total = items.reduce((s, [, w]) => s + w, 0)
		let r = p.random(total)
		for (const [item, w] of items) {
			r -= w
			if (r <= 0) return item
		}
		return items[items.length - 1][0]
	}

	// ---- Source pictures ----

	// Bands of random widths along a coordinate t (0 to length), as a lookup table of packed
	// colors: some thin, some wide, each a palette color, sometimes fading into the next one
	const bandTable = (length: number): Uint32Array => {
		const table = new Uint32Array(Math.ceil(length) + 2)
		const soft = p.random(1) < 0.45
		const exponent = p.random(0.5, 3)
		const thin = p.random(2, 6) * unit
		const wide = p.random(40, 260) * unit
		const skew = p.random(1.5, 4)
		let t = 0
		let ci = Math.floor(p.random(palette.length))
		while (t < table.length) {
			const width = thin + (wide - thin) * p.random(1) ** skew
			let next = Math.floor(p.random(palette.length))
			if (next === ci) next = (next + 1) % palette.length
			const a = palette[ci]
			const b = palette[next]
			const end = Math.min(table.length, t + width)
			for (let k = Math.floor(t); k < end; k++) {
				const f = (k - t) / width
				table[k] = pack(soft ? mix(a, b, f ** exponent) : a)
			}
			t += width
			ci = next
		}
		return table
	}

	const warpSource = (): void => {
		const f = p.random(0.0008, 0.005) / unit
		const warp = p.random(1) < 0.25 ? 0 : p.random(0.4, 2.2)
		const octave = p.random(0, 0.6)
		const o = Array.from({ length: 6 }, () => p.random(1000))
		const banded = p.random(1) < 0.4
		const cols = banded ? p.shuffle([...palette]) : sortedPalette()
		const cycles = p.random(1.5, 5)
		const sharp = p.random(1, 8)
		const contrast = p.random(1, 2.2)
		const table = new Uint32Array(1024)
		for (let k = 0; k < 1024; k++) {
			const v = k / 1023
			if (banded) {
				const t = v * cycles * cols.length
				const i = Math.floor(t)
				const fr = (t - i) ** sharp
				table[k] = pack(
					mix(cols[i % cols.length], cols[(i + 1) % cols.length], fr),
				)
			} else {
				table[k] = pack(ramp(cols, v))
			}
		}
		for (let y = 0; y < H; y++) {
			for (let x = 0; x < W; x++) {
				const nx = x * f
				const ny = y * f
				const wx = warp ? simplexNoise(nx + o[0], ny + o[1]) * warp : 0
				const wy = warp ? simplexNoise(nx + o[2], ny + o[3]) * warp : 0
				let v = simplexNoise(nx + wx + o[4], ny + wy + o[5])
				if (octave > 0) {
					v += simplexNoise(nx * 3.1 + o[1], ny * 3.1 + o[0]) * octave
					v /= 1 + octave
				}
				v = Math.max(0, Math.min(1, v * contrast * 0.5 + 0.5))
				pix[y * W + x] = table[Math.floor(v * 1023)]
			}
		}
	}

	const stripeSource = (): void => {
		const angle = p.random(1) < 0.5 ? pick([0, Math.PI / 2]) : p.random(Math.PI)
		const ca = Math.cos(angle)
		const sa = Math.sin(angle)
		const amp = p.random(1) < 0.5 ? 0 : p.random(6, 90) * unit
		const f = p.random(0.001, 0.006) / unit
		const o = p.random(1000)
		const diag = Math.hypot(W, H)
		const table = bandTable(diag + 2 * amp)
		const shift = diag / 2 + amp
		for (let y = 0; y < H; y++) {
			for (let x = 0; x < W; x++) {
				let t = (x - W / 2) * ca + (y - H / 2) * sa + shift
				if (amp) t += simplexNoise(x * f + o, y * f) * amp
				pix[y * W + x] = table[Math.max(0, Math.floor(t))]
			}
		}
	}

	const ringSource = (): void => {
		const count = p.random(1) < 0.55 ? 1 : Math.floor(p.random(2, 4))
		const centers: [number, number][] = []
		for (let i = 0; i < count; i++) {
			centers.push([p.random(-0.2, 1.2) * W, p.random(-0.2, 1.2) * H])
		}
		const combine = p.random(1) < 0.5 ? "min" : "sum"
		const amp = p.random(1) < 0.4 ? 0 : p.random(4, 50) * unit
		const f = p.random(0.001, 0.005) / unit
		const o = p.random(1000)
		const diag = Math.hypot(W, H)
		const table = bandTable(diag * 1.6 * count + amp * 2)
		const last = table.length - 1
		for (let y = 0; y < H; y++) {
			for (let x = 0; x < W; x++) {
				let t = combine === "min" ? Number.POSITIVE_INFINITY : 0
				for (const [cx, cy] of centers) {
					const d = Math.hypot(x - cx, y - cy)
					t = combine === "min" ? Math.min(t, d) : t + d
				}
				if (combine === "sum") t -= (count - 1) * diag * 0.3
				if (amp) t += (simplexNoise(x * f + o, y * f) + 1) * amp
				pix[y * W + x] = table[Math.max(0, Math.min(last, Math.floor(t)))]
			}
		}
	}

	const gradientBetween = (
		x0: number,
		y0: number,
		x1: number,
		y1: number,
		a: Rgb,
		b: Rgb,
	): CanvasGradient => {
		const g = workContext.createLinearGradient(x0, y0, x1, y1)
		g.addColorStop(0, css(a))
		g.addColorStop(1, css(b))
		return g
	}

	const softSource = (): void => {
		const c = workContext
		c.setTransform(1, 0, 0, 1, 0, 0)
		const a = p.random(p.TWO_PI)
		const r = Math.hypot(W, H) / 2
		// Two different colors for the ground gradient
		const first = Math.floor(p.random(palette.length))
		const second =
			(first + 1 + Math.floor(p.random(palette.length - 1))) % palette.length
		c.fillStyle = gradientBetween(
			W / 2 - Math.cos(a) * r,
			H / 2 - Math.sin(a) * r,
			W / 2 + Math.cos(a) * r,
			H / 2 + Math.sin(a) * r,
			palette[first],
			palette[second],
		)
		c.fillRect(0, 0, W, H)
		const count = Math.floor(p.random(6, 18))
		for (let i = 0; i < count; i++) {
			const col = pick(palette)
			const x = p.random(-0.1, 1.1) * W
			const y = p.random(-0.1, 1.1) * H
			const size = p.random(60, 480) * unit
			c.globalAlpha = p.random(0.5, 1)
			const kind = p.random(1)
			if (kind < 0.5) {
				const g = c.createRadialGradient(x, y, 0, x, y, size)
				g.addColorStop(0, css(col))
				g.addColorStop(p.random(0.1, 0.7), css(col, 0.8))
				g.addColorStop(1, css(col, 0))
				c.fillStyle = g
				c.fillRect(x - size, y - size, size * 2, size * 2)
			} else {
				c.filter = `blur(${p.random(6, 50) * unit}px)`
				c.fillStyle = css(col)
				c.save()
				c.translate(x, y)
				c.rotate(p.random(p.TWO_PI))
				c.beginPath()
				if (kind < 0.8) {
					c.ellipse(0, 0, size, size * p.random(0.15, 1), 0, 0, p.TWO_PI)
				} else {
					c.rect(-size * 1.5, -size * 0.12, size * 3, size * 0.24)
				}
				c.fill()
				c.restore()
				c.filter = "none"
			}
		}
		c.globalAlpha = 1
		pix.set(new Uint32Array(c.getImageData(0, 0, W, H).data.buffer))
	}

	const blockSource = (): void => {
		const c = workContext
		c.setTransform(1, 0, 0, 1, 0, 0)
		c.filter = "none"
		c.globalAlpha = 1
		c.fillStyle = css(pick(palette))
		c.fillRect(0, 0, W, H)
		const tilt = p.random(1) < 0.5 ? 0 : p.random(-0.6, 0.6)
		const count = Math.floor(p.random(3, 12))
		for (let i = 0; i < count; i++) {
			const x = p.random(-0.1, 1) * W
			const y = p.random(-0.1, 1) * H
			const w = p.random(0.05, 0.6) * W
			const h = p.random(0.05, 0.6) * H
			const a = pick(palette)
			const b = pick(palette)
			c.save()
			c.translate(x + w / 2, y + h / 2)
			c.rotate(tilt + (p.random(1) < 0.2 ? p.random(-0.4, 0.4) : 0))
			c.fillStyle =
				p.random(1) < 0.6
					? gradientBetween(-w / 2, -h / 2, w / 2, h / 2, a, b)
					: css(a)
			c.beginPath()
			const kind = p.random(1)
			if (kind < 0.65) c.rect(-w / 2, -h / 2, w, h)
			else if (kind < 0.85) c.arc(0, 0, Math.min(w, h) / 2, 0, p.TWO_PI)
			else {
				c.moveTo(-w / 2, h / 2)
				c.lineTo(w / 2, h / 2)
				c.lineTo(p.random(-w / 2, w / 2), -h / 2)
				c.closePath()
			}
			c.fill()
			c.restore()
		}
		pix.set(new Uint32Array(c.getImageData(0, 0, W, H).data.buffer))
	}

	const sortedPalette = (): Rgb[] =>
		[...palette].sort((a, b) => luminance(a) - luminance(b))

	// Grain, so flat areas sort into fine gradients
	const addGrain = (amount: number, chroma: boolean): void => {
		for (let i = 0; i < pix.length; i++) {
			const v = pix[i]
			const g = (rng() - 0.5) * amount
			const gr = chroma ? (rng() - 0.5) * amount : g
			const gb = chroma ? (rng() - 0.5) * amount : g
			const r = Math.max(0, Math.min(255, (v & 0xff) + gr))
			const gg = Math.max(0, Math.min(255, ((v >>> 8) & 0xff) + g))
			const b = Math.max(0, Math.min(255, ((v >>> 16) & 0xff) + gb))
			pix[i] = (0xff000000 | (b << 16) | (gg << 8) | r) >>> 0
		}
	}

	// ---- Lines ----

	// Straight or waving lines at an angle: each pixel belongs to exactly one line, since the
	// offset of a line depends only on the position along the main axis
	const linearLines = (angle: number, waveAmp: number): Lines => {
		const ca = Math.cos(angle)
		const sa = Math.sin(angle)
		const shallow = Math.abs(ca) >= Math.abs(sa)
		const along = shallow ? W : H
		const across = shallow ? H : W
		const slope = shallow ? sa / ca : ca / sa
		const waveF = (p.random(0.004, 0.02) / unit) * p.TWO_PI
		const phase = p.random(p.TWO_PI)
		const off = new Int32Array(along)
		let minOff = 0
		let maxOff = 0
		for (let i = 0; i < along; i++) {
			off[i] = Math.round(i * slope + waveAmp * Math.sin(i * waveF + phase))
			minOff = Math.min(minOff, off[i])
			maxOff = Math.max(maxOff, off[i])
		}
		const kMin = -maxOff
		const count = across - 1 - minOff - kMin + 1
		const starts = new Int32Array(count + 1)
		for (let i = 0; i < along; i++) {
			for (let j = 0; j < across; j++) starts[j - off[i] - kMin + 1]++
		}
		for (let k = 0; k < count; k++) starts[k + 1] += starts[k]
		const cursor = starts.slice(0, count)
		const order = new Int32Array(W * H)
		for (let i = 0; i < along; i++) {
			for (let j = 0; j < across; j++) {
				const k = j - off[i] - kMin
				order[cursor[k]++] = shallow ? j * W + i : i * W + j
			}
		}
		return { order, starts, flip: shallow ? ca < 0 : sa < 0 }
	}

	// Lines grouped by a primary bin and ordered by a secondary value, through one sort of
	// packed keys: primary below 2^15, secondary below 2^16, pixel index below 2^22
	const binnedLines = (primary: Int32Array, secondary: Int32Array): Lines => {
		const n = W * H
		const keys = new Float64Array(n)
		const idxBits = 2 ** 22
		for (let i = 0; i < n; i++) {
			keys[i] = (primary[i] * 65536 + secondary[i]) * idxBits + i
		}
		keys.sort()
		const order = new Int32Array(n)
		const starts: number[] = [0]
		let prev = -1
		for (let i = 0; i < n; i++) {
			const k = keys[i]
			const idx = k % idxBits
			order[i] = idx
			const bin = Math.floor(k / idxBits / 65536)
			if (i > 0 && bin !== prev) starts.push(i)
			prev = bin
		}
		starts.push(n)
		return { order, starts: Int32Array.from(starts), flip: false }
	}

	const radialLines = (circular: boolean): Lines => {
		const cx =
			p.random(1) < 0.6 ? p.random(0.2, 0.8) * W : p.random(-0.3, 1.3) * W
		const cy =
			p.random(1) < 0.6 ? p.random(0.2, 0.8) * H : p.random(-0.3, 1.3) * H
		const rMax = Math.max(
			Math.hypot(cx, cy),
			Math.hypot(W - cx, cy),
			Math.hypot(cx, H - cy),
			Math.hypot(W - cx, H - cy),
		)
		const bins = Math.min(32000, Math.ceil(p.TWO_PI * rMax))
		const turn = p.random(1)
		const primary = new Int32Array(W * H)
		const secondary = new Int32Array(W * H)
		for (let y = 0; y < H; y++) {
			for (let x = 0; x < W; x++) {
				const i = y * W + x
				const d = Math.hypot(x - cx, y - cy)
				const a =
					((Math.atan2(y - cy, x - cx) / p.TWO_PI + 1 + turn) % 1) * 0.99999
				if (circular) {
					primary[i] = Math.min(32767, Math.floor(d))
					secondary[i] = Math.floor(a * 65535)
				} else {
					primary[i] = Math.floor(a * bins)
					secondary[i] = Math.min(65535, Math.floor(d * 4))
				}
			}
		}
		return binnedLines(primary, secondary)
	}

	const makeLines = (direction: Direction): Lines => {
		if (direction === "rows")
			return linearLines(p.random(1) < 0.5 ? 0 : Math.PI, 0)
		if (direction === "columns")
			return linearLines(p.random(1) < 0.5 ? Math.PI / 2 : -Math.PI / 2, 0)
		if (direction === "angle") return linearLines(p.random(p.TWO_PI), 0)
		if (direction === "wave") {
			const base =
				p.random(1) < 0.6 ? pick([0, Math.PI / 2]) : p.random(p.TWO_PI)
			return linearLines(base, p.random(8, 120) * unit)
		}
		return radialLines(direction === "circular")
	}

	// ---- Sort keys and masks ----

	const computeKeys = (key: SortKey): Uint8Array => {
		const keys = new Uint8Array(W * H)
		for (let i = 0; i < pix.length; i++) {
			const v = pix[i]
			const r = v & 0xff
			const g = (v >>> 8) & 0xff
			const b = (v >>> 16) & 0xff
			if (key === "brightness") {
				keys[i] = (r * 77 + g * 150 + b * 29) >> 8
			} else {
				const max = Math.max(r, g, b)
				const min = Math.min(r, g, b)
				const delta = max - min
				if (key === "saturation") {
					keys[i] = max === 0 ? 0 : Math.floor((delta / max) * 255)
				} else {
					let h = 0
					if (delta > 0) {
						if (max === r) h = ((g - b) / delta + 6) % 6
						else if (max === g) h = (b - r) / delta + 2
						else h = (r - g) / delta + 4
					}
					keys[i] = Math.floor((h / 6) * 255)
				}
			}
		}
		return keys
	}

	// Value at a fraction of the brightness histogram
	const percentile = (brightness: Uint8Array, fraction: number): number => {
		const histogram = new Int32Array(256)
		for (let i = 0; i < brightness.length; i++) histogram[brightness[i]]++
		const target = fraction * brightness.length
		let sum = 0
		for (let v = 0; v < 256; v++) {
			sum += histogram[v]
			if (sum >= target) return v
		}
		return 255
	}

	// Where the pass may sort: a region (all, bands, a blob, discs, a half plane)
	const regionMask = (big: boolean): Uint8Array => {
		const mask = new Uint8Array(W * H)
		const kind = big
			? weighted<string>([
					["all", 5],
					["bands", 2.5],
					["blob", 1.5],
					["discs", 1],
					["half", 1],
				])
			: weighted<string>([
					["bands", 3],
					["blob", 2],
					["discs", 2],
					["half", 1],
				])
		if (kind === "all") return mask.fill(1)
		const a = p.random(1) < 0.6 ? pick([0, Math.PI / 2]) : p.random(Math.PI)
		const ca = Math.cos(a)
		const sa = Math.sin(a)
		const diag = Math.hypot(W, H)
		const bands: [number, number][] = []
		const bandCount = Math.floor(p.random(1, 5))
		for (let i = 0; i < bandCount; i++) {
			bands.push([p.random(-0.45, 0.45) * diag, p.random(0.03, 0.3) * diag])
		}
		const f = p.random(0.0008, 0.003) / unit
		const o = p.random(1000)
		const t = p.random(-0.2, 0.3)
		const discs: [number, number, number][] = []
		const discCount = Math.floor(p.random(1, 4))
		for (let i = 0; i < discCount; i++) {
			discs.push([p.random(W), p.random(H), p.random(0.15, 0.55) * H])
		}
		const cut = p.random(-0.25, 0.25) * diag
		for (let y = 0; y < H; y++) {
			for (let x = 0; x < W; x++) {
				const u = (x - W / 2) * ca + (y - H / 2) * sa
				let inside = false
				if (kind === "bands") {
					for (const [c, w] of bands) if (Math.abs(u - c) < w / 2) inside = true
				} else if (kind === "blob") {
					inside = simplexNoise(x * f + o, y * f) > t
				} else if (kind === "discs") {
					for (const [dx, dy, r] of discs) {
						if ((x - dx) ** 2 + (y - dy) ** 2 < r * r) inside = true
					}
				} else {
					inside = u > cut
				}
				mask[y * W + x] = inside ? 1 : 0
			}
		}
		return mask
	}

	// ---- One pass ----

	// Sorts one pass and returns the fraction of pixels whose brightness it changed visibly
	const sortPass = (first: boolean, forceRandom: boolean): number => {
		let direction = weighted<Direction>([
			["rows", 3],
			["columns", 3],
			["angle", 1.6],
			["wave", 1.2],
			["radial", 1.2],
			["circular", 0.8],
		])
		while (usedDirections.includes(direction)) {
			direction = pick<Direction>([
				"rows",
				"columns",
				"angle",
				"wave",
				"radial",
			])
		}
		usedDirections.push(direction)
		const key = weighted<SortKey>([
			["brightness", 6],
			["hue", 2],
			["saturation", 1.5],
		])
		const criterion = forceRandom
			? "random"
			: weighted<string>([
					["threshold", 5],
					["noise", 2],
					["random", 2.5],
				])
		const region = regionMask(first || forceRandom)
		const brightness = computeKeys("brightness")
		const keys = key === "brightness" ? brightness : computeKeys(key)
		const mask = region
		if (criterion === "threshold") {
			const lowF = p.random(0, 0.45)
			const highF = Math.min(1, lowF + p.random(0.35, 0.95))
			const lo = percentile(brightness, lowF)
			const hi = percentile(brightness, highF)
			const invert = p.random(1) < 0.15
			for (let i = 0; i < mask.length; i++) {
				const inside = brightness[i] >= lo && brightness[i] <= hi
				if (inside === invert) mask[i] = 0
			}
		} else if (criterion === "noise") {
			const f = p.random(0.001, 0.012) / unit
			const o = p.random(1000)
			const ridged = p.random(1) < 0.4
			const t = ridged ? p.random(0.08, 0.35) : p.random(-0.3, 0.3)
			for (let y = 0; y < H; y++) {
				for (let x = 0; x < W; x++) {
					const n = simplexNoise(x * f + o, y * f)
					const inside = ridged ? Math.abs(n) < t : n > t
					if (!inside) mask[y * W + x] = 0
				}
			}
		}
		const capped = criterion === "random" || p.random(1) < 0.25
		const meanLength = p.random(1) ** 1.5 * 800 * unit + 30 * unit
		const nextLength = (): number =>
			capped ? Math.max(2, meanLength * (0.15 + rng() * 1.7)) : Infinity
		const skip = p.random(1) < 0.6 ? 0 : p.random(0.1, 0.55)
		const lines = makeLines(direction)
		const descending = p.random(1) < 0.5 !== lines.flip
		const { order, starts } = lines
		const tmp = new Uint32Array(Math.max(W, H) * 4 + 16)
		let changed = 0

		const flush = (a: number, b: number): void => {
			const n = b - a
			if (n < 2 || (skip && rng() < skip)) return
			for (let j = 0; j < n; j++) {
				const idx = order[a + j]
				tmp[j] = ((keys[idx] << 24) | (pix[idx] & 0xffffff)) >>> 0
			}
			const view = tmp.subarray(0, n)
			view.sort()
			for (let j = 0; j < n; j++) {
				const v =
					(0xff000000 | (view[descending ? n - 1 - j : j] & 0xffffff)) >>> 0
				const idx = order[a + j]
				const lum =
					((v & 0xff) * 77 +
						((v >>> 8) & 0xff) * 150 +
						((v >>> 16) & 0xff) * 29) >>
					8
				if (Math.abs(lum - brightness[idx]) > 20) changed++
				pix[idx] = v
			}
		}

		for (let l = 0; l + 1 < starts.length; l++) {
			const a = starts[l]
			const b = starts[l + 1]
			let run = -1
			let limit = Infinity
			for (let i = a; i < b; i++) {
				if (mask[order[i]]) {
					if (run < 0) {
						run = i
						limit = nextLength()
					} else if (i - run >= limit || i - run >= tmp.length) {
						flush(run, i)
						run = i
						limit = nextLength()
					}
				} else if (run >= 0) {
					flush(run, i)
					run = -1
				}
			}
			if (run >= 0) flush(run, b)
		}
		return changed / pix.length
	}

	const show = (): void => {
		workContext.putImageData(image, 0, 0)
		context.save()
		context.imageSmoothingEnabled = false
		context.drawImage(work, 0, 0, p.width, p.height)
		context.restore()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		rng = mulberry32(Math.floor(p.random(2 ** 31)))
		// Work at canvas size, scaled down for very large windows
		const scale = Math.min(1, Math.sqrt(2.4e6 / (p.width * p.height)))
		W = Math.max(1, Math.floor(p.width * scale))
		H = Math.max(1, Math.floor(p.height * scale))
		unit = H / 960
		work.width = W
		work.height = H
		image = workContext.createImageData(W, H)
		pix = new Uint32Array(image.data.buffer)
		palette = paletteToRgb(p, colors)
		if (palette.length === 0)
			palette = [
				[0, 0, 0],
				[255, 255, 255],
			]
		if (palette.length === 1)
			palette.push(mix(palette[0], [255, 255, 255], 0.7))
		passes = p.random(1) < 0.38 ? 2 : 1
		usedDirections = []
		forceRandom = false
		extraPass = false
		stage = 0
		context.canvas.dataset.done = "false"
		p.loop()
	}

	p.draw = (): void => {
		if (!pix) return
		if (stage === 0) {
			const source = weighted<() => void>([
				[warpSource, 3],
				[softSource, 2],
				[stripeSource, 2],
				[ringSource, 1.6],
				[blockSource, 1.8],
			])
			source()
			const grain =
				p.random(1) < 0.15 && source !== blockSource ? 0 : p.random(6, 34)
			if (grain) addGrain(grain, p.random(1) < 0.3)
		} else {
			// A pass that barely shows calls for one more, of random lengths
			const change = sortPass(stage === 1, forceRandom)
			forceRandom = change < 0.15 && !extraPass && stage === passes
			if (forceRandom) {
				extraPass = true
				passes++
			}
		}
		show()
		stage++
		if (stage > passes) {
			p.noLoop()
			context.canvas.dataset.done = "true"
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_pixelsort",
	})
}

new p5(sketch)
