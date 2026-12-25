import p5 from "p5"
import { simplexNoise } from "../../helpers/index.ts"
import type { Rgb } from "../../helpers/paletteGradient.ts"
import {
	drawPixels,
	FRAME_BUDGET_MS,
	type Step,
	sampleField,
	type WordScene,
	wordSketch,
} from "./wordField.ts"

// An invented word (see wordField.ts), alone or scattered, coming apart into filaments.
// Thousands of particles start on the letters' edges (or inside them) and follow a curl-noise
// flow, mixed with a push away from the letters, leaving faint translucent trails. The word
// frays into smoke, hair or tendrils depending on the flow's scale and how long the particles
// live. Each particle keeps the color of the letter it left.

const CELL = 3

const draw = (scene: WordScene): Step => {
	const { p, context, w, h, field, size, inks } = scene
	const count = p.floor(p.random(4000, 14000))
	// Particle steps capped so a picture takes seconds, not minutes
	const life = Math.min(p.floor(p.random(120, 600)), Math.floor(4e6 / count))
	const speed = p.random(0.6, 2)
	const scale = p.random(0.0015, 0.008)
	const octaves = p.floor(p.random(1, 4))
	// Share of the motion that pushes away from the letters rather than following the noise
	const repel = p.random(0, 0.6)
	const fromInside = p.random(1) < 0.3
	const alpha = p.random(0.03, 0.15)
	const keepWord = p.random(1) < 0.4
	const ox = p.random(1000)
	const oy = p.random(1000)
	const paper = inks[0]
	const trailInks = inks.slice(1)
	// Colors follow the starting x, in bands, or come at random
	const byPosition = p.random(1) < 0.6
	const bands = p.random(1, 5)

	// Trails are blended by hand into a buffer at `res` buffer pixels per CSS pixel: thousands of
	// translucent canvas strokes per frame stall the browser
	const res = p.random([1, 2, 2])
	const bw = w * res
	const bh = h * res
	const pixels = new Uint8ClampedArray(bw * bh * 4)
	const ghost = keepWord ? p.random(0.1, 0.35) : 0
	for (let y = 0; y < bh; y++) {
		for (let x = 0; x < bw; x++) {
			const o = (y * bw + x) * 4
			const inside = field[Math.floor(y / res) * w + Math.floor(x / res)] < 0
			const t = inside ? ghost : 0
			pixels[o] = paper[0] + (inks[1][0] - paper[0]) * t
			pixels[o + 1] = paper[1] + (inks[1][1] - paper[1]) * t
			pixels[o + 2] = paper[2] + (inks[1][2] - paper[2]) * t
			pixels[o + 3] = 255
		}
	}

	const xs = new Float32Array(count)
	const ys = new Float32Array(count)
	const colors: Rgb[] = []
	const edge = Math.max(1.5, size * 0.01)
	for (let i = 0; i < count; i++) {
		// Rejection sampling of a start on the edge or inside
		let x = 0
		let y = 0
		for (let tries = 0; tries < 2000; tries++) {
			x = p.random(w)
			y = p.random(h)
			const d = field[Math.floor(y) * w + Math.floor(x)]
			if (fromInside ? d < 0 : Math.abs(d) < edge) break
		}
		xs[i] = x
		ys[i] = y
		const ink = byPosition
			? trailInks[
					Math.floor((x / w) * bands * trailInks.length) % trailInks.length
				]
			: trailInks[p.floor(p.random(trailInks.length))]
		colors.push(ink)
	}
	const potential = (x: number, y: number): number => {
		let v = 0
		let amplitude = 1
		let frequency = scale
		for (let o = 0; o < octaves; o++) {
			v += amplitude * simplexNoise(ox + x * frequency, oy + y * frequency)
			amplitude *= 0.5
			frequency *= 2
		}
		return v
	}

	// The flow, as unit vectors on a grid of CELL pixels: the curl of the noise potential (a flow
	// without sources or sinks) mixed with the field's gradient, which points away from the letters
	const gw = Math.ceil(w / CELL) + 1
	const gh = Math.ceil(h / CELL) + 1
	const flowX = new Float32Array(gw * gh)
	const flowY = new Float32Array(gw * gh)
	for (let j = 0; j < gh; j++) {
		for (let i = 0; i < gw; i++) {
			const x = i * CELL
			const y = j * CELL
			const here = potential(x, y)
			const cx = potential(x, y + 1) - here
			const cy = here - potential(x + 1, y)
			const cl = Math.hypot(cx, cy) || 1
			const gx =
				sampleField(field, w, h, x + 1, y) - sampleField(field, w, h, x - 1, y)
			const gy =
				sampleField(field, w, h, x, y + 1) - sampleField(field, w, h, x, y - 1)
			const gl = Math.hypot(gx, gy) || 1
			const vx = (cx / cl) * (1 - repel) + (gx / gl) * repel
			const vy = (cy / cl) * (1 - repel) + (gy / gl) * repel
			const vl = Math.hypot(vx, vy) || 1
			flowX[j * gw + i] = vx / vl
			flowY[j * gw + i] = vy / vl
		}
	}

	const blend = (x: number, y: number, c: Rgb): void => {
		const px = Math.floor(x * res)
		const py = Math.floor(y * res)
		if (px < 0 || py < 0 || px >= bw || py >= bh) return
		const o = (py * bw + px) * 4
		pixels[o] += (c[0] - pixels[o]) * alpha
		pixels[o + 1] += (c[1] - pixels[o + 1]) * alpha
		pixels[o + 2] += (c[2] - pixels[o + 2]) * alpha
	}
	// Sub-steps so a trail leaves no gaps between buffer pixels
	const substeps = Math.ceil(speed * res * 1.5)

	let age = 0
	return (): boolean => {
		const began = performance.now()
		while (performance.now() - began < FRAME_BUDGET_MS && age < life) {
			for (let i = 0; i < count; i++) {
				const x = xs[i]
				const y = ys[i]
				// Bilinear lookup of the flow
				const fx = Math.min(gw - 1.001, Math.max(0, x / CELL))
				const fy = Math.min(gh - 1.001, Math.max(0, y / CELL))
				const i0 = Math.floor(fx)
				const j0 = Math.floor(fy)
				const tx = fx - i0
				const ty = fy - j0
				const k = j0 * gw + i0
				const vx =
					((flowX[k] * (1 - tx) + flowX[k + 1] * tx) * (1 - ty) +
						(flowX[k + gw] * (1 - tx) + flowX[k + gw + 1] * tx) * ty) *
					speed
				const vy =
					((flowY[k] * (1 - tx) + flowY[k + 1] * tx) * (1 - ty) +
						(flowY[k + gw] * (1 - tx) + flowY[k + gw + 1] * tx) * ty) *
					speed
				const c = colors[i]
				for (let sstep = 1; sstep <= substeps; sstep++) {
					blend(x + (vx * sstep) / substeps, y + (vy * sstep) / substeps, c)
				}
				xs[i] = x + vx
				ys[i] = y + vy
			}
			age++
		}
		drawPixels(context, pixels, bw, bh, w, h)
		return age >= life
	}
}

const sketch = wordSketch("nu_word/filaments", draw, [
	"single",
	"single",
	"scatter",
])

new p5(sketch)
