// A grain laid over a whole canvas in soft-light: either smooth noise (two octaves of simplex
// noise, at `scale` device pixels per texel, smoothed when stretched) or per-pixel speckle

import { simplexNoise } from "./simplexNoise.ts"

export type SoftLightTexture = {
	// Device pixels per texel
	scale: number
	// Speckle (one random value per texel, no smoothing) instead of smooth noise
	fine: boolean
	// Strength, in gray levels around 128
	amount: number
	// Origin in the noise field
	offset: [number, number]
	// The speckle's random values, in [-1, 1]
	speckle: () => number
}

export const softLightTexture = (
	target: CanvasRenderingContext2D,
	width: number,
	height: number,
	{ scale, fine, amount, offset, speckle }: SoftLightTexture,
): void => {
	const tw = Math.max(1, Math.ceil(target.canvas.width / scale))
	const th = Math.max(1, Math.ceil(target.canvas.height / scale))
	const canvas = document.createElement("canvas")
	canvas.width = tw
	canvas.height = th
	const ctx = canvas.getContext("2d")
	if (!ctx) return
	const image = ctx.createImageData(tw, th)
	const data = image.data
	const [ox, oy] = offset
	const f = 0.02 * (scale / 8)
	for (let y = 0; y < th; y++) {
		for (let x = 0; x < tw; x++) {
			const n = fine
				? speckle()
				: simplexNoise(ox + x * f, oy + y * f) * 0.7 +
					simplexNoise(oy + x * f * 3, ox + y * f * 3) * 0.3
			const g = 128 + n * amount
			const i = (y * tw + x) * 4
			data[i] = g
			data[i + 1] = g
			data[i + 2] = g
			data[i + 3] = 255
		}
	}
	ctx.putImageData(image, 0, 0)
	target.save()
	target.globalCompositeOperation = "soft-light"
	target.imageSmoothingEnabled = !fine
	target.drawImage(canvas, 0, 0, width, height)
	target.restore()
}
