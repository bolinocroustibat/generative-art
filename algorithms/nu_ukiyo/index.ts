import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import {
	mixRgb,
	type Rgb,
	rgbaString,
	toRgb,
} from "../../helpers/rgbPalette.ts"

// A landscape in the manner of Japanese woodblock prints, which now and then drifts into
// abstraction. Most prints stack a few flat hills with irregular crests from a horizon to
// the bottom, each darkened in a bokashi band along its edge that fades into it; rows of
// little trees may stand on some crests, tapered bands of mist (sometimes curling) cross
// the hills, a red sun hangs in a sky shaded from the top, and a snowy peak, a few birds
// or a twisted pine with clumped foliage leaning in from one side may appear. About a
// quarter of the prints turn abstract: the block may tilt, turn sideways or upside down,
// and its shapes take other contours (sharp-crested waves, straight lines, domes,
// terraces, single swells), fade out, keep only their edge band, hang from the top or
// float as strips, around a disc of any size. Ink outlines print out of register over the
// colors, and the paper shows its grain, fibers and the wood's streaks. Drawn in a space
// 960 units high.

type Kind = "hill" | "wave" | "line" | "dome" | "step" | "swell"
type Contour = (x: number) => number

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		context = p.drawingContext as CanvasRenderingContext2D
		context.canvas.dataset.done = "false"
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11
	const saturation = (c: Rgb): number =>
		(Math.max(...c) - Math.min(...c)) / (Math.max(...c) + 1)
	const hue = (c: Rgb): number => {
		const [r, g, b] = c
		const max = Math.max(r, g, b)
		const min = Math.min(r, g, b)
		if (max === min) return 0
		let hh = 0
		if (max === r) hh = ((g - b) / (max - min)) % 6
		else if (max === g) hh = (b - r) / (max - min) + 2
		else hh = (r - g) / (max - min) + 4
		return (hh * 60 + 360) % 360
	}
	const hueCloseness = (c: Rgb, target: number): number => {
		const d = Math.abs(((hue(c) - target + 540) % 360) - 180)
		return 1 - d / 180
	}
	const best = (rgb: Rgb[], score: (c: Rgb) => number): Rgb =>
		[...rgb].sort((a, b) => score(b) - score(a))[0]

	const pickWeighted = <T>(items: [T, number][]): T => {
		const total = items.reduce((s, [, wt]) => s + wt, 0)
		let r = p.random(total)
		for (const [item, wt] of items) {
			r -= wt
			if (r <= 0) return item
		}
		return items[items.length - 1][0]
	}

	const generate = (): void => {
		const ctx = context
		ctx.canvas.dataset.done = "false"
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const unit = p.height / 960
		const w = p.width / unit
		const h = 960

		// Color roles
		let rgb = toRgb(p, colors).sort((a, b) => luminance(b) - luminance(a))
		if (rgb.length < 3)
			rgb = [mixRgb(rgb[0], [245, 235, 215], 0.7), ...rgb, [35, 30, 28]]
		let paper = mixRgb(rgb[0], [242, 232, 213], 0.4)
		if (luminance(paper) < 170) paper = mixRgb(paper, [242, 232, 213], 0.7)
		const ink = mixRgb(rgb[rgb.length - 1], [30, 26, 24], 0.4)
		const middle = rgb.length > 3 ? rgb.slice(1, -1) : rgb.slice(1)
		const red = best(middle, (c) => hueCloseness(c, 5) * 1.3 + saturation(c))
		let inks = middle.filter((c) => c !== red)
		if (inks.length === 0) inks = [rgb[rgb.length - 1]]
		p.shuffle(inks, true)
		const monochrome = p.random() < 0.2
		const layerInks = monochrome
			? [inks[0]]
			: inks.slice(0, p.floor(p.random(2, Math.min(4, inks.length) + 1)))
		const green = best(
			middle,
			(c) => hueCloseness(c, 110) * 1.3 + saturation(c) * 0.3,
		)
		const ochre = best(rgb, (c) => hueCloseness(c, 40) + luminance(c) / 500)
		const skyInk = p.random() < 0.7 ? layerInks[0] : p.random(inks)
		const mistColor = mixRgb(
			paper,
			p.random() < 0.25 ? red : [255, 255, 255],
			p.random(0.05, 0.2),
		)

		// How literal the print is: 0 reads as a landscape, 1 as bands and shapes. Most
		// prints are landscapes; about a quarter drift into abstraction.
		const abstraction = p.random() < 0.75 ? p.random(0, 0.4) : p.random(0.45, 1)
		const landscape = abstraction < 0.45

		// The block's orientation on the sheet: abstract prints may turn
		const angle = landscape
			? 0
			: pickWeighted<number>([
					[0, 3],
					[p.radians(p.random(-28, 28)), 2.5],
					[(p.random() < 0.5 ? -1 : 1) * p.HALF_PI, 1.5 + abstraction],
					[p.PI, 0.6 * abstraction],
				])
		const ca = Math.abs(Math.cos(angle))
		const sa = Math.abs(Math.sin(angle))
		const W = w * ca + h * sa
		const H = w * sa + h * ca

		ctx.save()
		ctx.scale(unit, unit)
		ctx.lineJoin = "round"
		ctx.lineCap = "round"
		ctx.fillStyle = rgbaString(paper)
		ctx.fillRect(0, 0, w, h)
		ctx.translate(w / 2, h / 2)
		ctx.rotate(angle)
		ctx.translate(-W / 2, -H / 2)

		// One misregistration for the whole key block, plus a little per line
		const regX = p.random(-3, 3)
		const regY = p.random(-3, 3)
		const outlines = p.random() < 0.85
		const outlineWeight = p.random(0.8, 1.8)
		const mis = (): [number, number] => [
			regX + p.random(-0.8, 0.8),
			regY + p.random(-0.8, 0.8),
		]

		// Sky bokashi from the top, and sometimes from the bottom
		if (p.random() < 0.75) {
			const depth = H * p.random(0.12, 0.6)
			const g = ctx.createLinearGradient(0, 0, 0, depth)
			g.addColorStop(0, rgbaString(skyInk, p.random(170, 245)))
			g.addColorStop(0.35, rgbaString(skyInk, 120))
			g.addColorStop(1, rgbaString(skyInk, 0))
			ctx.fillStyle = g
			ctx.fillRect(-10, -10, W + 20, depth + 10)
		}
		if (p.random() < 0.25) {
			const depth = H * p.random(0.1, 0.4)
			const c = p.random(inks)
			const g = ctx.createLinearGradient(0, H, 0, H - depth)
			g.addColorStop(0, rgbaString(c, 200))
			g.addColorStop(1, rgbaString(c, 0))
			ctx.fillStyle = g
			ctx.fillRect(-10, H - depth, W + 20, depth + 10)
		}
		// Streaks of the wood
		ctx.lineWidth = 1
		for (let i = 0; i < 260; i++) {
			const y0 = p.random(H)
			const x0 = p.random(-100, W)
			ctx.strokeStyle = rgbaString(
				p.random() < 0.5 ? skyInk : paper,
				p.random(8, 24),
			)
			ctx.beginPath()
			for (let x = x0; x < x0 + p.random(100, 500); x += 8)
				ctx.lineTo(x, y0 + simplexNoise(x * 0.004, y0 * 0.01) * 6)
			ctx.stroke()
		}

		// The stack of shapes
		const kinds: [Kind, number][] = [
			["hill", 0.3 + (1 - abstraction) * 6],
			["wave", 1.2],
			["line", landscape ? 0.2 : abstraction * 3],
			["dome", 0.3 + abstraction * 1.5],
			["step", abstraction * 1.2],
			["swell", 0.8],
		]
		const dominant = pickWeighted(kinds)
		const count = landscape
			? p.floor(p.random(3, 7))
			: pickWeighted<number>([
					[1, abstraction > 0.7 ? 1 : 0],
					[p.floor(p.random(2, 4)), 2],
					[p.floor(p.random(4, 7)), 3],
					[p.floor(p.random(7, 12)), 0.5 + abstraction * 1.5],
				])
		// Landscapes run from a horizon to the bottom; abstract stacks reach at least
		// the lower part of the sheet, so no print is left nearly empty
		const start = landscape ? H * p.random(0.35, 0.6) : H * p.random(0.08, 0.6)
		const end = landscape
			? H * p.random(0.88, 1)
			: Math.min(H * 1.05, Math.max(H * 0.72, start + H * p.random(0.15, 0.9)))
		const bases: number[] = []
		for (let i = 0; i < count; i++) bases.push(p.random(start, end))
		bases.sort((a, b) => a - b)
		const ampScale = landscape ? p.random(0.08, 0.22) : p.random(0.04, 0.4)
		const stripChance = !landscape && p.random() < 0.35 ? p.random(0.3, 0.9) : 0
		const hangChance =
			!landscape && p.random() < 0.3 * abstraction ? p.random(0.2, 0.6) : 0
		// Rows of little trees on some crests, on many landscapes
		const treeChance = landscape && p.random() < 0.6 ? p.random(0.4, 0.9) : 0
		const fadeFar = p.random() < 0.6
		const fillWeights: ["solid" | "fade" | "edge", number][] = [
			["solid", 3],
			["fade", 1 + abstraction * 2],
			["edge", 0.4 + abstraction * 1.5],
		]

		const makeContour = (kind: Kind, base: number, amp: number): Contour => {
			const off = p.random(1000)
			if (kind === "hill") {
				const det = p.random(0.0012, 0.004)
				const sharp = p.random(0.9, 1.7)
				const rough = p.random(0.3, 0.5)
				return (x) => {
					let n = 0
					let a = 1
					let f = det
					for (let o = 0; o < 5; o++) {
						n += simplexNoise(off + x * f, o * 7.3) * a
						a *= rough
						f *= 2.1
					}
					return base - (0.5 + 0.5 * Math.tanh(n * sharp)) * amp
				}
			}
			if (kind === "wave") {
				const period = W * p.random(0.15, 1.2)
				const phase = p.random(p.TWO_PI)
				const crest = p.random(1.5, 5)
				return (x) => {
					const s = 0.5 + 0.5 * Math.sin((x / period) * p.TWO_PI + phase)
					return base - s ** crest * amp + simplexNoise(off + x * 0.01, 1) * 3
				}
			}
			if (kind === "line") {
				const slope = landscape || p.random() < 0.6 ? 0 : p.random(-0.2, 0.2)
				return (x) => base - amp * 0.5 + (x - W / 2) * slope
			}
			if (kind === "dome") {
				const cx = W * p.random(-0.1, 1.1)
				const r = W * p.random(0.15, 0.8)
				const lift = amp * p.random(1, 3)
				return (x) => {
					const u = (x - cx) / r
					return base - lift * Math.sqrt(Math.max(0, 1 - u * u))
				}
			}
			if (kind === "step") {
				// Terraces: flat levels joined by short steep slopes
				const det = p.random(0.002, 0.006)
				const levels = p.floor(p.random(3, 7))
				return (x) => {
					const v = p.noise(off + x * det) * levels
					const f = v - Math.floor(v)
					const rise = Math.min(1, Math.max(0, (f - 0.8) / 0.2))
					const level = Math.floor(v) + rise * rise * (3 - 2 * rise)
					return base - (level / levels) * amp * 1.6
				}
			}
			const cx = W * p.random(0, 1)
			const sigma = W * p.random(0.08, 0.45)
			const lift = amp * p.random(1, 2.5)
			return (x) =>
				base -
				lift * Math.exp(-(((x - cx) / sigma) ** 2) / 2) +
				simplexNoise(off + x * 0.006, 2) * amp * 0.08
		}

		const ripples = (c: Rgb, top: number): void => {
			ctx.strokeStyle = rgbaString(mixRgb(c, ink, 0.45), 170)
			const scale = p.random(0.6, 2)
			let y = top - 20
			while (y < H + 40) {
				const v = Math.max(0, (y - top) / 300)
				const rw = (6 + v * 26) * scale
				ctx.lineWidth = 0.8 + v * 0.8
				for (let x = p.random(-rw, 0); x < W + rw; x += rw * p.random(1.6, 3)) {
					if (simplexNoise(x * 0.01, y * 0.03, 5) < -0.2) continue
					ctx.beginPath()
					ctx.arc(x, y + rw * 0.6, rw * 0.7, Math.PI * 1.15, Math.PI * 1.85)
					ctx.stroke()
				}
				y += (5 + v * 12) * scale
			}
		}

		const ops: (() => void)[] = []
		for (let l = 0; l < count; l++) {
			const t = count === 1 ? 1 : l / (count - 1)
			const base = bases[l]
			const kind = p.random() < 0.7 ? dominant : pickWeighted(kinds)
			const amp = H * ampScale * p.random(0.4, 1.6)
			const front = l === count - 1
			const hang = !front && p.random() < hangChance
			const dir = hang ? -1 : 1
			const strip = !hang && !front && p.random() < stripChance
			const thickness = p.random(45, 220)
			// The front shape is printed solid, which anchors the stack
			let fillMode = front ? "solid" : pickWeighted(fillWeights)
			// A solid shape reaching high up would cover most of the sheet
			if (fillMode === "solid" && !hang && base < H * 0.4 && p.random() < 0.6)
				fillMode = "fade"
			const inkColor = layerInks[(l + p.floor(p.random(2))) % layerInks.length]
			const strength = fadeFar
				? p.lerp(p.random(0.25, 0.5), 1, t)
				: p.random(0.35, 1)
			const color = mixRgb(paper, inkColor, strength)
			const edgeColor =
				p.random() < 0.75
					? mixRgb(color, ink, p.random(0.3, 0.65))
					: mixRgb(color, p.random(inks), 0.7)
			const edgeDepth = p.random(15, 130)
			const fadeLength = p.random(60, 420)
			const patterned = abstraction < 0.6 && p.random() < 0.12
			const trees =
				!hang && kind !== "line" && kind !== "dome" && p.random() < treeChance
			const contourOwn = makeContour(kind, base, amp)
			const contour: Contour = hang
				? (x) => base - (contourOwn(x) - base) * 0.6 - amp
				: contourOwn
			ops.push(() => {
				const xs: number[] = []
				for (let x = -20; x <= W + 20; x += 4) xs.push(x)
				const ys = xs.map(contour)
				const lower = ys.map((y) => y + thickness)
				const edgeY = dir > 0 ? Math.min(...ys) : Math.max(...ys)
				const shape = (): void => {
					ctx.beginPath()
					ctx.moveTo(xs[0], dir > 0 ? H + 40 : -40)
					for (let i = 0; i < xs.length; i++) ctx.lineTo(xs[i], ys[i])
					if (strip)
						for (let i = xs.length - 1; i >= 0; i--) ctx.lineTo(xs[i], lower[i])
					else ctx.lineTo(xs[xs.length - 1], dir > 0 ? H + 40 : -40)
					ctx.closePath()
				}
				ctx.save()
				shape()
				ctx.clip()
				if (fillMode === "solid") {
					ctx.fillStyle = rgbaString(color)
					ctx.fillRect(-40, -40, W + 80, H + 80)
				} else if (fillMode === "fade") {
					const g = ctx.createLinearGradient(
						0,
						edgeY,
						0,
						edgeY + dir * (fadeLength + amp),
					)
					g.addColorStop(0, rgbaString(color))
					g.addColorStop(1, rgbaString(color, 0))
					ctx.fillStyle = g
					ctx.fillRect(-40, -40, W + 80, H + 80)
				}
				if (patterned) ripples(color, edgeY)
				// The edge's band, fading into the shape: nested strokes centered on the
				// edge, widest first, so the band keeps its depth on steep slopes too
				const step = 3
				const strokes = Math.ceil(edgeDepth / step)
				const cover = fillMode === "edge" ? 0.92 : 0.8
				const alpha = 255 * (1 - (1 - cover) ** (1 / strokes))
				ctx.strokeStyle = rgbaString(edgeColor, alpha)
				for (let k = strokes; k > 0; k--) {
					ctx.lineWidth = k * step * 2
					ctx.beginPath()
					for (let i = 0; i < xs.length; i += 2) ctx.lineTo(xs[i], ys[i])
					ctx.stroke()
				}
				ctx.restore()
				if (outlines) {
					const [mx, my] = mis()
					ctx.strokeStyle = rgbaString(ink, 190)
					ctx.lineWidth = outlineWeight * p.lerp(0.8, 1.2, t)
					ctx.beginPath()
					for (let i = 0; i < xs.length; i++) ctx.lineTo(xs[i] + mx, ys[i] + my)
					ctx.stroke()
					if (strip) {
						ctx.beginPath()
						for (let i = 0; i < xs.length; i++)
							ctx.lineTo(xs[i] + mx, lower[i] + my)
						ctx.stroke()
					}
				}
				// Rows of small trees standing on the crest where a noise field is high
				if (trees) {
					const s = p.lerp(7, 22, t) * p.random(0.8, 1.2)
					const woodOff = p.random(1000)
					const treeInk = mixRgb(edgeColor, ink, 0.35)
					let x = p.random(-5, 5)
					while (x < W + 10) {
						if (p.noise(woodOff + x * 0.004) > 0.55) {
							const ts = s * p.random(0.7, 1.3)
							const y = contour(x) + ts * 0.15
							ctx.fillStyle = rgbaString(treeInk, 235)
							ctx.beginPath()
							ctx.ellipse(x, y - ts * 0.55, ts * 0.17, ts * 0.5, 0, 0, p.TWO_PI)
							ctx.fill()
							ctx.fillRect(x - 0.6, y - ts * 0.1, 1.2, ts * 0.25)
							x += ts * p.random(0.25, 0.5)
						} else x += s
					}
				}
			})
		}

		// Mist bands: long tapered strips with a gently wavy body, sometimes curling
		const mist = (): void => {
			const huge = p.random() < 0.12
			const height = huge ? p.random(110, 240) : p.random(30, 80)
			const y = landscape
				? p.random(start - H * 0.1, end) - height * 0.3
				: p.random(-0.05, 1.05) * H
			const pieces = p.floor(p.random(1, 4))
			const color =
				height > 50 && p.random() < 0.15
					? mixRgb(paper, p.random(inks), 0.3)
					: mistColor
			const curls = height > 36 && p.random() < 0.35
			for (let i = 0; i < pieces; i++) {
				const len = p.random(0.3, 1.1) * W
				// At least a third of each piece stays on the sheet
				const x0 = p.random(-len * 0.66, W - len * 0.34)
				const yy = y + p.random(-height, height) * 0.8
				const hh = height * p.random(0.7, 1.2)
				const taper = p.random(0.12, 0.3)
				const waveOff = p.random(1000)
				const band = (
					yc: number,
					l: number,
					xs0: number,
					ox: number,
					oy: number,
				): void => {
					const n = 48
					const top: [number, number][] = []
					const bottom: [number, number][] = []
					for (let k = 0; k <= n; k++) {
						const u = k / n
						const x = xs0 + u * l
						const e = Math.min(1, u / taper, (1 - u) / taper)
						const thick = Math.sin((e * Math.PI) / 2) ** 0.7
						const wave =
							simplexNoise(waveOff + x * 0.004, yc * 0.01) * hh * 0.25
						top.push([x + ox, yc - (hh / 2) * thick + wave + oy])
						bottom.push([x + ox, yc + (hh / 2) * thick * 0.7 + wave * 0.6 + oy])
					}
					ctx.moveTo(top[0][0], top[0][1])
					for (const [x, yv] of top) ctx.lineTo(x, yv)
					for (let k = bottom.length - 1; k >= 0; k--)
						ctx.lineTo(bottom[k][0], bottom[k][1])
					ctx.closePath()
				}
				const tier = p.random() < 0.5
				const l2 = len * p.random(0.3, 0.6)
				const x2 = x0 + p.random(0.15, 0.5) * len
				const fill = ctx.createLinearGradient(0, yy - hh * 1.1, 0, yy + hh / 2)
				fill.addColorStop(0, rgbaString(color, 250))
				fill.addColorStop(0.7, rgbaString(color, 240))
				fill.addColorStop(1, rgbaString(mixRgb(color, skyInk, 0.15), 215))
				ctx.fillStyle = fill
				ctx.beginPath()
				band(yy, len, x0, 0, 0)
				if (tier) band(yy - hh * 0.55, l2, x2, 0, 0)
				ctx.fill()
				const [mx, my] = mis()
				if (outlines) {
					ctx.strokeStyle = rgbaString(ink, 110)
					ctx.lineWidth = 1
					ctx.beginPath()
					band(yy, len, x0, mx, my)
					ctx.stroke()
				}
				if (!curls) continue
				let cursor = x0 + len * taper + hh
				while (cursor < x0 + len * (1 - taper) - hh) {
					const cx = cursor
					const cy =
						yy -
						hh * 0.5 +
						simplexNoise(waveOff + cx * 0.004, yy * 0.01) * hh * 0.25
					const r = hh * p.random(0.4, 0.75)
					cursor += r * p.random(1.5, 2.6)
					ctx.fillStyle = rgbaString(color, 245)
					ctx.beginPath()
					ctx.arc(cx, cy, r, 0, p.TWO_PI)
					ctx.fill()
					ctx.strokeStyle = rgbaString(ink, 130)
					ctx.lineWidth = 1.1
					ctx.beginPath()
					const sense = p.random() < 0.5 ? 1 : -1
					for (let k = 0; k <= 60; k++) {
						const v = k / 60
						const a = sense * v * 2.2 * p.TWO_PI
						const rr = r * (1 - v) * 0.92
						ctx.lineTo(cx + mx + Math.cos(a) * rr, cy + my + Math.sin(a) * rr)
					}
					ctx.stroke()
				}
			}
		}
		const mists = pickWeighted<number>([
			[0, 1.5],
			[1, 2],
			[p.floor(p.random(2, 4)), 2],
			[p.floor(p.random(4, 7)), 0.6],
		])
		for (let i = 0; i < mists; i++)
			ops.splice(p.floor(p.random(ops.length * 0.3, ops.length + 1)), 0, mist)

		// The disc, at any size and anywhere in the stack
		let discX = W / 2
		if (p.random() < 0.85) {
			const size = pickWeighted<number>([
				[p.random(22, 60), 4],
				[p.random(70, 160), 3],
				[p.random(200, 520), landscape ? 0.2 : 1 + abstraction * 2],
			])
			const dx = landscape ? W * p.random(0.1, 0.9) : W * p.random(-0.05, 1.05)
			const dy = landscape
				? p.random(H * 0.08, Math.max(H * 0.12, start * 0.8))
				: H * p.random(0.05, 0.75)
			discX = dx
			const style = pickWeighted<"red" | "paper" | "ink">([
				["red", 8],
				["paper", 1],
				["ink", 0.6 * abstraction],
			])
			const discColor =
				style === "red"
					? red
					: style === "paper"
						? mixRgb(paper, [255, 255, 255], 0.3)
						: ink
			const halo = p.random() < 0.3
			const ring = style === "paper" || p.random() < 0.25
			const disc = (): void => {
				if (halo) {
					const g = ctx.createRadialGradient(dx, dy, size, dx, dy, size * 2.6)
					g.addColorStop(0, rgbaString(discColor, 110))
					g.addColorStop(1, rgbaString(discColor, 0))
					ctx.fillStyle = g
					ctx.fillRect(dx - size * 3, dy - size * 3, size * 6, size * 6)
				}
				ctx.fillStyle = rgbaString(discColor)
				ctx.beginPath()
				ctx.arc(dx, dy, size, 0, p.TWO_PI)
				ctx.fill()
				if (ring && outlines) {
					const [mx, my] = mis()
					ctx.strokeStyle = rgbaString(ink, 180)
					ctx.lineWidth = outlineWeight
					ctx.beginPath()
					ctx.arc(dx + mx, dy + my, size, 0, p.TWO_PI)
					ctx.stroke()
				}
			}
			const at = landscape
				? 0
				: p.random() < 0.15
					? ops.length
					: p.floor(p.random(0, ops.length * 0.6))
			ops.splice(at, 0, disc)
		}

		// A distant snowy peak, only on the more literal prints
		if (landscape && p.random() < 0.3) {
			const px = W * p.random(0.2, 0.8)
			const foot = start + 20
			const top = foot - H * p.random(0.15, 0.35)
			const half = W * p.random(0.2, 0.45)
			const off = p.random(1000)
			const peak = (x: number): number => {
				const d = Math.max(0, 1 - Math.abs(x - px) / half) ** 1.4
				const n = simplexNoise(off + x * 0.008, 3) * 0.06
				return foot - (d + n * d) * (foot - top)
			}
			const body = mixRgb(skyInk, paper, 0.3)
			ops.unshift(() => {
				const shape = (): void => {
					ctx.beginPath()
					ctx.moveTo(px - half, foot + 40)
					for (let x = px - half; x <= px + half; x += 4) ctx.lineTo(x, peak(x))
					ctx.lineTo(px + half, foot + 40)
					ctx.closePath()
				}
				shape()
				const g = ctx.createLinearGradient(0, top, 0, foot)
				g.addColorStop(0, rgbaString(mixRgb(body, ink, 0.3)))
				g.addColorStop(1, rgbaString(body, 0))
				ctx.fillStyle = g
				ctx.fill()
				ctx.save()
				shape()
				ctx.clip()
				const snowLine = top + (foot - top) * p.random(0.2, 0.4)
				ctx.fillStyle = rgbaString(mixRgb(paper, [255, 255, 255], 0.3))
				ctx.beginPath()
				ctx.moveTo(px - half, top - 10)
				for (let x = px - half; x <= px + half; x += 6)
					ctx.lineTo(
						x,
						snowLine +
							Math.abs(Math.sin(x * 0.09)) * 18 +
							simplexNoise(x * 0.05, 9) * 8,
					)
				ctx.lineTo(px + half, top - 10)
				ctx.fill()
				ctx.restore()
				if (outlines) {
					const [mx, my] = mis()
					ctx.strokeStyle = rgbaString(ink, 190)
					ctx.lineWidth = outlineWeight
					ctx.beginPath()
					for (let x = px - half; x <= px + half; x += 4)
						ctx.lineTo(x + mx, peak(x) + my)
					ctx.stroke()
				}
			})
		}

		for (const op of ops) op()

		// The pine, leaning in from one side, on some landscapes
		const pine = (side: number): void => {
			const x0 = side < 0 ? W * p.random(0.04, 0.2) : W * p.random(0.8, 0.96)
			const height = H * p.random(0.6, 0.95)
			const lean = -side * p.random(0.1, 0.45)
			const wiggle = p.random(20, 60)
			const spine: [number, number, number][] = []
			for (let i = 0; i <= 40; i++) {
				const v = i / 40
				const x =
					x0 +
					lean * v * height +
					Math.sin(v * Math.PI * p.random(1.4, 1.6)) * wiggle * side
				spine.push([x, H + 20 - v * height, p.lerp(44, 9, v ** 0.75)])
			}
			const bark = mixRgb(ochre, ink, 0.55)
			const limb = (pts: [number, number, number][]): void => {
				const left: [number, number][] = []
				const right: [number, number][] = []
				for (let i = 0; i < pts.length; i++) {
					const a = pts[Math.max(0, i - 1)]
					const b = pts[Math.min(pts.length - 1, i + 1)]
					const dx = b[0] - a[0]
					const dy = b[1] - a[1]
					const len = Math.hypot(dx, dy) || 1
					const nx = -dy / len
					const ny = dx / len
					const [x, y, wd] = pts[i]
					left.push([x + (nx * wd) / 2, y + (ny * wd) / 2])
					right.push([x - (nx * wd) / 2, y - (ny * wd) / 2])
				}
				ctx.beginPath()
				for (const [x, y] of left) ctx.lineTo(x, y)
				for (let i = right.length - 1; i >= 0; i--)
					ctx.lineTo(right[i][0], right[i][1])
				ctx.closePath()
				ctx.fillStyle = rgbaString(bark)
				ctx.fill()
				ctx.strokeStyle = rgbaString(ink, 220)
				ctx.lineWidth = 1.3
				ctx.stroke()
				// Bark marks
				ctx.strokeStyle = rgbaString(ink, 120)
				ctx.lineWidth = 0.9
				for (let i = 1; i < pts.length - 1; i += 2) {
					const [x, y, wd] = pts[i]
					ctx.beginPath()
					ctx.moveTo(x - wd * 0.3, y + p.random(-2, 2))
					ctx.lineTo(x + wd * p.random(-0.1, 0.3), y + p.random(2, 5))
					ctx.stroke()
				}
			}
			const pads: [number, number, number][] = []
			const branches: [number, number, number][][] = []
			const nBranches = p.floor(p.random(4, 8))
			for (let b = 0; b < nBranches; b++) {
				const v = p.lerp(0.4, 0.98, b / Math.max(1, nBranches - 1))
				const i = Math.round(v * 40)
				const [bx, by, bw] = spine[i]
				const dir = p.random() < 0.7 ? -side : side
				const len = p.random(120, 300) * (1.2 - v * 0.5)
				const rise = p.random(-0.25, 0.15)
				const pts: [number, number, number][] = []
				for (let k = 0; k <= 12; k++) {
					const u = k / 12
					pts.push([
						bx + dir * u * len,
						by + rise * u * len + Math.sin(u * Math.PI) * p.random(-8, 8),
						p.lerp(bw * 0.6, 3, u),
					])
				}
				branches.push(pts)
				const end = pts[pts.length - 1]
				pads.push([end[0], end[1] - 4, p.random(75, 125) * (1.1 - v * 0.3)])
				if (p.random() < 0.6) {
					const mid = pts[6]
					pads.push([mid[0], mid[1] - 6, p.random(50, 85)])
				}
			}
			const top = spine[spine.length - 1]
			pads.push([top[0], top[1], p.random(85, 130)])
			limb(spine)
			for (const br of branches) limb(br)

			const needles = mixRgb(green, ink, 0.25)
			const padDark = mixRgb(green, ink, 0.55)
			for (const [cx, cy, s] of pads) {
				// A flattened clump: a few overlapping ellipses
				const lobes: [number, number, number, number][] = []
				const nl = p.floor(p.random(3, 6))
				for (let k = 0; k < nl; k++) {
					const u = (k + 0.5) / nl - 0.5
					lobes.push([
						cx + u * s * 1.6,
						cy + Math.abs(u) * s * 0.15 + p.random(-4, 4),
						s * p.random(0.35, 0.55),
						s * p.random(0.18, 0.28),
					])
				}
				const clump = (grow: number): void => {
					ctx.beginPath()
					for (const [x, y, rx, ry] of lobes) {
						ctx.moveTo(x + rx + grow, y)
						ctx.ellipse(x, y, rx + grow, ry + grow, 0, 0, p.TWO_PI)
					}
				}
				clump(1.5)
				ctx.fillStyle = rgbaString(ink, 220)
				ctx.fill()
				clump(0)
				ctx.fillStyle = rgbaString(mixRgb(green, paper, 0.1))
				ctx.fill()
				ctx.save()
				clump(0)
				ctx.clip()
				// Dark band along the top of the clump, fading down
				const g = ctx.createLinearGradient(0, cy - s * 0.3, 0, cy + s * 0.2)
				g.addColorStop(0, rgbaString(padDark, 230))
				g.addColorStop(1, rgbaString(padDark, 0))
				ctx.fillStyle = g
				ctx.fillRect(cx - s * 1.5, cy - s * 0.5, s * 3, s)
				// Needles: fans of short strokes
				ctx.lineWidth = 0.9
				for (const [x, y, rx, ry] of lobes) {
					const fans = Math.floor(rx / 6)
					for (let f = 0; f < fans; f++) {
						const fx = x + p.random(-rx * 0.8, rx * 0.8)
						const fy = y + ry * p.random(0.2, 0.9)
						for (let k = 0; k < 9; k++) {
							const a = -Math.PI / 2 + ((k - 4) / 4) * 0.9
							const len = ry * p.random(0.7, 1.3)
							ctx.strokeStyle = rgbaString(k % 2 === 0 ? needles : padDark, 200)
							ctx.beginPath()
							ctx.moveTo(fx, fy)
							ctx.lineTo(fx + Math.cos(a) * len, fy + Math.sin(a) * len)
							ctx.stroke()
						}
					}
				}
				ctx.restore()
			}
		}
		if (landscape && p.random() < 0.5)
			pine((discX < W / 2 ? 1 : -1) * (p.random() < 0.8 ? 1 : -1))

		// A few birds, rarely
		if (landscape && p.random() < 0.3) {
			const bx = W * p.random(0.2, 0.8)
			const by = start * p.random(0.3, 0.8)
			ctx.strokeStyle = rgbaString(ink, 200)
			ctx.lineWidth = 1.2
			for (let i = p.floor(p.random(3, 9)); i > 0; i--) {
				const x = bx + p.random(-110, 110)
				const y = by + p.random(-45, 45)
				const s = p.random(4, 8)
				ctx.beginPath()
				ctx.moveTo(x - s, y - s * 0.3)
				ctx.quadraticCurveTo(x - s * 0.4, y - s * 0.5, x, y)
				ctx.quadraticCurveTo(x + s * 0.4, y - s * 0.5, x + s, y - s * 0.3)
				ctx.stroke()
			}
		}
		ctx.restore()

		// Paper: grain and fibers over everything
		ctx.save()
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.globalCompositeOperation = "multiply"
		const grains = Math.floor(ctx.canvas.width * ctx.canvas.height * 0.012)
		const pd = p.pixelDensity()
		for (let i = 0; i < grains; i++) {
			const v = p.random(205, 255)
			ctx.fillStyle = `rgb(${v},${v - 2},${v - 6})`
			ctx.fillRect(
				p.random(ctx.canvas.width),
				p.random(ctx.canvas.height),
				pd,
				pd,
			)
		}
		ctx.globalCompositeOperation = "source-over"
		ctx.lineWidth = pd * 0.7
		for (let i = 0; i < 220; i++) {
			let x = p.random(ctx.canvas.width)
			let y = p.random(ctx.canvas.height)
			let a = p.random(p.TWO_PI)
			ctx.strokeStyle = rgbaString(paper, p.random(25, 60))
			ctx.beginPath()
			ctx.moveTo(x, y)
			for (let k = 0; k < 12; k++) {
				a += p.random(-0.4, 0.4)
				x += Math.cos(a) * 3 * pd
				y += Math.sin(a) * 3 * pd
				ctx.lineTo(x, y)
			}
			ctx.stroke()
		}
		ctx.restore()
		ctx.canvas.dataset.done = "true"
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_ukiyo",
	})
}

new p5(sketch)
