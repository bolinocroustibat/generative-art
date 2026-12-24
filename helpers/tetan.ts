// Shared code for tetan, tinas, totes and totin: a hash-based value noise with
// fractal sums, and a float buffer that blends millions of one-unit points.
import type p5 from "p5"

export type Rgb = [number, number, number]

export type FbmSettings = {
	amp: number
	xMul: number
	yMul: number
	ampMul: number
}

export type Fbm = {
	fbm: (x: number, y: number) => number
	ridgedMF: (x: number, y: number) => number
}

const random2 = (x: number, y: number): number => {
	const d = x * 12.9898 + y * 78.233
	return Math.abs(Math.sin(d) * 43758.5453123) % 1
}

const noise2 = (x: number, y: number): number => {
	const ix = Math.floor(x)
	const iy = Math.floor(y)
	const fx = x % 1
	const fy = y % 1
	const a = random2(ix, iy)
	const b = random2(ix + 1, iy)
	const c = random2(ix, iy + 1)
	const d = random2(ix + 1, iy + 1)
	const ux = fx * fx * (3 - 2 * fx)
	const uy = fy * fy * (3 - 2 * fy)
	return a + (b - a) * ux + (c - a) * uy * (1 - ux) + (d - b) * ux * uy
}

export const makeFbm = (settings: FbmSettings): Fbm => {
	const fbm = (x: number, y: number): number => {
		let val = 0
		let amp = settings.amp
		for (let i = 0; i < 4; i++) {
			val += amp * Math.abs(noise2(x, y))
			x *= settings.xMul
			y *= settings.yMul
			amp *= settings.ampMul
		}
		return val
	}
	const ridge = (h: number, offset: number): number => {
		const v = offset - Math.abs(h)
		return v * v
	}
	const ridgedMF = (x: number, y: number): number => {
		let sum = 0
		let freq = 1
		let amp = 0.5
		let prev = 1
		for (let i = 0; i < 4; i++) {
			const n = ridge(fbm(x * freq, y * freq), 0.9)
			sum += n * amp
			sum += n * amp * prev
			prev = n
			freq *= 2
			amp *= 0.5
		}
		return sum
	}
	return { fbm, ridgedMF }
}

// Linear blend between palette colors, eased by an exponent on the fraction
export const paletteColor = (rgb: Rgb[], v: number, power: number): Rgb => {
	let value = Math.abs(v) % rgb.length
	if (!Number.isFinite(value)) value = 0
	const c1 = rgb[Math.floor(value) % rgb.length]
	const c2 = rgb[Math.floor(value + 1) % rgb.length]
	const t = (value % 1) ** power
	return [
		c1[0] + (c2[0] - c1[0]) * t,
		c1[1] + (c2[1] - c1[1]) * t,
		c1[2] + (c2[2] - c1[2]) * t,
	]
}

export const toRgb = (p: p5, hex: string): Rgb => {
	const c = p.color(hex)
	return [p.red(c), p.green(c), p.blue(c)]
}

// Points drawn in a space where the short side of the canvas is 960 units
export class PointField {
	readonly width: number
	readonly height: number
	readonly unitsWide: number
	readonly unitsHigh: number
	private scale: number
	private buffer: Float32Array
	private image: p5.Image

	constructor(p: p5) {
		const density = p.pixelDensity()
		this.width = Math.round(p.width * density)
		this.height = Math.round(p.height * density)
		this.scale = Math.min(this.width, this.height) / 960
		this.unitsWide = this.width / this.scale
		this.unitsHigh = this.height / this.scale
		this.buffer = new Float32Array(this.width * this.height * 3)
		this.image = p.createImage(this.width, this.height)
	}

	clear(rgb: Rgb): void {
		for (let i = 0; i < this.buffer.length; i += 3) {
			this.buffer[i] = rgb[0]
			this.buffer[i + 1] = rgb[1]
			this.buffer[i + 2] = rgb[2]
		}
	}

	// A one-unit square; alpha in 0..255; add sums colors instead of mixing
	point(x: number, y: number, rgb: Rgb, alpha: number, add: boolean): void {
		const s = this.scale
		const x0 = Math.max(0, Math.round((x - 0.5) * s))
		const y0 = Math.max(0, Math.round((y - 0.5) * s))
		const x1 = Math.min(this.width, Math.round((x + 0.5) * s))
		const y1 = Math.min(this.height, Math.round((y + 0.5) * s))
		const a = alpha / 255
		const buffer = this.buffer
		for (let py = y0; py < y1; py++) {
			let i = (py * this.width + x0) * 3
			for (let px = x0; px < x1; px++, i += 3) {
				if (add) {
					buffer[i] += rgb[0] * a
					buffer[i + 1] += rgb[1] * a
					buffer[i + 2] += rgb[2] * a
				} else {
					buffer[i] += (rgb[0] - buffer[i]) * a
					buffer[i + 1] += (rgb[1] - buffer[i + 1]) * a
					buffer[i + 2] += (rgb[2] - buffer[i + 2]) * a
				}
			}
		}
	}

	// Additive values are clamped as they are drawn, like an 8-bit target
	clamp(): void {
		const buffer = this.buffer
		for (let i = 0; i < buffer.length; i++) {
			if (buffer[i] > 255) buffer[i] = 255
		}
	}

	present(p: p5): void {
		this.clamp()
		this.image.loadPixels()
		const pixels = this.image.pixels
		for (let i = 0, j = 0; i < this.buffer.length; i += 3, j += 4) {
			pixels[j] = this.buffer[i]
			pixels[j + 1] = this.buffer[i + 1]
			pixels[j + 2] = this.buffer[i + 2]
			pixels[j + 3] = 255
		}
		this.image.updatePixels()
		p.push()
		p.resetMatrix()
		p.image(this.image, 0, 0, p.width, p.height)
		p.pop()
	}
}
