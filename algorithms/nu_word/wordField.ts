import type p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomWord,
	setupKeyboardControls,
	type WordLanguage,
} from "../../helpers/index.ts"
import { paletteToRgb, type Rgb } from "../../helpers/paletteGradient.ts"

// Shared by the nu_word pieces: a word that does not exist, English or French, taken from a
// word generator, rendered as large as the canvas allows into a mask, and the mask into a
// signed distance field (negative inside the letters). Each piece draws them its own way.
// When the generator cannot be reached, a word is built from random syllables.

// One word in the middle, lines of it repeated across the page, or copies scattered at
// random sizes
export type Layout = "single" | "rows" | "scatter"

export type WordScene = {
	p: p5
	// 2D context scaled to CSS pixels
	context: CanvasRenderingContext2D
	w: number
	h: number
	word: string
	layout: Layout
	// The letters in black on a transparent canvas of w x h
	mask: HTMLCanvasElement
	// Signed distance to the letters' edge, in CSS pixels, one value per pixel
	field: Float32Array
	// Font size of the word: a scale for the picture's details
	size: number
	// The palette as RGB, shuffled
	inks: Rgb[]
}

// Style and family of the CSS font shorthand, which puts the size between them
const FONTS: [string, string][] = [
	["bold", '"Helvetica Neue", Helvetica, Arial, sans-serif'],
	["900", '"Arial Black", Impact, sans-serif'],
	["bold", 'Georgia, "Times New Roman", serif'],
	["bold", '"Courier New", Courier, monospace'],
	["italic bold", 'Georgia, "Times New Roman", serif'],
]
const ONSETS = [
	"b",
	"br",
	"c",
	"cl",
	"d",
	"f",
	"fr",
	"g",
	"gl",
	"h",
	"j",
	"k",
].concat(["l", "m", "n", "p", "pl", "qu", "r", "s", "st", "t", "tr", "v", "z"])
const VOWELS = ["a", "e", "i", "o", "u", "ai", "ou", "y"]
const CODAS = ["", "", "", "n", "r", "s", "l", "x", "ng", "ck"]

export const css = (c: Rgb, alpha = 1): string =>
	`rgba(${c[0] | 0}, ${c[1] | 0}, ${c[2] | 0}, ${alpha})`

// The field at (x, y), bilinear, clamped to the canvas
export const sampleField = (
	field: Float32Array,
	w: number,
	h: number,
	x: number,
	y: number,
): number => {
	const fx = Math.min(w - 1.001, Math.max(0, x))
	const fy = Math.min(h - 1.001, Math.max(0, y))
	const x0 = Math.floor(fx)
	const y0 = Math.floor(fy)
	const tx = fx - x0
	const ty = fy - y0
	const i = y0 * w + x0
	const top = field[i] + (field[i + 1] - field[i]) * tx
	const bottom = field[i + w] + (field[i + w + 1] - field[i + w]) * tx
	return top + (bottom - top) * ty
}

// Draws an RGBA buffer of gw x gh pixels over the whole w x h canvas, smoothed
export const drawPixels = (
	context: CanvasRenderingContext2D,
	pixels: Uint8ClampedArray<ArrayBuffer>,
	gw: number,
	gh: number,
	w: number,
	h: number,
): void => {
	const layer = document.createElement("canvas")
	layer.width = gw
	layer.height = gh
	layer.getContext("2d")?.putImageData(new ImageData(pixels, gw, gh), 0, 0)
	context.imageSmoothingEnabled = true
	context.imageSmoothingQuality = "high"
	context.drawImage(layer, 0, 0, w, h)
}

// One-dimensional squared Euclidean distance transform (Felzenszwalb and Huttenlocher)
const edt1d = (
	f: Float32Array,
	n: number,
	d: Float32Array,
	v: Int32Array,
	z: Float32Array,
): void => {
	let k = 0
	v[0] = 0
	z[0] = Number.NEGATIVE_INFINITY
	z[1] = Number.POSITIVE_INFINITY
	for (let q = 1; q < n; q++) {
		let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k])
		while (s <= z[k]) {
			k--
			s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k])
		}
		k++
		v[k] = q
		z[k] = s
		z[k + 1] = Number.POSITIVE_INFINITY
	}
	k = 0
	for (let q = 0; q < n; q++) {
		while (z[k + 1] < q) k++
		d[q] = (q - v[k]) ** 2 + f[v[k]]
	}
}

// Distance from each cell to the nearest cell where `inside` equals `target`
const distanceTo = (
	inside: Uint8Array,
	w: number,
	h: number,
	target: number,
): Float32Array => {
	const big = 1e10
	const grid = new Float32Array(w * h)
	for (let i = 0; i < w * h; i++) grid[i] = inside[i] === target ? 0 : big
	const n = Math.max(w, h)
	const f = new Float32Array(n)
	const d = new Float32Array(n)
	const v = new Int32Array(n)
	const z = new Float32Array(n + 1)
	for (let x = 0; x < w; x++) {
		for (let y = 0; y < h; y++) f[y] = grid[y * w + x]
		edt1d(f, h, d, v, z)
		for (let y = 0; y < h; y++) grid[y * w + x] = d[y]
	}
	for (let y = 0; y < h; y++) {
		for (let x = 0; x < w; x++) f[x] = grid[y * w + x]
		edt1d(f, w, d, v, z)
		for (let x = 0; x < w; x++) grid[y * w + x] = Math.sqrt(d[x])
	}
	return grid
}

const inventWord = (p: p5): string => {
	const pick = (list: string[]): string => list[p.floor(p.random(list.length))]
	let word = ""
	const syllables = p.floor(p.random(2, 5))
	for (let i = 0; i < syllables; i++) word += pick(ONSETS) + pick(VOWELS)
	return word + pick(CODAS)
}

const randomCase = (p: p5, word: string): string => {
	const roll = p.random(1)
	if (roll < 0.45) return word.toUpperCase()
	if (roll < 0.55) return word[0].toUpperCase() + word.slice(1)
	return word.toLowerCase()
}

// The word in black, as large as the canvas allows, with its font size
const renderMask = (
	p: p5,
	word: string,
	w: number,
	h: number,
	layout: Layout,
): { mask: HTMLCanvasElement; size: number } => {
	const font = FONTS[p.floor(p.random(FONTS.length))]
	const spacing = p.random(1) < 0.3 ? p.random(-0.04, 0.25) : 0
	const mask = document.createElement("canvas")
	mask.width = w
	mask.height = h
	const ctx = mask.getContext("2d", { willReadFrequently: true })
	if (!ctx) throw new Error("No 2D context for the word mask")
	const setFont = (size: number): void => {
		ctx.font = `${font[0]} ${size}px ${font[1]}`
		ctx.letterSpacing = `${size * spacing}px`
	}
	ctx.fillStyle = "#000"
	ctx.textAlign = "center"
	setFont(100)
	const metrics = ctx.measureText(word)
	const wordW = metrics.width / 100
	const wordH =
		Math.max(
			metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent,
			1,
		) / 100
	// Vertical offset from the middle of the ink to the baseline, per pixel of font size
	const centerY =
		(metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 200
	// Font size that fits the word in a box of bw x bh
	const fit = (bw: number, bh: number): number =>
		Math.min(bw / wordW, bh / wordH)

	if (layout === "single") {
		const size = fit(w, h) * p.random(0.6, 0.9)
		setFont(size)
		ctx.translate(
			w / 2 + p.random(-0.05, 0.05) * w,
			h / 2 + size * centerY + p.random(-0.05, 0.05) * h,
		)
		ctx.rotate(p.random(1) < 0.3 ? p.random(-0.12, 0.12) : 0)
		ctx.fillText(word, 0, 0)
		return { mask, size }
	}

	if (layout === "rows") {
		// Lines of the repeated word, each shifted, over a block that covers the canvas at any angle
		const rows = p.floor(p.random(3, 12))
		const lineH = h / rows
		const size = fit(Number.POSITIVE_INFINITY, lineH * p.random(0.6, 0.9))
		setFont(size)
		const gap = size * p.random(0.2, 1)
		const pitch = wordW * size + gap
		const angle =
			p.random(1) < 0.65 ? 0 : p.random([-1, 1]) * p.random(0.1, 0.5)
		const span = Math.hypot(w, h)
		const stagger = p.random(1)
		ctx.translate(w / 2, h / 2)
		ctx.rotate(angle)
		for (let y = -span / 2; y < span / 2 + lineH; y += lineH) {
			const shift = (p.random(1) < stagger ? p.random(1) : 0) * pitch
			for (let x = -span / 2 - shift; x < span / 2 + pitch; x += pitch) {
				ctx.fillText(word, x + pitch / 2, y + size * centerY)
			}
		}
		return { mask, size }
	}

	// Scatter: copies from large to small, at random places and angles
	const count = p.floor(p.random(6, 40))
	const largest = fit(w, h) * p.random(0.3, 0.7)
	const smallest = largest * p.random(0.1, 0.35)
	const turns = p.random(1) < 0.5
	let total = 0
	for (let i = 0; i < count; i++) {
		const size = largest + (smallest - largest) * (i / (count - 1)) ** 0.6
		total += size
		setFont(size)
		ctx.save()
		ctx.translate(p.random(w), p.random(h))
		ctx.rotate(
			turns ? p.random(p.TWO_PI) : p.random([0, 0, 0, p.HALF_PI, -p.HALF_PI]),
		)
		ctx.fillText(word, 0, size * centerY)
		ctx.restore()
	}
	return { mask, size: total / count }
}

const signedField = (
	mask: HTMLCanvasElement,
	w: number,
	h: number,
): Float32Array => {
	const ctx = mask.getContext("2d", { willReadFrequently: true })
	if (!ctx) throw new Error("No 2D context for the word mask")
	const data = ctx.getImageData(0, 0, w, h).data
	const inside = new Uint8Array(w * h)
	for (let i = 0; i < w * h; i++) inside[i] = data[i * 4 + 3] > 127 ? 1 : 0
	const outside = distanceTo(inside, w, h, 1)
	const within = distanceTo(inside, w, h, 0)
	const field = new Float32Array(w * h)
	for (let i = 0; i < w * h; i++) field[i] = outside[i] - within[i]
	return field
}

// Called once per frame until it returns true: for pieces that grow over many frames. It should
// stop itself after about FRAME_BUDGET_MS.
export type Step = () => boolean

export const FRAME_BUDGET_MS = 30

/**
 * The sketch of a nu_word piece: fetches a word for every seed, builds its mask and field,
 * laid out one of `layouts`, then hands them to `draw`, which runs after p.randomSeed(seed). A `draw` that returns a step
 * goes on over the following frames, with the context set up the same way.
 */
export const wordSketch =
	(
		algorithmName: string,
		draw: (scene: WordScene) => Step | undefined,
		// Drawn at random: repeat a layout to make it likelier
		layouts: Layout[] = ["single"],
	) =>
	(p: p5): void => {
		let seed: number
		let colors: string[] = []
		let context: CanvasRenderingContext2D
		// Each generation gets a number, so a late answer from the generator is dropped
		let generation = 0
		let step: Step | null = null

		p.setup = async (): Promise<void> => {
			const dimensions = getCanvasDimensions(p)
			p.createCanvas(dimensions.width, dimensions.height, p.P2D)
			p.pixelDensity(2)
			context = p.drawingContext as CanvasRenderingContext2D
			colors = await getColorPalette()
			seed = p.floor(p.random(999999))
			generate()
		}

		// Runs `fn` with the context in CSS pixels
		const inCssPixels = <T>(fn: () => T): T => {
			context.save()
			context.setTransform(1, 0, 0, 1, 0, 0)
			const density = p.pixelDensity()
			context.scale(density, density)
			const result = fn()
			context.restore()
			return result
		}

		p.draw = (): void => {
			if (!step) return
			const current = step
			if (inCssPixels(current)) {
				step = null
				context.canvas.dataset.done = "true"
			}
		}

		const generate = async (): Promise<void> => {
			const current = ++generation
			step = null
			context.canvas.dataset.done = "false"
			// Chosen outside the seed, like the word itself
			const language: WordLanguage = Math.random() < 0.5 ? "en" : "fr"
			const fetched = await getRandomWord(language)
			if (current !== generation) return
			p.randomSeed(seed)
			const w = p.width
			const h = p.height
			const word = randomCase(p, fetched ?? inventWord(p))
			const inks = p.shuffle(paletteToRgb(p, colors))
			const layout = layouts[p.floor(p.random(layouts.length))]
			const { mask, size } = renderMask(p, word, w, h, layout)
			const field = signedField(mask, w, h)
			const next = inCssPixels(() =>
				draw({ p, context, w, h, word, layout, mask, field, size, inks }),
			)
			if (next) step = next
			else context.canvas.dataset.done = "true"
		}

		p.keyPressed = setupKeyboardControls(p, {
			generateFn: () => {
				seed = p.floor(p.random(999999))
				generate()
			},
			algorithmName,
		})
	}
