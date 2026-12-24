// Shared renderer for the lavita pieces: millions of tiny flow strokes added together.
// Strokes are accumulated in a float buffer laid out in a 960-unit space (the short
// side of the canvas is 960 units) and copied to an image scaled to the canvas.
import type p5 from "p5"

import { getCanvasDimensions } from "./canvasDimensions.ts"
import { getColorPalette } from "./colorUtils.ts"
import { setupKeyboardControls } from "./keyboardControls.ts"
import { simplexNoise } from "./simplexNoise.ts"

export type Rgb = [number, number, number]

export type LavitaField = {
	width: number
	height: number
	buffer: Float32Array
	image: p5.Image
}

export type LavitaRegion = {
	colors: Rgb[]
	// "plain": straight strokes, fixed length; "deformed": noise-bent, displaced strokes
	mode: "plain" | "deformed"
	alpha: number
	x1: number
	y1: number
	x2: number
	y2: number
	detDef: number
	detAng: number
	desAng: number
	desAng2: number
	detCol: number
	desCol: number
	detLar: number
	desLar: number
	radNoise: number
	detPwrCol: number
	seed: number
}

export const createLavitaField = (p: p5): LavitaField => {
	const unit = p.min(p.width, p.height) / 960
	const width = Math.round(p.width / unit)
	const height = Math.round(p.height / unit)
	return {
		width,
		height,
		buffer: new Float32Array(width * height * 3),
		image: p.createImage(width, height),
	}
}

export const toRgb = (p: p5, hex: string): Rgb => {
	const c = p.color(hex)
	return [p.red(c), p.green(c), p.blue(c)]
}

// Picks 3 to 5 colors from the palette, with repeats
export const pickColors = (p: p5, palette: Rgb[]): Rgb[] => {
	const count = p.floor(p.random(3, 6))
	const picked: Rgb[] = []
	for (let i = 0; i < count; i++)
		picked.push(palette[p.floor(p.random(palette.length))])
	return picked
}

// Reads the random parameters of one region in a fixed order
export const randomRegion = (
	p: p5,
	colors: Rgb[],
	mode: LavitaRegion["mode"],
	bounds: [number, number, number, number],
	seed: number,
): LavitaRegion => {
	const detDef =
		mode === "plain" ? p.random(0.001) : p.random(0.0008, 0.001) * 0.8
	const detAng = mode === "plain" ? p.random(0.001) * 0.01 : p.random(0.001)
	const desAng = p.random(10000)
	p.random(0.001)
	const desAng2 = p.random(10000)
	const detCol = p.random(0.0004, 0.0006) * 1.4
	const desCol = p.random(10000)
	const detLar = p.random(0.001)
	const desLar = p.random(0.001)
	const radNoise = p.random(0.001)
	const detPwrCol = mode === "plain" ? 0 : p.random(0.02)
	return {
		colors,
		mode,
		alpha: mode === "plain" ? 36 / 255 : 38 / 255,
		x1: bounds[0],
		y1: bounds[1],
		x2: bounds[2],
		y2: bounds[3],
		detDef,
		detAng,
		desAng,
		desAng2,
		detCol,
		desCol,
		detLar,
		desLar,
		radNoise,
		detPwrCol,
		seed,
	}
}

const getColor = (
	colors: Rgb[],
	value: number,
	power: number,
	out: Rgb,
): void => {
	const n = colors.length
	const v = Math.abs(value) % n
	const c1 = colors[Math.floor(v) % n]
	const c2 = colors[Math.floor(v + 1) % n]
	const t = (v % 1) ** power
	out[0] = c1[0] + (c2[0] - c1[0]) * t
	out[1] = c1[1] + (c2[1] - c1[1]) * t
	out[2] = c1[2] + (c2[2] - c1[2]) * t
}

// Adds a color at a point, spread bilinearly over the four nearest pixels
const splat = (
	field: LavitaField,
	x: number,
	y: number,
	c: Rgb,
	a: number,
): void => {
	const fx = x - 0.5
	const fy = y - 0.5
	const ix = Math.floor(fx)
	const iy = Math.floor(fy)
	const tx = fx - ix
	const ty = fy - iy
	const { width, height, buffer } = field
	for (let dy = 0; dy < 2; dy++) {
		const py = iy + dy
		if (py < 0 || py >= height) continue
		const wy = dy === 0 ? 1 - ty : ty
		for (let dx = 0; dx < 2; dx++) {
			const px = ix + dx
			if (px < 0 || px >= width) continue
			const w = (dx === 0 ? 1 - tx : tx) * wy * a
			const k = (py * width + px) * 3
			buffer[k] += c[0] * w
			buffer[k + 1] += c[1] * w
			buffer[k + 2] += c[2] * w
		}
	}
}

// Paints one row of a region; strokes are drawn as separate pairs of points (segments)
export const paintRow = (
	p: p5,
	field: LavitaField,
	r: LavitaRegion,
	j: number,
): void => {
	const color: Rgb = [0, 0, 0]
	const deformed = r.mode === "deformed"
	const tau = Math.PI * 2
	for (let i = r.x1; i < r.x2; i++) {
		let x = i
		let y = j + Math.cos(x * 0.2)
		const nc =
			p.noise(r.desCol + x * r.detCol, r.desCol + y * r.detCol) *
			r.colors.length
		const length = deformed
			? p.noise(r.desLar + x * r.detLar, r.desLar + y + r.detLar) * 26
			: 20
		let prevX = 0
		let prevY = 0
		const prevColor: Rgb = [0, 0, 0]
		for (let k = 0; k < length; k++) {
			let ang = simplexNoise(r.detAng + x * r.desAng, r.detAng + y * r.desAng)
			let vx = x
			let vy = y
			if (deformed) {
				ang += p.noise(
					r.desAng2 + x + Math.cos(ang) * r.radNoise,
					r.desAng2 + y + r.radNoise,
				)
				const n2 = simplexNoise(nc * 0.2, k * 0.001)
				const pwrCol = p.noise(x * r.detPwrCol, y * r.detPwrCol) * 2
				getColor(r.colors, n2 * 30 + ang * 0.5, pwrCol, color)
				const a = simplexNoise(x * r.detDef, y * r.detDef, r.seed) * tau * 2.2
				vx = x + Math.cos(a) * 20
				vy = y + Math.sin(a) * 20
			} else {
				const n2 = simplexNoise(nc * 0.2, k * 0.0001)
				getColor(r.colors, n2 * 30 + ang * 0.05, 0.5, color)
			}
			if (k % 2 === 0) {
				prevX = vx
				prevY = vy
				prevColor[0] = color[0]
				prevColor[1] = color[1]
				prevColor[2] = color[2]
			} else {
				// The segment takes the color of its first point
				splat(field, (prevX + vx) * 0.5, (prevY + vy) * 0.5, prevColor, r.alpha)
			}
			x += Math.cos(ang)
			y += Math.sin(ang)
		}
	}
}

// Copies the buffer over a black background, clamped like additive blending
export const showField = (p: p5, field: LavitaField): void => {
	const { image, buffer } = field
	image.loadPixels()
	const pixels = image.pixels
	const count = field.width * field.height
	for (let i = 0; i < count; i++) {
		pixels[i * 4] = Math.min(255, buffer[i * 3])
		pixels[i * 4 + 1] = Math.min(255, buffer[i * 3 + 1])
		pixels[i * 4 + 2] = Math.min(255, buffer[i * 3 + 2])
		pixels[i * 4 + 3] = 255
	}
	image.updatePixels()
	p.image(image, 0, 0, p.width, p.height)
}

const FRAME_BUDGET = 40

// Builds a sketch that paints the regions returned by buildRegions, row by row over frames
export const lavitaSketch =
	(
		algorithmName: string,
		buildRegions: (
			p: p5,
			palette: Rgb[],
			field: LavitaField,
			seed: number,
		) => LavitaRegion[],
	) =>
	(p: p5): void => {
		let seed: number
		let palette: Rgb[] = []
		let field: LavitaField
		let regions: LavitaRegion[] = []
		let regionIndex = 0
		let row = 0
		let ctx: CanvasRenderingContext2D

		p.setup = async (): Promise<void> => {
			const dimensions = getCanvasDimensions(p)
			p.createCanvas(dimensions.width, dimensions.height, p.P2D)
			p.pixelDensity(2)
			ctx = p.drawingContext as CanvasRenderingContext2D
			ctx.canvas.dataset.done = "false"
			palette = (await getColorPalette()).map((hex) => toRgb(p, hex))
			seed = p.floor(p.random(999999))
			generate()
		}

		const generate = (): void => {
			p.randomSeed(seed)
			p.noiseSeed(seed)
			field = createLavitaField(p)
			regions = buildRegions(p, palette, field, seed)
			regionIndex = 0
			row = regions.length > 0 ? regions[0].y1 : 0
			p.background(0)
			ctx.canvas.dataset.done = "false"
			p.loop()
		}

		p.draw = (): void => {
			if (!field) return
			const start = performance.now()
			while (
				regionIndex < regions.length &&
				performance.now() - start < FRAME_BUDGET
			) {
				const region = regions[regionIndex]
				if (row < region.y2) {
					paintRow(p, field, region, row)
					row++
				} else {
					regionIndex++
					if (regionIndex < regions.length) row = regions[regionIndex].y1
				}
			}
			showField(p, field)
			if (regionIndex >= regions.length) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
		}

		p.keyPressed = setupKeyboardControls(p, {
			generateFn: () => {
				seed = p.floor(p.random(999999))
				generate()
			},
			algorithmName,
		})
	}
