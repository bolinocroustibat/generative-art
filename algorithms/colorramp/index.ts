import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 640 x 640
const DESIGN_SIZE = 640

type Stop = { col: p5.Color; pos: number }

// A random four-color ramp: a vertical gradient, a checker of dots, white grain, then the whole
// image displaced along a noise flow field. The ramp's colors are random RGB, as in the original.
const sketch = (p: p5) => {
	let seed: number
	let ramp: Stop[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const addColor = (col: p5.Color, value: number): void => {
		const pos = p.constrain(value, 0, 1)
		let ind = 0
		for (let i = 0; i < ramp.length; i++) {
			ind = i
			if (pos >= ramp[i].pos) break
		}
		ramp.splice(ind, 0, { col, pos })
	}

	const getColor = (value: number): p5.Color => {
		const pos = p.constrain(value, 0, 1)
		let col = ramp.length > 0 ? ramp[0].col : p.color(0)
		for (let i = 1; i < ramp.length; i++) {
			if (pos >= ramp[i].pos) {
				const a = ramp[i - 1]
				const b = ramp[i]
				col = p.lerpColor(a.col, b.col, p.map(pos, a.pos, b.pos, 0, 1))
				break
			}
		}
		return col
	}

	const generateColors = (): void => {
		ramp = []
		const rgb = (): p5.Color =>
			p.color(p.random(255), p.random(255), p.random(255))
		addColor(rgb(), 0)
		addColor(rgb(), 1)
		addColor(rgb(), p.random(1))
		addColor(rgb(), p.random(1))
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const unit = p.min(p.width, p.height) / DESIGN_SIZE

		generateColors()

		// ColorRamp.show(): one line per row
		p.strokeWeight(1)
		for (let i = 0; i < p.height; i++) {
			p.stroke(getColor(i / p.height))
			p.line(0, i + 0.5, p.width, i + 0.5)
		}

		const cc = p.floor(p.random(1, 92) * p.random(1))
		const tt = DESIGN_SIZE / p.max(cc, 1e-6)
		const step = tt * unit
		const cols = p.ceil(p.width / step)
		const rows = p.ceil(p.height / step)

		p.noStroke()
		const r1 = p.random(1.4)
		const r2 = p.random(0.5)
		for (let j = 0; j <= rows && cc > 0; j++) {
			for (let i = 0; i <= cols; i++) {
				const x = i * step
				const y = j * step
				const s = step * ((i + j) % 2 === 0 ? r1 : r2)
				const d = p.random(1.2) * unit
				p.fill(0, p.random(30))
				p.ellipse(x + d, y + d, s, s)
				const col = getColor(p.random(1))
				col.setAlpha(240)
				p.fill(col)
				p.ellipse(x, y, s, s)
			}
		}

		p.loadPixels()
		const pw = p.width * p.pixelDensity()
		const ph = p.height * p.pixelDensity()
		// Device pixels per pixel of the 640 px original
		const pixelUnit = (pw / p.width) * unit
		const pixels = p.pixels
		// Millions of draws per pass: a small seeded generator instead of p.random()
		const rand = mulberry32(p.floor(p.random(2 ** 31)))
		grain(pixels, rand)

		// Displace every pixel along the noise angle, sampling the image bilinearly
		const cap = Uint8ClampedArray.from(pixels)
		const det = (p.random(0.02) * p.random(1)) / pixelUnit
		const dd = p.random(2, p.random(10, 600)) * pixelUnit

		// The noise field is smooth, so it is sampled every few pixels and interpolated
		const fieldStep = 4
		const gw = Math.ceil(pw / fieldStep) + 2
		const gh = Math.ceil(ph / fieldStep) + 2
		const field = new Float32Array(gw * gh)
		for (let j = 0; j < gh; j++) {
			for (let i = 0; i < gw; i++) {
				field[j * gw + i] = p.noise(i * fieldStep * det, j * fieldStep * det)
			}
		}

		for (let j = 0; j < ph; j++) {
			const gj = Math.floor(j / fieldStep)
			const fj = (j % fieldStep) / fieldStep
			for (let i = 0; i < pw; i++) {
				const gi = Math.floor(i / fieldStep)
				const fi = (i % fieldStep) / fieldStep
				const n00 = field[gj * gw + gi]
				const n10 = field[gj * gw + gi + 1]
				const n01 = field[(gj + 1) * gw + gi]
				const n11 = field[(gj + 1) * gw + gi + 1]
				const n0 = n00 + (n10 - n00) * fi
				const n1 = n01 + (n11 - n01) * fi
				const a = (n0 + (n1 - n0) * fj) * Math.PI * 2
				const x = i + Math.cos(a) * dd
				const y = j + Math.sin(a) * dd

				const x1 = Math.trunc(Math.min(Math.max(x, 0), pw - 1))
				const y1 = Math.trunc(Math.min(Math.max(y, 0), ph - 1))
				const x2 = Math.trunc(Math.min(Math.max(x + 1, 0), pw - 1))
				const y2 = Math.trunc(Math.min(Math.max(y + 1, 0), ph - 1))
				// Processing's lerpColor clamps the amount; x % 1 is negative left of the image
				const tx = Math.min(Math.max(x % 1, 0), 1)
				const ty = Math.min(Math.max(y % 1, 0), 1)
				const i11 = (y1 * pw + x1) * 4
				const i21 = (y1 * pw + x2) * 4
				const i12 = (y2 * pw + x1) * 4
				const i22 = (y2 * pw + x2) * 4
				const index = (j * pw + i) * 4
				for (let c = 0; c < 3; c++) {
					const top = cap[i11 + c] + (cap[i21 + c] - cap[i11 + c]) * tx
					const bottom = cap[i12 + c] + (cap[i22 + c] - cap[i12 + c]) * tx
					pixels[index + c] = top + (bottom - top) * ty
				}
				pixels[index + 3] = 255
			}
		}
		grain(pixels, rand)
		p.updatePixels()
	}

	// stroke(255, random(22) * random(1)) on every pixel
	const grain = (
		pixels: Uint8ClampedArray | number[],
		rand: () => number,
	): void => {
		for (let index = 0; index < pixels.length; index += 4) {
			const alpha = (rand() * 22 * rand()) / 255
			pixels[index] += (255 - pixels[index]) * alpha
			pixels[index + 1] += (255 - pixels[index + 1]) * alpha
			pixels[index + 2] += (255 - pixels[index + 2]) * alpha
		}
	}

	const mulberry32 = (start: number): (() => number) => {
		let state = start
		return (): number => {
			state = (state + 0x6d2b79f5) | 0
			let t = Math.imul(state ^ (state >>> 15), 1 | state)
			t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
			return ((t ^ (t >>> 14)) >>> 0) / 4294967296
		}
	}
	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "colorramp",
	})
}

new p5(sketch)
