// CPU point accumulation for the sandsea pieces: millions of tiny translucent points
// composited into a float buffer, then copied to a 2D canvas.

export class SplatBuffer {
	readonly width: number
	readonly height: number
	private data: Float32Array
	private image: ImageData

	constructor(width: number, height: number, background: number) {
		this.width = width
		this.height = height
		this.data = new Float32Array(width * height * 3).fill(background)
		this.image = new ImageData(width, height)
	}

	// Composites a square point of `size` device pixels centered on (x, y).
	// Channels are 0-255, alpha is 0-1; `add` adds the light instead of blending over.
	point(
		x: number,
		y: number,
		size: number,
		r: number,
		g: number,
		b: number,
		a: number,
		add: boolean,
	): void {
		const half = Math.max(size, 1) * 0.5
		const x0 = Math.max(0, Math.round(x - half))
		const x1 = Math.min(this.width, Math.round(x + half))
		const y0 = Math.max(0, Math.round(y - half))
		const y1 = Math.min(this.height, Math.round(y + half))
		const data = this.data
		for (let j = y0; j < y1; j++) {
			for (let i = x0; i < x1; i++) {
				const k = (j * this.width + i) * 3
				if (add) {
					data[k] = Math.min(255, data[k] + r * a)
					data[k + 1] = Math.min(255, data[k + 1] + g * a)
					data[k + 2] = Math.min(255, data[k + 2] + b * a)
				} else {
					data[k] += (r - data[k]) * a
					data[k + 1] += (g - data[k + 1]) * a
					data[k + 2] += (b - data[k + 2]) * a
				}
			}
		}
	}

	// Writes the buffer to the canvas at device-pixel resolution
	flush(context: CanvasRenderingContext2D): void {
		const out = this.image.data
		const data = this.data
		for (let i = 0, k = 0; i < out.length; i += 4, k += 3) {
			out[i] = data[k]
			out[i + 1] = data[k + 1]
			out[i + 2] = data[k + 2]
			out[i + 3] = 255
		}
		context.save()
		context.setTransform(1, 0, 0, 1, 0, 0)
		context.putImageData(this.image, 0, 0)
		context.restore()
	}
}

// Blends two adjacent palette colors at position v, eased by `power`
export const paletteColor = (
	v: number,
	colors: [number, number, number][],
	power: number,
): [number, number, number] => {
	const n = colors.length
	v = Math.abs(v) % n
	const c1 = colors[Math.floor(v) % n]
	const c2 = colors[Math.floor(v + 1) % n]
	const t = (v % 1) ** power
	return [
		c1[0] + (c2[0] - c1[0]) * t,
		c1[1] + (c2[1] - c1[1]) * t,
		c1[2] + (c2[2] - c1[2]) * t,
	]
}
