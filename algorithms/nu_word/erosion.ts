import p5 from "p5"
import { simplexNoise } from "../../helpers/index.ts"
import { gradientColor } from "../../helpers/paletteGradient.ts"
import {
	drawPixels,
	FRAME_BUDGET_MS,
	type Step,
	type WordScene,
	wordSketch,
} from "./wordField.ts"

// An invented word (see wordField.ts), alone or scattered, raised into a relief and eroded by
// rain. The distance to the letters becomes a height (plateaus or ridges, on noisy ground),
// then droplets fall one by one, run downhill with some inertia, pick up sediment where they
// speed up and drop it where they slow down, carving gullies down the letters' flanks and
// fans at their feet. The terrain is seen from above: colored by height along the palette,
// shaded by a low sun, sometimes with contour lines.

const CELL = 2

const draw = (scene: WordScene): Step => {
	const { p, context, w, h, field, size, inks } = scene
	const gw = Math.ceil(w / CELL)
	const gh = Math.ceil(h / CELL)
	const n = gw * gh
	const ridges = p.random(1) < 0.35
	const soft = size * p.random(0.03, 0.15)
	const roughness = p.random(0.03, 0.15)
	const noiseScale = p.random(0.003, 0.012)
	const droplets = p.floor(p.random(60000, 220000))
	const inertia = p.random(0.02, 0.3)
	const capacity = p.random(2, 8)
	const erodeRate = p.random(0.2, 0.6)
	const depositRate = p.random(0.1, 0.4)
	const evaporation = p.random(0.005, 0.03)
	const sun = p.random(p.TWO_PI)
	const relief = p.random(1.5, 4)
	const contours = p.random(1) < 0.35 ? p.floor(p.random(8, 30)) : 0
	const exponent = p.random(0.7, 1.6)
	const ox = p.random(1000)
	const heights = new Float32Array(n)
	for (let j = 0; j < gh; j++) {
		for (let i = 0; i < gw; i++) {
			const d = field[Math.min(h - 1, j * CELL) * w + Math.min(w - 1, i * CELL)]
			const base = ridges
				? Math.exp(-((d / soft) ** 2))
				: 1 / (1 + Math.exp(d / soft))
			let noise = 0
			let amplitude = 1
			let frequency = noiseScale
			for (let o = 0; o < 4; o++) {
				noise +=
					amplitude *
					simplexNoise(ox + i * CELL * frequency, j * CELL * frequency)
				amplitude *= 0.5
				frequency *= 2
			}
			heights[j * gw + i] = base + noise * roughness
		}
	}

	// Height and gradient at (x, y), bilinear
	const sample = (x: number, y: number): [number, number, number] => {
		const i = Math.floor(x)
		const j = Math.floor(y)
		const u = x - i
		const v = y - j
		const k = j * gw + i
		const a = heights[k]
		const b = heights[k + 1]
		const c = heights[k + gw]
		const d = heights[k + gw + 1]
		return [
			a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v,
			(b - a) * (1 - v) + (d - c) * v,
			(c - a) * (1 - u) + (d - b) * u,
		]
	}
	// Adds `amount` at (x, y), split over the four cells around it
	const deposit = (x: number, y: number, amount: number): void => {
		const i = Math.floor(x)
		const j = Math.floor(y)
		const u = x - i
		const v = y - j
		const k = j * gw + i
		heights[k] += amount * (1 - u) * (1 - v)
		heights[k + 1] += amount * u * (1 - v)
		heights[k + gw] += amount * (1 - u) * v
		heights[k + gw + 1] += amount * u * v
	}

	// Erosion spread over a disc, which keeps droplets from digging pits
	const BRUSH = 2
	const brush: [number, number, number][] = []
	for (let bj = -BRUSH; bj <= BRUSH; bj++) {
		for (let bi = -BRUSH; bi <= BRUSH; bi++) {
			const weight = BRUSH - Math.hypot(bi, bj)
			if (weight > 0) brush.push([bi, bj, weight])
		}
	}
	const brushTotal = brush.reduce((sum, b) => sum + b[2], 0)
	const erode = (x: number, y: number, amount: number): void => {
		const ci = Math.round(x)
		const cj = Math.round(y)
		for (const [bi, bj, weight] of brush) {
			const i = ci + bi
			const j = cj + bj
			if (i < 0 || j < 0 || i >= gw || j >= gh) continue
			heights[j * gw + i] -= (amount * weight) / brushTotal
		}
	}

	const rain = (): void => {
		let x = p.random(1, gw - 2)
		let y = p.random(1, gh - 2)
		let dx = 0
		let dy = 0
		let speed = 1
		let water = 1
		let sediment = 0
		for (let life = 0; life < 40; life++) {
			const [height, gx, gy] = sample(x, y)
			dx = dx * inertia - gx * (1 - inertia)
			dy = dy * inertia - gy * (1 - inertia)
			const length = Math.hypot(dx, dy)
			if (length === 0) break
			dx /= length
			dy /= length
			const nx = x + dx
			const ny = y + dy
			if (nx < 1 || ny < 1 || nx >= gw - 2 || ny >= gh - 2) break
			const drop = sample(nx, ny)[0] - height
			const room = Math.max(-drop, 0.001) * speed * water * capacity
			if (sediment > room || drop > 0) {
				// Uphill or overloaded: leave sediment behind
				const amount =
					drop > 0 ? Math.min(drop, sediment) : (sediment - room) * depositRate
				sediment -= amount
				deposit(x, y, amount)
			} else {
				const amount = Math.min((room - sediment) * erodeRate, -drop)
				sediment += amount
				erode(x, y, amount)
			}
			speed = Math.sqrt(Math.max(0, speed * speed - drop * 4))
			water *= 1 - evaporation
			x = nx
			y = ny
		}
	}

	const pixels = new Uint8ClampedArray(n * 4)
	const lx = Math.cos(sun)
	const ly = Math.sin(sun)
	const render = (): void => {
		let low = Number.POSITIVE_INFINITY
		let high = Number.NEGATIVE_INFINITY
		for (let k = 0; k < n; k++) {
			low = Math.min(low, heights[k])
			high = Math.max(high, heights[k])
		}
		const span = high - low || 1
		// Height difference over two cells, scaled so the terrain's full range spans `relief`
		// times the grid's width
		const steep = (relief * gw) / (span * 40)
		for (let j = 0; j < gh; j++) {
			for (let i = 0; i < gw; i++) {
				const k = j * gw + i
				const t = (heights[k] - low) / span
				const ex = heights[Math.min(k + 1, n - 1)] - heights[Math.max(k - 1, 0)]
				const ey =
					heights[Math.min(k + gw, n - 1)] - heights[Math.max(k - gw, 0)]
				// Lambert shading of the surface normal under a sun 45 degrees up
				const nx = -ex * steep
				const ny = -ey * steep
				const nl = Math.hypot(nx, ny, 1)
				const shade =
					0.35 + 0.9 * Math.max(0, (nx * lx + ny * ly + 1) / nl) * Math.SQRT1_2
				let c = gradientColor(inks, t * (inks.length - 1) * 0.999, exponent)
				if (contours > 0) {
					const line = Math.abs(((t * contours) % 1) - 0.5)
					if (line > 0.46) c = inks[0]
				}
				pixels[k * 4] = c[0] * shade
				pixels[k * 4 + 1] = c[1] * shade
				pixels[k * 4 + 2] = c[2] * shade
				pixels[k * 4 + 3] = 255
			}
		}
		drawPixels(context, pixels, gw, gh, w, h)
	}

	let fallen = 0
	return (): boolean => {
		const began = performance.now()
		while (fallen < droplets && performance.now() - began < FRAME_BUDGET_MS) {
			for (let i = 0; i < 500; i++) rain()
			fallen += 500
		}
		render()
		return fallen >= droplets
	}
}

const sketch = wordSketch("nu_word/erosion", draw, [
	"single",
	"single",
	"scatter",
])

new p5(sketch)
