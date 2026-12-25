import p5 from "p5"
import { gradientColor } from "../../helpers/paletteGradient.ts"
import {
	drawPixels,
	FRAME_BUDGET_MS,
	type Step,
	type WordScene,
	wordSketch,
} from "./wordField.ts"

// Gray-Scott reaction-diffusion seeded by an invented word (see wordField.ts), alone, in lines
// or scattered. A grid starts full of chemical A; the letters (their fill or their outline)
// start full of B, which feeds on A and spreads. Each seed picks feed and kill rates from a
// family of regimes (coral, mazes, spots that split, worms, waves) and stops at a random step,
// from patterns that still trace the letters to patterns that have swallowed the page. The
// amount of B is colored along the palette.

// Feed and kill rates of known regimes
const REGIMES: [number, number][] = [
	[0.0545, 0.062], // coral
	[0.029, 0.057], // mazes
	[0.0367, 0.0649], // splitting spots
	[0.078, 0.061], // worms
	[0.039, 0.058], // labyrinth
	[0.025, 0.06], // pulsing spots
	[0.014, 0.054], // waves
]

const draw = (scene: WordScene): Step => {
	const { p, context, w, h, field, size, inks } = scene
	const cell = p.random([2, 2, 3])
	const gw = Math.ceil(w / cell)
	const gh = Math.ceil(h / cell)
	const n = gw * gh
	let [baseFeed, baseKill] = REGIMES[p.floor(p.random(REGIMES.length))]
	// Rates drift across the page, so regimes can meet
	const drift = p.random(1) < 0.5 ? p.random(0.002, 0.008) : 0
	const angle = p.random(p.TWO_PI)
	// Log-uniform: early stops keep the letters, late ones have swallowed the page
	const steps = Math.floor(Math.exp(p.random(Math.log(250), Math.log(6000))))
	const outline = p.random(1) < 0.35
	const thickness = Math.max(size * p.random(0.01, 0.04), cell * 2)
	const exponent = p.random(0.6, 2)
	const spread = p.random(1, 3)
	let a = new Float32Array(n).fill(1)
	let b = new Float32Array(n)
	let a2 = new Float32Array(n)
	let b2 = new Float32Array(n)
	const feed = new Float32Array(n)
	const kill = new Float32Array(n)
	const noise = Array.from({ length: n }, () => p.random(-0.05, 0.05))
	const seed = (): void => {
		a.fill(1)
		b.fill(0)
		for (let j = 0; j < gh; j++) {
			for (let i = 0; i < gw; i++) {
				const k = j * gw + i
				const x = Math.min(w - 1, i * cell)
				const y = Math.min(h - 1, j * cell)
				const d = field[y * w + x]
				const seeded = outline ? Math.abs(d) < thickness : d < 0
				if (seeded) {
					a[k] = 0.5 + noise[k]
					b[k] = 0.25 - noise[k]
				}
				const t =
					((x - w / 2) * Math.cos(angle) + (y - h / 2) * Math.sin(angle)) /
					Math.hypot(w, h)
				feed[k] = baseFeed + t * drift
				kill[k] = baseKill + t * drift * 0.3
			}
		}
	}
	seed()
	const pixels = new Uint8ClampedArray(n * 4)
	let done = 0

	const iterate = (): void => {
		for (let j = 0; j < gh; j++) {
			const up = (j === 0 ? gh - 1 : j - 1) * gw
			const down = (j === gh - 1 ? 0 : j + 1) * gw
			const row = j * gw
			for (let i = 0; i < gw; i++) {
				const left = i === 0 ? gw - 1 : i - 1
				const right = i === gw - 1 ? 0 : i + 1
				const k = row + i
				const lapA =
					(a[row + left] + a[row + right] + a[up + i] + a[down + i]) * 0.2 +
					(a[up + left] + a[up + right] + a[down + left] + a[down + right]) *
						0.05 -
					a[k]
				const lapB =
					(b[row + left] + b[row + right] + b[up + i] + b[down + i]) * 0.2 +
					(b[up + left] + b[up + right] + b[down + left] + b[down + right]) *
						0.05 -
					b[k]
				const abb = a[k] * b[k] * b[k]
				a2[k] = a[k] + lapA - abb + feed[k] * (1 - a[k])
				b2[k] = b[k] + lapB * 0.5 + abb - (kill[k] + feed[k]) * b[k]
			}
		}
		;[a, a2] = [a2, a]
		;[b, b2] = [b2, b]
	}

	const render = (): void => {
		for (let k = 0; k < n; k++) {
			const v = Math.min(1, Math.max(0, b[k] * spread * 2.5))
			const c = gradientColor(inks, v * (inks.length - 1) * 0.999, exponent)
			pixels[k * 4] = c[0]
			pixels[k * 4 + 1] = c[1]
			pixels[k * 4 + 2] = c[2]
			pixels[k * 4 + 3] = 255
		}
		drawPixels(context, pixels, gw, gh, w, h)
	}

	return (): boolean => {
		const began = performance.now()
		while (performance.now() - began < FRAME_BUDGET_MS && done < steps) {
			iterate()
			done++
			// Some regimes die out from a small seed: start over as coral, which does not (seed() sets
			// the rates)
			if (done % 50 === 0 && b.every((v) => v < 0.02)) {
				;[baseFeed, baseKill] = REGIMES[0]
				seed()
				done = 0
			}
		}
		render()
		return done >= steps
	}
}

const sketch = wordSketch("nu_word/reaction", draw, [
	"single",
	"rows",
	"scatter",
])

new p5(sketch)
