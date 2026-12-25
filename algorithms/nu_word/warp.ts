import p5 from "p5"
import { simplexNoise } from "../../helpers/index.ts"
import { gradientColor, type Rgb } from "../../helpers/paletteGradient.ts"
import {
	drawPixels,
	FRAME_BUDGET_MS,
	type Step,
	sampleField,
	type WordScene,
	wordSketch,
} from "./wordField.ts"

// An invented word (see wordField.ts), alone or set in lines, seen through domain warping: each
// pixel looks up the word at a place pushed by noise, itself pushed by noise (f(p + f(p + f(p)))).
// From a strong ripple to marbled ribbons where no letter survives. Past the canvas's edges the
// word is mirrored, so the warp pulls in reflected copies. The letters are filled with a
// gradient that follows the warp, or the distance to them is drawn as bands.

const CELL = 3

const draw = (scene: WordScene): Step => {
	const { p, context, w, h, field, size, inks } = scene
	const scale = p.random(0.0008, 0.004)
	const octaves = p.floor(p.random(2, 5))
	// Pixels of displacement, from a strong ripple to a scramble
	const strength = size * Math.exp(p.random(Math.log(0.5), Math.log(6)))
	const levels = p.random(1) < 0.5 ? 2 : 1
	const bands = p.random(1) < 0.4
	const band = size * p.random(0.04, 0.15)
	const exponent = p.random(0.7, 2)
	const paper = inks[0]
	const letterInks = inks.slice(1)
	const ox = p.random(1000)
	const oy = p.random(1000)

	const fbm = (x: number, y: number, offset: number): number => {
		let v = 0
		let amplitude = 0.5
		let frequency = scale
		for (let o = 0; o < octaves; o++) {
			v +=
				amplitude *
				simplexNoise(ox + offset + x * frequency, oy - offset + y * frequency)
			amplitude *= 0.5
			frequency *= 2.03
		}
		return v
	}

	// Warp offsets on a grid of CELL pixels, and the inner warp's value for the colors
	const gw = Math.ceil(w / CELL) + 1
	const gh = Math.ceil(h / CELL) + 1
	const dx = new Float32Array(gw * gh)
	const dy = new Float32Array(gw * gh)
	const tone = new Float32Array(gw * gh)
	for (let j = 0; j < gh; j++) {
		for (let i = 0; i < gw; i++) {
			const x = i * CELL
			const y = j * CELL
			let qx = fbm(x, y, 0)
			let qy = fbm(x, y, 52.3)
			if (levels === 2) {
				const s = strength * 0.5
				const rx = fbm(x + s * qx, y + s * qy, 17.1)
				const ry = fbm(x + s * qx, y + s * qy, 91.7)
				tone[j * gw + i] = Math.hypot(qx, qy)
				qx = rx
				qy = ry
			} else tone[j * gw + i] = fbm(x, y, 33.3)
			dx[j * gw + i] = qx * strength
			dy[j * gw + i] = qy * strength
		}
	}

	// Mirrored past the edges
	const reflect = (v: number, size: number): number => {
		const period = 2 * (size - 1)
		const m = ((v % period) + period) % period
		return m < size - 1 ? m : period - m
	}

	const pixels = new Uint8ClampedArray(w * h * 4)
	let row = 0
	return (): boolean => {
		const began = performance.now()
		while (row < h && performance.now() - began < FRAME_BUDGET_MS) {
			const fy = row / CELL
			const j0 = Math.min(gh - 2, Math.floor(fy))
			const ty = fy - j0
			for (let x = 0; x < w; x++) {
				const fx = x / CELL
				const i0 = Math.min(gw - 2, Math.floor(fx))
				const tx = fx - i0
				const k = j0 * gw + i0
				const lerp = (a: Float32Array): number =>
					(a[k] * (1 - tx) + a[k + 1] * tx) * (1 - ty) +
					(a[k + gw] * (1 - tx) + a[k + gw + 1] * tx) * ty
				const sx = reflect(x + lerp(dx), w)
				const sy = reflect(row + lerp(dy), h)
				const d = sampleField(field, w, h, sx, sy)
				let c: Rgb
				if (bands) {
					const kBand = Math.floor(d / band)
					c = inks[((kBand % inks.length) + inks.length) % inks.length]
				} else if (d < 0) {
					const v = (lerp(tone) * 2 + 1) * letterInks.length
					c = gradientColor(letterInks, v, exponent)
				} else {
					// A soft edge over one pixel
					c = paper
				}
				const o = (row * w + x) * 4
				const edge = bands ? 1 : Math.min(1, Math.max(0, d))
				if (!bands && edge > 0 && edge < 1) {
					const v = (lerp(tone) * 2 + 1) * letterInks.length
					const ink = gradientColor(letterInks, v, exponent)
					c = [
						ink[0] + (paper[0] - ink[0]) * edge,
						ink[1] + (paper[1] - ink[1]) * edge,
						ink[2] + (paper[2] - ink[2]) * edge,
					]
				}
				pixels[o] = c[0]
				pixels[o + 1] = c[1]
				pixels[o + 2] = c[2]
				pixels[o + 3] = 255
			}
			row++
		}
		drawPixels(context, pixels, w, h, w, h)
		return row >= h
	}
}

const sketch = wordSketch("nu_word/warp", draw, ["single", "rows", "rows"])

new p5(sketch)
