import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import { paletteToRgb, type Rgb } from "../../helpers/paletteGradient.ts"

// Woven cloth from a random weaving draft. A threading assigns each warp thread to a shaft, a
// tie-up says which shafts each treadle lifts, and a treadling picks a treadle for each weft
// pick; the warp is on top wherever its shaft is lifted. Drafts range over twills, point and
// broken twills (diamonds, zigzags), satins, block weaves that flip a satin across a profile,
// overshot with thick pattern picks between fine tabby picks, and random tie-ups. The cloth is
// shaded pixel by pixel: every pixel finds its warp and weft thread, lights the one on top as a
// round, twisted yarn that dips into shadow where it goes under, and shows the other one, dark,
// in the gaps. Warp and weft colours run in stripes, plaids, dithered gradients, alternating
// blocks or single colours; options add a gentle warp of the whole cloth, ikat-dyed warp
// bands with feathered edges, and a swatch with fringed ends lying on a table.

type Draft = {
	up: Uint8Array // warp on top at warp i, weft j: up[i * picks + j]
	warpPitch: number[]
	weftPitch: number[]
	warpColors: Rgb[]
	weftColors: Rgb[]
}

const ROW_BUDGET_MS = 40

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D
	let image: ImageData | null = null
	let nextRow = 0
	let shadeRow: ((py: number) => void) | null = null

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
	const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b))

	// A sequence of shafts (or treadles) over `count` positions, `shafts` wide
	const shaftSequence = (shafts: number, mode: string): number[] => {
		const seq: number[] = []
		if (mode === "straight") {
			for (let k = 0; k < shafts; k++) seq.push(k)
		} else if (mode === "point") {
			for (let k = 0; k < shafts; k++) seq.push(k)
			for (let k = shafts - 2; k > 0; k--) seq.push(k)
		} else if (mode === "broken") {
			// Straight runs of half the shafts, every other run reversed
			const run = Math.max(2, shafts >> 1)
			for (let r = 0; r < (shafts * 2) / run; r++) {
				for (let k = 0; k < run; k++) {
					const s = r * run + (r % 2 ? run - 1 - k : k)
					seq.push(s % shafts)
				}
			}
		} else if (mode === "extended") {
			// Point runs of random lengths: uneven diamonds
			let s = 0
			const runs = p.floor(p.random(2, 6)) * 2
			for (let r = 0; r < runs; r++) {
				const len = p.floor(p.random(2, shafts * 1.5))
				const dir = r % 2 ? -1 : 1
				for (let k = 0; k < len; k++) {
					seq.push(((s % shafts) + shafts) % shafts)
					s += dir
				}
			}
		} else if (mode === "blocks") {
			const runs = p.floor(p.random(3, 9))
			for (let r = 0; r < runs; r++) {
				const len = p.floor(p.random(1, 6))
				const s = p.floor(p.random(shafts))
				for (let k = 0; k < len; k++) seq.push(s)
			}
		} else {
			// Random walk, mostly by single steps
			let s = 0
			const len = p.floor(p.random(12, 48))
			for (let k = 0; k < len; k++) {
				seq.push(s)
				s = (s + pick([1, 1, 1, -1, -1, 2]) + shafts) % shafts
			}
		}
		return seq
	}

	const tieUp = (shafts: number, mode: string): boolean[][] => {
		const tie: boolean[][] = []
		const k = p.floor(p.random(1, shafts)) || 1
		const fancy = Array.from({ length: shafts }, () => p.random(1) < 0.5)
		fancy[0] = true
		fancy[shafts - 1] = false
		let step = 2
		if (mode === "satin") {
			const steps: number[] = []
			for (let s = 2; s < shafts - 1; s++)
				if (gcd(s, shafts) === 1) steps.push(s)
			step = steps.length > 0 ? pick(steps) : 1
		}
		const warpFaced = p.random(1) < 0.5
		for (let s = 0; s < shafts; s++) {
			const row: boolean[] = []
			for (let t = 0; t < shafts; t++) {
				const d = (s - t + shafts * 4) % shafts
				let up: boolean
				if (mode === "twill") up = d < k
				else if (mode === "fancy") up = fancy[d]
				else if (mode === "satin") up = s === (t * step) % shafts
				else up = p.random(1) < 0.5
				row.push(mode === "satin" && warpFaced ? !up : up)
			}
			tie.push(row)
		}
		return tie
	}

	// Colour sequence for `count` threads
	const colorSequence = (
		count: number,
		mode: string,
		palette: Rgb[],
		sett: Array<[Rgb, number]>,
		single: Rgb,
	): Rgb[] => {
		const out: Rgb[] = []
		const heather = (c: Rgb): Rgb =>
			mix(c, p.random(1) < 0.5 ? WHITE : BLACK, p.random(0, 0.05))
		if (mode === "single") {
			for (let k = 0; k < count; k++) out.push(heather(single))
		} else if (mode === "plaid") {
			while (out.length < count) {
				for (const [c, n] of sett)
					for (let k = 0; k < n; k++) out.push(heather(c))
			}
		} else if (mode === "stripes") {
			let last = -1
			while (out.length < count) {
				let ci = p.floor(p.random(palette.length))
				if (ci === last && palette.length > 1) ci = (ci + 1) % palette.length
				last = ci
				const n =
					p.random(1) < 0.25
						? p.floor(p.random(1, 3))
						: p.floor(p.random(3, 26))
				for (let k = 0; k < n; k++) out.push(heather(palette[ci]))
			}
		} else if (mode === "gradient") {
			// Two neighbouring colours dithered thread by thread
			const periods = p.random(0.3, 2.5)
			const offset = p.random(palette.length)
			for (let k = 0; k < count; k++) {
				const t = offset + (k / count) * periods * palette.length
				const base = Math.floor(t)
				const ci = p.random(1) < t - base ? base + 1 : base
				out.push(heather(palette[ci % palette.length]))
			}
		} else {
			// Alternating blocks of two contrasting colours: colour-and-weave effects
			const size = pick([1, 2, 2, 4, 4, 3])
			const a = palette[0]
			const b = palette[palette.length - 1]
			for (let k = 0; k < count; k++) {
				out.push(heather(Math.floor(k / size) % 2 ? b : a))
			}
		}
		return out.slice(0, count)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const w = p.width
		const h = p.height
		const unit = Math.min(w, h) / 960
		const rgb = paletteToRgb(p, colors).sort(
			(a, b) => luminance(a) - luminance(b),
		)
		const palette = [...rgb].sort(() => p.random(-1, 1))

		// Swatch on a table, or a close crop that fills the frame
		const swatch = p.random(1) < 0.35
		const angle = swatch
			? p.random(-0.08, 0.08)
			: weighted<number>([
					[0, 3],
					[p.random(-0.35, 0.35), 2],
					[Math.PI / 4, 1],
				])
		const pitch =
			unit *
			(swatch
				? 5 * (36 / 5) ** p.random(0, 1)
				: 4.5 * (60 / 4.5) ** p.random(0, 1))
		const diag = Math.hypot(w, h)
		const clothW = swatch ? w * p.random(0.55, 0.8) : diag * 1.15
		const clothH = swatch ? h * p.random(0.6, 0.78) : diag * 1.15

		// Draft
		const style = weighted<string>([
			["twill", 4],
			["satin", 1],
			["block", 2],
			["overshot", 2],
			["random", 2],
		])
		let shafts = pick([4, 4, 5, 6, 8, 8, 8, 10, 12, 16])
		let threading: number[]
		let treadling: number[]
		let tie: boolean[][]
		const weftPitchSeq: number[] = []
		let weftPatternPicks: boolean[] = []
		if (style === "overshot") {
			shafts = 4
			const pairs = [
				[0, 1],
				[1, 2],
				[2, 3],
				[3, 0],
			]
			const walk: number[] = []
			let b = p.floor(p.random(4))
			const steps = p.floor(p.random(4, 10))
			for (let k = 0; k < steps; k++) {
				walk.push(b)
				b = (b + pick([1, 1, -1, 2]) + 4) % 4
			}
			const blocks = [...walk, ...walk.slice(1, -1).reverse()]
			const lengths = blocks.map(() => 2 * p.floor(p.random(1, 5)))
			threading = []
			blocks.forEach((block, k) => {
				for (let t = 0; t < lengths[k]; t++) threading.push(pairs[block][t % 2])
			})
			// Treadles 0-3 lift every shaft but a pair; 4 and 5 are the tabby
			tie = [0, 1, 2, 3].map((s) => [
				...pairs.map((pair) => !pair.includes(s)),
				s % 2 === 0,
				s % 2 === 1,
			])
			treadling = []
			const ratio = p.random(0.5, 1.2)
			let tabby = 0
			blocks.forEach((block, k) => {
				const picks = Math.max(1, Math.round(lengths[k] * ratio))
				for (let t = 0; t < picks; t++) {
					treadling.push(block)
					weftPatternPicks.push(true)
					treadling.push(4 + (tabby++ % 2))
					weftPatternPicks.push(false)
				}
			})
			for (const pattern of weftPatternPicks) {
				weftPitchSeq.push(pattern ? 1.5 : 0.55)
			}
		} else {
			if (style === "satin" && shafts < 5) shafts = pick([5, 8, 10])
			const threadMode =
				style === "satin" || style === "block"
					? "straight"
					: weighted<string>([
							["straight", 2],
							["point", 3],
							["broken", 2],
							["extended", 2],
							["walk", 2],
							["blocks", 1],
						])
			threading = shaftSequence(shafts, threadMode)
			const tieMode =
				style === "satin" || style === "block"
					? shafts >= 5 && p.random(1) < 0.7
						? "satin"
						: "twill"
					: style === "random"
						? "random"
						: p.random(1) < 0.6
							? "twill"
							: "fancy"
			tie = tieUp(shafts, tieMode)
			const treadleMode =
				style === "satin" || style === "block"
					? "straight"
					: weighted<string>([
							["asdrawn", 3],
							["straight", 2],
							["point", 2],
							["extended", 1],
							["walk", 2],
						])
			treadling =
				treadleMode === "asdrawn"
					? threading
					: shaftSequence(shafts, treadleMode)
			weftPatternPicks = treadling.map(() => false)
			for (let k = 0; k < treadling.length; k++) weftPitchSeq.push(1)
		}

		// Threads: pitches with a little irregularity
		const warpPitch: number[] = []
		let total = 0
		while (total < clothW) {
			const pt = pitch * p.random(0.92, 1.08)
			warpPitch.push(pt)
			total += pt
		}
		const weftScale = p.random(0.85, 1.15)
		const weftPitch: number[] = []
		const weftPattern: boolean[] = []
		total = 0
		for (let j = 0; total < clothH; j++) {
			const pt =
				pitch *
				weftScale *
				weftPitchSeq[j % weftPitchSeq.length] *
				p.random(0.9, 1.1)
			weftPitch.push(pt)
			weftPattern.push(weftPatternPicks[j % weftPatternPicks.length])
			total += pt
		}
		const ends = warpPitch.length
		const picks = weftPitch.length

		const up = new Uint8Array(ends * picks)
		// Block weave: the unit weave flips between warp-faced and weft-faced over a profile
		const profile: boolean[][] = []
		const blockW = p.floor(p.random(2, 6)) * shafts
		const blockH = p.floor(p.random(2, 6)) * shafts
		if (style === "block") {
			const half = p.floor(p.random(2, 5))
			const cells = Array.from({ length: half }, () =>
				Array.from({ length: half }, () => p.random(1) < 0.5),
			)
			const size = half * 2 - 1
			for (let a = 0; a < size; a++) {
				const row: boolean[] = []
				for (let b = 0; b < size; b++) {
					const ia = a < half ? a : size - 1 - a
					const ib = b < half ? b : size - 1 - b
					row.push(cells[ia][ib])
				}
				profile.push(row)
			}
		}
		for (let i = 0; i < ends; i++) {
			const shaft = threading[i % threading.length]
			for (let j = 0; j < picks; j++) {
				let on = tie[shaft][treadling[j % treadling.length]]
				if (style === "block") {
					const pr = profile[Math.floor(i / blockW) % profile.length]
					if (pr[Math.floor(j / blockH) % pr.length]) on = !on
				}
				up[i * picks + j] = on ? 1 : 0
			}
		}

		// Colours
		const contrast = (): [Rgb, Rgb] => {
			const a = rgb[p.floor(p.random(rgb.length))]
			let best = a
			for (const c of rgb) {
				if (
					Math.abs(luminance(c) - luminance(a)) >
					Math.abs(luminance(best) - luminance(a))
				)
					best = c
			}
			return p.random(1) < 0.5 ? [a, best] : [best, a]
		}
		const [singleWarp, singleWeft] = contrast()
		const setts: Array<[Rgb, number]> = []
		const settLen = p.floor(p.random(3, 8))
		for (let k = 0; k < settLen; k++) {
			setts.push([
				pick(palette),
				p.random(1) < 0.3 ? p.floor(p.random(1, 4)) : p.floor(p.random(4, 30)),
			])
		}
		const mirrored: Array<[Rgb, number]> = [
			...setts,
			...setts.slice(1, -1).reverse(),
		]
		let warpMode: string
		let weftMode: string
		if (style === "overshot") {
			warpMode = "single"
			weftMode = "pattern"
		} else {
			const scheme = weighted<string>([
				["plaid", 3],
				["contrast", 3],
				["mixed", 4],
				["alternate", 1],
			])
			if (scheme === "plaid") {
				warpMode = "plaid"
				weftMode = "plaid"
			} else if (scheme === "contrast") {
				warpMode = "single"
				weftMode = "single"
			} else if (scheme === "alternate") {
				warpMode = "alternate"
				weftMode = "alternate"
			} else {
				warpMode = pick(["stripes", "gradient", "single", "stripes"])
				weftMode = pick(["stripes", "gradient", "single"])
			}
		}
		const sortedPair = [singleWarp, singleWeft].sort(
			(a, b) => luminance(a) - luminance(b),
		)
		const warpColors = colorSequence(
			ends,
			warpMode,
			warpMode === "alternate" ? sortedPair : palette,
			mirrored,
			style === "overshot" ? rgb[rgb.length - 1] : singleWarp,
		)
		let weftColors: Rgb[]
		if (weftMode === "pattern") {
			// Pattern picks in one or two colours, tabby picks like the warp
			const tabby = mix(rgb[rgb.length - 1], BLACK, 0.06)
			const darks = rgb.slice(0, Math.max(1, rgb.length - 1))
			const a = pick(darks)
			const b = p.random(1) < 0.5 ? pick(darks) : a
			const period = p.floor(p.random(20, 80))
			weftColors = weftPattern.map((pattern, j) =>
				pattern ? (Math.floor(j / period) % 2 ? b : a) : tabby,
			)
		} else {
			weftColors = colorSequence(
				picks,
				weftMode,
				weftMode === "alternate" ? sortedPair : palette,
				mirrored,
				singleWeft,
			)
		}
		const draft: Draft = { up, warpPitch, weftPitch, warpColors, weftColors }
		prepareShading(draft, {
			unit,
			pitch,
			angle,
			swatch,
			clothW,
			clothH,
			rgb,
			palette,
			weftPattern,
		})
		context.canvas.dataset.done = "false"
		p.loop()
	}

	type Options = {
		unit: number
		pitch: number
		angle: number
		swatch: boolean
		clothW: number
		clothH: number
		rgb: Rgb[]
		palette: Rgb[]
		weftPattern: boolean[]
	}

	const prepareShading = (draft: Draft, o: Options): void => {
		const { up, warpPitch, weftPitch, warpColors, weftColors } = draft
		const ends = warpPitch.length
		const picks = weftPitch.length
		const canvas = context.canvas
		const dw = canvas.width
		const dh = canvas.height
		const density = dw / p.width
		image = context.createImageData(dw, dh)
		nextRow = 0

		// Thread positions and lookup tables at half a pixel
		const warpStart = new Float64Array(ends + 1)
		for (let i = 0; i < ends; i++)
			warpStart[i + 1] = warpStart[i] + warpPitch[i]
		const weftStart = new Float64Array(picks + 1)
		for (let j = 0; j < picks; j++)
			weftStart[j + 1] = weftStart[j] + weftPitch[j]
		const clothW = warpStart[ends]
		const clothH = weftStart[picks]
		const LUT = 2
		const colAt = new Int32Array(Math.ceil(clothW * LUT) + 2)
		for (let i = 0, k = 0; k < colAt.length; k++) {
			while (i < ends - 1 && warpStart[i + 1] <= k / LUT) i++
			colAt[k] = i
		}
		const rowAt = new Int32Array(Math.ceil(clothH * LUT) + 2)
		for (let j = 0, k = 0; k < rowAt.length; k++) {
			while (j < picks - 1 && weftStart[j + 1] <= k / LUT) j++
			rowAt[k] = j
		}

		// Runs: where each thread's float on top starts and ends
		const warpRunA = new Float32Array(ends * picks)
		const warpRunB = new Float32Array(ends * picks)
		for (let i = 0; i < ends; i++) {
			let j = 0
			while (j < picks) {
				const top = up[i * picks + j]
				let e = j
				while (e + 1 < picks && up[i * picks + e + 1] === top) e++
				for (let k = j; k <= e; k++) {
					warpRunA[i * picks + k] = weftStart[j]
					warpRunB[i * picks + k] = weftStart[e + 1]
				}
				j = e + 1
			}
		}
		const weftRunA = new Float32Array(ends * picks)
		const weftRunB = new Float32Array(ends * picks)
		for (let j = 0; j < picks; j++) {
			let i = 0
			while (i < ends) {
				const top = up[i * picks + j]
				let e = i
				while (e + 1 < ends && up[(e + 1) * picks + j] === top) e++
				for (let k = i; k <= e; k++) {
					weftRunA[k * picks + j] = warpStart[i]
					weftRunB[k * picks + j] = warpStart[e + 1]
				}
				i = e + 1
			}
		}

		// Per-thread irregularity: a wander of the center and the fill of the pitch
		const fillWarp = p.random(0.78, 0.94)
		const fillWeft = p.random(0.78, 0.94)
		const wanderAmp = o.pitch * p.random(0.02, 0.08)
		const warpPhase = Float32Array.from({ length: ends }, () => p.random(100))
		const weftPhase = Float32Array.from({ length: picks }, () => p.random(100))
		const warpFill = Float32Array.from(
			{ length: ends },
			() => fillWarp * p.random(0.9, 1.06),
		)
		const weftFill = Float32Array.from(
			{ length: picks },
			(_, j) => (o.weftPattern[j] ? 0.96 : fillWeft) * p.random(0.9, 1.06),
		)
		const wanderFreq = (Math.PI * 2) / (o.pitch * p.random(6, 20))

		// Ikat: resist-dyed warp bands, diamonds with feathered edges
		const ikatOn = p.random(1) < 0.28 && o.palette.length > 1
		const ikatColor = pick(o.rgb)
		const ikatMask = new Uint8Array(ends)
		const ikatPos = new Float32Array(ends)
		const ikatShift = new Float32Array(ends)
		const ikatPeriod = o.pitch * p.random(10, 40)
		if (ikatOn) {
			const bands = p.floor(p.random(1, 4))
			for (let b = 0; b < bands; b++) {
				const width = p.floor(p.random(8, Math.max(9, ends * 0.25)))
				const start = p.floor(p.random(ends - width))
				for (let i = start; i < start + width; i++) {
					ikatMask[i] = 1
					ikatPos[i] = ((i - start) / (width - 1)) * 2 - 1
					ikatShift[i] = p.random(-1, 1) * ikatPeriod * 0.12
				}
			}
		}

		// Gentle warp field of the whole cloth, sampled on a coarse grid
		const distortAmp =
			p.random(1) < 0.45
				? 0
				: Math.min(o.pitch * p.random(0.4, 1.8), 28 * o.unit)
		const distortFreq = 1 / (p.random(250, 700) * o.unit)
		const GRID = 16
		const gw = Math.ceil(dw / GRID) + 2
		const gh = Math.ceil(dh / GRID) + 2
		const gridU = new Float32Array(gw * gh)
		const gridV = new Float32Array(gw * gh)
		const gridLight = new Float32Array(gw * gh)
		// Soft light over the cloth, as if it lay a little unevenly
		const lightAmp = p.random(0.04, 0.14)
		const lightFreq = 1 / (p.random(300, 900) * o.unit)
		const ca = Math.cos(o.angle)
		const sa = Math.sin(o.angle)
		const sx = p.random(1000)
		const sy = p.random(1000)
		const cx = p.width / 2
		const cy = p.height / 2
		for (let gy = 0; gy < gh; gy++) {
			for (let gx = 0; gx < gw; gx++) {
				const x = (gx * GRID) / density
				const y = (gy * GRID) / density
				let dx = 0
				let dy = 0
				if (distortAmp > 0) {
					dx =
						simplexNoise(sx + x * distortFreq, sy + y * distortFreq) *
						distortAmp
					dy =
						simplexNoise(sy + x * distortFreq, sx + y * distortFreq) *
						distortAmp
				}
				const rx = x - cx + dx
				const ry = y - cy + dy
				gridU[gy * gw + gx] = rx * ca + ry * sa + clothW / 2
				gridV[gy * gw + gx] = -rx * sa + ry * ca + clothH / 2
				gridLight[gy * gw + gx] =
					1 +
					simplexNoise(sx + 50 + x * lightFreq, sy - 50 + y * lightFreq) *
						lightAmp
			}
		}

		// Light from the upper left, in cloth space
		const lx = -0.45
		const ly = -0.55
		const lz = 0.7
		const ln = Math.hypot(lx, ly, lz)
		const Lx = lx / ln
		const Ly = ly / ln
		const Lz = lz / ln
		const Hx = Lx
		const Hy = Ly
		const Hz = Lz + 1
		const hn = Math.hypot(Hx, Hy, Hz)
		const sheen = p.random(0.1, 0.35)
		const twistFreq = (Math.PI * 2) / (o.pitch * p.random(0.35, 0.7))
		const twistSlant = p.random(0.6, 1.4) * (p.random(1) < 0.5 ? 1 : -1)
		const darkest = o.rgb[0]

		// Swatch: table colour, shadow and fringes
		const lightest = o.rgb[o.rgb.length - 1]
		const table: Rgb =
			luminance(darkest) < 90 && p.random(1) < 0.5
				? mix(darkest, BLACK, 0.2)
				: mix(lightest, [235, 230, 220], 0.5)
		// Between the threads: the table seen through the cloth, or deep shadow
		const gap: Rgb = o.swatch
			? mix(table, BLACK, 0.6)
			: mix(darkest, BLACK, 0.6)
		const fringeLen = Float32Array.from(
			{ length: ends },
			() => o.pitch * p.random(2, 9) * (p.random(1) < 0.1 ? 0.2 : 1),
		)
		const fringeTop = o.swatch && p.random(1) < 0.8
		const fringeBottom = o.swatch && p.random(1) < 0.8
		const shadowDx = 6 * o.unit
		const shadowDy = 10 * o.unit
		const shadowBlur = 14 * o.unit

		const out = image.data
		let r = 0
		let g = 0
		let b = 0

		// Shades a yarn crossing: a = position across the thread (-1..1), along = tilt along it
		// (negative at a dip toward the start), base the colour, dim the extra darkening
		const yarn = (
			base: Rgb,
			a: number,
			acrossX: boolean,
			along: number,
			twist: number,
			dim: number,
		): void => {
			const nz0 = Math.sqrt(Math.max(0, 1 - a * a))
			let nx = acrossX ? a : along
			let ny = acrossX ? along : a
			let nz = nz0
			const nn = Math.hypot(nx, ny, nz) || 1
			nx /= nn
			ny /= nn
			nz /= nn
			const diffuse = Math.max(0, nx * Lx + ny * Ly + nz * Lz)
			const spec = Math.max(0, (nx * Hx + ny * Hy + nz * Hz) / hn) ** 24
			const light = (0.38 + 0.78 * diffuse) * dim * (1 + 0.09 * twist)
			const s = spec * sheen * 255 * dim
			r = base[0] * light + s
			g = base[1] * light + s
			b = base[2] * light + s
		}

		shadeRow = (py: number): void => {
			const gy = py / GRID
			const gy0 = Math.floor(gy)
			const fy = gy - gy0
			for (let px = 0; px < dw; px++) {
				const gx = px / GRID
				const gx0 = Math.floor(gx)
				const fx = gx - gx0
				const k00 = gy0 * gw + gx0
				const u =
					(gridU[k00] * (1 - fx) + gridU[k00 + 1] * fx) * (1 - fy) +
					(gridU[k00 + gw] * (1 - fx) + gridU[k00 + gw + 1] * fx) * fy
				const v =
					(gridV[k00] * (1 - fx) + gridV[k00 + 1] * fx) * (1 - fy) +
					(gridV[k00 + gw] * (1 - fx) + gridV[k00 + gw + 1] * fx) * fy
				const o4 = (py * dw + px) * 4
				out[o4 + 3] = 255

				const inU = u >= 0 && u < clothW
				const inV = v >= 0 && v < clothH
				if (!inU || !inV) {
					// Table, with the swatch's soft shadow, and fringes beyond the woven ends
					const su = u - shadowDx * ca - shadowDy * sa
					const sv = v + shadowDx * sa - shadowDy * ca
					const sd = Math.max(-su, su - clothW, -sv, sv - clothH)
					const shade = 1 - 0.38 * Math.exp(-Math.max(0, sd) / shadowBlur)
					r = table[0] * shade
					g = table[1] * shade
					b = table[2] * shade
					if (inU && ((v < 0 && fringeTop) || (v >= clothH && fringeBottom))) {
						const dist = v < 0 ? -v : v - clothH
						const i = colAt[Math.floor(u * LUT)]
						if (dist < fringeLen[i]) {
							const t = dist / fringeLen[i]
							const center =
								warpStart[i] +
								warpPitch[i] * 0.5 +
								Math.sin((dist * 0.08) / o.unit + warpPhase[i]) *
									warpPitch[i] *
									0.22 *
									t
							const hw = warpPitch[i] * warpFill[i] * 0.42 * (1 - 0.3 * t)
							const a = (u - center) / hw
							if (Math.abs(a) < 1) {
								const tr = r
								const tg = g
								const tb = b
								yarn(warpColors[i], a, true, 0, 0, 0.92)
								const cov = Math.min(1, (1 - Math.abs(a)) * hw * density + 0.3)
								r = tr + (r - tr) * cov
								g = tg + (g - tg) * cov
								b = tb + (b - tb) * cov
							}
						}
					}
					if (!o.swatch) {
						r = gap[0]
						g = gap[1]
						b = gap[2]
					}
					out[o4] = r
					out[o4 + 1] = g
					out[o4 + 2] = b
					continue
				}

				const i = colAt[Math.floor(u * LUT)]
				const j = rowAt[Math.floor(v * LUT)]
				const cell = i * picks + j
				const warpTop = up[cell] === 1
				const pw = warpPitch[i]
				const pf = weftPitch[j]
				const cxw =
					warpStart[i] +
					pw * 0.5 +
					Math.sin(v * wanderFreq + warpPhase[i]) * wanderAmp
				const cyf =
					weftStart[j] +
					pf * 0.5 +
					Math.sin(u * wanderFreq + weftPhase[j]) * wanderAmp
				const hww = pw * warpFill[i] * 0.5
				const hwf = pf * weftFill[j] * 0.5
				const ax = (u - cxw) / hww
				const ay = (v - cyf) / hwf

				// Warp colour, with ikat resist where it applies
				let wc = warpColors[i]
				if (ikatMask[i]) {
					const q = (v + ikatShift[i]) / ikatPeriod
					const tri = Math.abs((q - Math.floor(q)) * 2 - 1)
					const edge = tri - Math.abs(ikatPos[i]) * 0.85
					const m = Math.min(1, Math.max(0, edge * 6 + 0.5))
					if (m > 0) wc = mix(wc, ikatColor, m)
				}
				const fc = weftColors[j]

				// The thread underneath, seen in the gaps, or the dark between threads
				let br = gap[0]
				let bg = gap[1]
				let bb = gap[2]
				if (warpTop && Math.abs(ay) < 1) {
					const near = Math.min(
						1,
						Math.max(0, (Math.abs(u - cxw) - hww) / (pw * 0.3)),
					)
					yarn(fc, ay, false, 0, 0, 0.3 + 0.35 * near)
					br = r
					bg = g
					bb = b
				} else if (!warpTop && Math.abs(ax) < 1) {
					const near = Math.min(
						1,
						Math.max(0, (Math.abs(v - cyf) - hwf) / (pf * 0.3)),
					)
					yarn(wc, ax, true, 0, 0, 0.3 + 0.35 * near)
					br = r
					bg = g
					bb = b
				}

				// The thread on top: brightest mid-float, dipping into shadow at its ends
				const a = warpTop ? ax : ay
				if (Math.abs(a) < 1) {
					let along: number
					let dip: number
					let twist: number
					if (warpTop) {
						const start = warpRunA[cell]
						const end = warpRunB[cell]
						const e = Math.min(v - start, end - v)
						dip = Math.min(1, e / (pf * 0.55))
						along = (v - start < end - v ? -1 : 1) * (1 - dip) * 0.9
						twist = Math.sin((v + ax * hww * twistSlant) * twistFreq)
						yarn(wc, ax, true, along, twist, 0.5 + 0.5 * dip)
					} else {
						const start = weftRunA[cell]
						const end = weftRunB[cell]
						const e = Math.min(u - start, end - u)
						dip = Math.min(1, e / (pw * 0.55))
						along = (u - start < end - u ? -1 : 1) * (1 - dip) * 0.9
						twist = Math.sin((u + ay * hwf * twistSlant) * twistFreq)
						yarn(fc, ay, false, along, twist, 0.5 + 0.5 * dip)
					}
					const hw = warpTop ? hww : hwf
					const cov = Math.min(1, (1 - Math.abs(a)) * hw * density + 0.25)
					br += (r - br) * cov
					bg += (g - bg) * cov
					bb += (b - bb) * cov
				}
				// Soft light and fibre noise
				const light =
					(gridLight[k00] * (1 - fx) + gridLight[k00 + 1] * fx) * (1 - fy) +
					(gridLight[k00 + gw] * (1 - fx) + gridLight[k00 + gw + 1] * fx) * fy
				const n = light * (1 + (Math.random() - 0.5) * 0.06)
				out[o4] = br * n
				out[o4 + 1] = bg * n
				out[o4 + 2] = bb * n
			}
		}
	}

	p.draw = (): void => {
		if (!image || !shadeRow) return
		const start = performance.now()
		const first = nextRow
		while (
			nextRow < image.height &&
			performance.now() - start < ROW_BUDGET_MS
		) {
			shadeRow(nextRow)
			nextRow++
		}
		context.putImageData(image, 0, 0, 0, first, image.width, nextRow - first)
		if (nextRow >= image.height) {
			shadeRow = null
			p.noLoop()
			context.canvas.dataset.done = "true"
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_weave",
	})
}

new p5(sketch)
