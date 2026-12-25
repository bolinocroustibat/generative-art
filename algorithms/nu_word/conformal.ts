import p5 from "p5"
import type { Rgb } from "../../helpers/paletteGradient.ts"
import {
	drawPixels,
	FRAME_BUDGET_MS,
	type Step,
	sampleField,
	type WordScene,
	wordSketch,
} from "./wordField.ts"

// An invented word (see wordField.ts) tiled over the complex plane and seen through a
// conformal map: powers, inversion, Möbius transforms, sine, or a logarithmic spiral (the
// Droste effect), sometimes two in a row. Copies of the word swirl around poles, shrink into
// spirals, and bend into kaleidoscopes, keeping their angles everywhere. Each copy takes a
// palette color, and the background alternates between two.

type Complex = [number, number]
type Map = (z: Complex) => Complex

const mul = (a: Complex, b: Complex): Complex => [
	a[0] * b[0] - a[1] * b[1],
	a[0] * b[1] + a[1] * b[0],
]
const div = (a: Complex, b: Complex): Complex => {
	const d = b[0] * b[0] + b[1] * b[1] || 1e-12
	return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]
}
const add = (a: Complex, b: Complex): Complex => [a[0] + b[0], a[1] + b[1]]

const smoothstep = (a: number, b: number, v: number): number => {
	const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
	return t * t * (3 - 2 * t)
}

const RES = 2

const draw = (scene: WordScene): Step => {
	const { p, context, w, h, field, inks } = scene
	const wordInks = inks.slice(2).length > 0 ? inks.slice(2) : inks.slice(1)
	// In a spiral, colors follow the rings so they close across the turn
	let byRing = false
	const pick = (): Map => {
		const kind = p.random([
			"power",
			"inverse",
			"mobius",
			"sine",
			"spiral",
			"spiral",
		])
		if (kind === "power") {
			const n = p.floor(p.random(2, 5))
			return (z) => {
				let r: Complex = z
				for (let i = 1; i < n; i++) r = mul(r, z)
				return r
			}
		}
		if (kind === "inverse") {
			const c: Complex = [p.random(-0.3, 0.3), p.random(-0.3, 0.3)]
			return (z) => div([1, 0], add(z, c))
		}
		if (kind === "mobius") {
			const r = (): Complex => [p.random(-1, 1), p.random(-1, 1)]
			const [a, b, c, d] = [r(), r(), r(), r()]
			return (z) => div(add(mul(a, z), b), add(mul(c, z), d))
		}
		if (kind === "sine") {
			const k = p.random(1, 3)
			return (z) => {
				const x = z[0] * k
				const y = z[1] * k
				return [Math.sin(x) * Math.cosh(y), Math.cos(x) * Math.sinh(y)]
			}
		}
		// Log-polar: rings of copies around the center, sheared into a spiral by a whole number
		// of tiles per turn, so the turn closes on itself. The shear is a multiple of the number
		// of colors, and copies plus shear is even, so colors and the checkerboard close too.
		byRing = true
		const shear = wordInks.length * p.floor(p.random(-1, 2))
		let copies = p.floor(p.random(3, 12))
		if ((copies + shear) % 2 !== 0) copies++
		return (z) => {
			const angle = Math.atan2(z[1], z[0]) / p.TWO_PI
			const radius = Math.log(Math.hypot(z[0], z[1]) || 1e-12)
			return [radius * (copies / p.TWO_PI) + angle * shear, angle * copies]
		}
	}
	const first = pick()
	const second = p.random(1) < 0.3 ? pick() : null
	const map: Map = second ? (z) => second(first(z)) : first
	const zoom = Math.exp(p.random(Math.log(0.6), Math.log(3)))
	const tile = p.random(0.5, 2)
	const rotation = p.random(p.TWO_PI)
	const [paperA, paperB] = [inks[0], inks[1 % inks.length]]
	const twoTone = p.random(1) < 0.5
	// Average color, shown where copies shrink below a pixel
	const mean: Rgb = [0, 1, 2].map(
		(c) => inks.reduce((sum, ink) => sum + ink[c], 0) / inks.length,
	) as Rgb
	const aspect = h / w
	const cos = Math.cos(rotation)
	const sin = Math.sin(rotation)

	// Tile coordinates (in tiles) of the canvas point (x, y)
	const toTile = (x: number, y: number): Complex => {
		const r = Math.min(w, h) / 2
		const zx = ((x - w / 2) / r) * zoom
		const zy = ((y - h / 2) / r) * zoom
		const m = map([zx * cos - zy * sin, zx * sin + zy * cos])
		return [m[0] * tile, (m[1] * tile) / aspect]
	}

	const bw = w * RES
	const bh = h * RES
	const pixels = new Uint8ClampedArray(bw * bh * 4)
	let row = 0
	return (): boolean => {
		const began = performance.now()
		while (row < bh && performance.now() - began < FRAME_BUDGET_MS) {
			const y = row / RES
			for (let px = 0; px < bw; px++) {
				const x = px / RES
				const [u, v] = toTile(x, y)
				const [u2, v2] = toTile(x + 1 / RES, y)
				const iu = Math.floor(u)
				const iv = Math.floor(v)
				const sx = (u - iu) * w
				const sy = (v - iv) * h
				// Tile pixels per buffer pixel: the map's local stretch
				const stretch = Math.hypot((u2 - u) * w, (v2 - v) * h) || 1e-6
				const d = sampleField(field, w, h, sx, sy)
				const coverage = Math.min(1, Math.max(0, 0.5 - d / stretch))
				const hash = byRing ? iu : Math.abs((iu * 73856093) ^ (iv * 19349663))
				const n = wordInks.length
				const ink = wordInks[((hash % n) + n) % n]
				const paper = twoTone && Math.abs(iu + iv) % 2 === 1 ? paperB : paperA
				const blur = Number.isFinite(stretch)
					? smoothstep(w * 0.05, w * 0.3, stretch)
					: 1
				const o = (row * bw + px) * 4
				for (let c = 0; c < 3; c++) {
					const sharp = paper[c] + (ink[c] - paper[c]) * coverage
					pixels[o + c] = sharp + (mean[c] - sharp) * blur
				}
				pixels[o + 3] = 255
			}
			row++
		}
		drawPixels(context, pixels, bw, bh, w, h)
		return row >= bh
	}
}

const sketch = wordSketch("nu_word/conformal", draw)

new p5(sketch)
