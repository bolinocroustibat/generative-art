import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { paletteToRgb, type Rgb } from "../../helpers/paletteGradient.ts"

// Slime mould. Agents on a grid each look ahead at three points, turn toward the strongest
// trail of their own species (and away from the others'), step forward and lay trail.
// The trails blur and fade every step, and the agents gather into a network of veins.
// One to three species, each with its color; after a few hundred steps the trails are
// tone-mapped over the paper at full resolution. Drawn over frames.

const STEPS_PER_FRAME = 3

type Species = {
	trail: Float32Array
	next: Float32Array
	color: Rgb
	sensorAngle: number
	sensorDistance: number
	turn: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D
	let gw = 0
	let gh = 0
	let species: Species[] = []
	// Agents as parallel arrays: position, heading, species
	let ax = new Float32Array(0)
	let ay = new Float32Array(0)
	let ah = new Float32Array(0)
	let as = new Uint8Array(0)
	let paper: Rgb = [255, 255, 255]
	let steps = 0
	let totalSteps = 0
	let running = false
	let decay = 0.9
	// Share of the 3 x 3 blur mixed into the trail at each step
	let diffusion = 0.3
	// Fast generator for the agents' wandering, seeded with the picture
	let state = 1
	const wander = (): number => {
		state = (Math.imul(state, 1664525) + 1013904223) >>> 0
		return state / 4294967296
	}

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

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const cell = 1.6 * (p.height / 960)
		gw = Math.ceil(p.width / cell)
		gh = Math.ceil(p.height / cell)
		const n = gw * gh

		const sorted = paletteToRgb(p, colors).sort(
			(a, b) => luminance(a) - luminance(b),
		)
		// Dark paper with light veins, or the reverse
		const dark = p.random(1) < 0.65
		paper = dark ? sorted[0] : sorted[sorted.length - 1]
		const inks = p.shuffle(dark ? sorted.slice(1) : sorted.slice(0, -1))
		const count = Math.min(inks.length, p.random([1, 2, 2, 3]))

		species = []
		for (let s = 0; s < count; s++) {
			species.push({
				trail: new Float32Array(n),
				next: new Float32Array(n),
				color: inks[s],
				sensorAngle: p.radians(p.random(30, 60)),
				sensorDistance: p.random(9, 20),
				turn: p.radians(p.random(12, 25)),
			})
		}
		decay = p.random(0.8, 0.9)
		diffusion = p.random(0.2, 0.5)
		state = p.floor(p.random(4294967296)) >>> 0

		// Agents start in one of a few layouts
		const agents = Math.round(n * p.random(0.12, 0.25))
		ax = new Float32Array(agents)
		ay = new Float32Array(agents)
		ah = new Float32Array(agents)
		as = new Uint8Array(agents)
		const layout = p.random(["disc", "ring", "scatter", "scatter"])
		const r0 = Math.min(gw, gh) * p.random(0.35, 0.5)
		for (let i = 0; i < agents; i++) {
			let x = p.random(gw)
			let y = p.random(gh)
			let h = p.random(p.TWO_PI)
			if (layout === "disc") {
				const a = p.random(p.TWO_PI)
				const r = Math.sqrt(p.random(1)) * r0
				x = gw / 2 + Math.cos(a) * r
				y = gh / 2 + Math.sin(a) * r
				h = a + p.PI
			} else if (layout === "ring") {
				const a = p.random(p.TWO_PI)
				const r = r0 + p.random(-4, 4)
				x = gw / 2 + Math.cos(a) * r
				y = gh / 2 + Math.sin(a) * r
				h = a + p.HALF_PI * (p.random(1) < 0.5 ? 1 : -1)
			}
			ax[i] = (x + gw) % gw
			ay[i] = (y + gh) % gh
			ah[i] = h
			as[i] = i % count
		}

		steps = 0
		totalSteps = p.floor(p.random(350, 600))
		context.canvas.dataset.done = "false"
		running = true
		p.loop()
	}

	const wrapIndex = (x: number, y: number): number => {
		const i = ((Math.floor(x) % gw) + gw) % gw
		const j = ((Math.floor(y) % gh) + gh) % gh
		return j * gw + i
	}

	// Own trail minus the others' at a grid position
	const sense = (s: number, x: number, y: number): number => {
		const k = wrapIndex(x, y)
		let value = 0
		for (let o = 0; o < species.length; o++) {
			value += o === s ? species[o].trail[k] : -species[o].trail[k] * 0.6
		}
		return value
	}

	const step = (): void => {
		const count = ax.length
		for (let i = 0; i < count; i++) {
			const s = as[i]
			const sp = species[s]
			const x = ax[i]
			const y = ay[i]
			let h = ah[i]
			const d = sp.sensorDistance
			const a = sp.sensorAngle
			const front = sense(s, x + Math.cos(h) * d, y + Math.sin(h) * d)
			const left = sense(s, x + Math.cos(h - a) * d, y + Math.sin(h - a) * d)
			const right = sense(s, x + Math.cos(h + a) * d, y + Math.sin(h + a) * d)
			if (front > left && front > right) {
				// Keep going
			} else if (front < left && front < right) {
				h += wander() < 0.5 ? sp.turn : -sp.turn
			} else if (left > right) {
				h -= sp.turn
			} else if (right > left) {
				h += sp.turn
			}
			// A little wandering keeps the network from freezing
			h += (wander() - 0.5) * 0.2
			const nx = (x + Math.cos(h) + gw) % gw
			const ny = (y + Math.sin(h) + gh) % gh
			ax[i] = nx
			ay[i] = ny
			ah[i] = h
			sp.trail[wrapIndex(nx, ny)] += 1
		}
		// Blur each trail with its eight neighbours and let it fade
		for (const sp of species) {
			const t = sp.trail
			const out = sp.next
			for (let j = 0; j < gh; j++) {
				const jm = ((j - 1 + gh) % gh) * gw
				const j0 = j * gw
				const jp = ((j + 1) % gh) * gw
				for (let i = 0; i < gw; i++) {
					const im = (i - 1 + gw) % gw
					const ip = (i + 1) % gw
					const sum =
						t[jm + im] +
						t[jm + i] +
						t[jm + ip] +
						t[j0 + im] +
						t[j0 + i] +
						t[j0 + ip] +
						t[jp + im] +
						t[jp + i] +
						t[jp + ip]
					const c = t[j0 + i]
					out[j0 + i] = (c + (sum / 9 - c) * diffusion) * decay
				}
			}
			sp.next = t
			sp.trail = out
		}
	}

	// Trails over the paper; `scale` device pixels per output pixel
	const render = (scale: number): void => {
		const width = Math.ceil(context.canvas.width / scale)
		const height = Math.ceil(context.canvas.height / scale)
		const image = new ImageData(width, height)
		const out = image.data
		// Tone mapping scaled by each trail's mean, so dense and sparse trails both read
		const gains = species.map((sp) => {
			let sum = 0
			for (let k = 0; k < sp.trail.length; k++) sum += sp.trail[k]
			return 0.6 / Math.max(1e-6, sum / sp.trail.length)
		})
		for (let y = 0; y < height; y++) {
			const fy = Math.min(gh - 1.001, (y / height) * gh)
			const j = Math.floor(fy)
			const ty = fy - j
			for (let x = 0; x < width; x++) {
				const fx = Math.min(gw - 1.001, (x / width) * gw)
				const i = Math.floor(fx)
				const tx = fx - i
				let r = paper[0]
				let g = paper[1]
				let b = paper[2]
				for (let si = 0; si < species.length; si++) {
					const sp = species[si]
					const t = sp.trail
					const k = j * gw + i
					const v =
						(t[k] * (1 - tx) + t[k + 1] * tx) * (1 - ty) +
						(t[k + gw] * (1 - tx) + t[k + gw + 1] * tx) * ty
					const a = 1 - Math.exp(-v * gains[si])
					r += (sp.color[0] - r) * a
					g += (sp.color[1] - g) * a
					b += (sp.color[2] - b) * a
				}
				const o = (y * width + x) * 4
				out[o] = r
				out[o + 1] = g
				out[o + 2] = b
				out[o + 3] = 255
			}
		}
		const small = new OffscreenCanvas(width, height)
		small.getContext("2d")?.putImageData(image, 0, 0)
		context.save()
		context.setTransform(1, 0, 0, 1, 0, 0)
		context.drawImage(small, 0, 0, context.canvas.width, context.canvas.height)
		context.restore()
	}

	p.draw = (): void => {
		if (!running) return
		for (let i = 0; i < STEPS_PER_FRAME && steps < totalSteps; i++, steps++) {
			step()
		}
		if (steps >= totalSteps) {
			running = false
			render(1)
			p.noLoop()
			context.canvas.dataset.done = "true"
		} else if (p.frameCount % 5 === 0) {
			render(4)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_physarum",
	})
}

new p5(sketch)
