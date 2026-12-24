// Shared renderer for tela and telab: a dense grid of short flow strokes added together.
// Strokes are accumulated in a float buffer (each step of a stroke adds its share of
// light to the four nearest pixels) and copied to an image scaled to the canvas.
import type p5 from "p5"

import { getCanvasDimensions } from "./canvasDimensions.ts"
import { getColorPalette } from "./colorUtils.ts"
import { setupKeyboardControls } from "./keyboardControls.ts"
import { simplexNoise } from "./simplexNoise.ts"

export type TelaSettings = {
	name: string
	detail: (p: p5) => number
	count: (p: p5) => number
	length: (p: p5) => number
	// Color offset of the grid cell (j, k)
	pattern: (p: p5) => (j: number, k: number) => number
	alpha: number
}

// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 60

export const telaSketch =
	(settings: TelaSettings) =>
	(p: p5): void => {
		let seed: number
		let colors: [number, number, number][] = []
		let ctx: CanvasRenderingContext2D
		let buffer = new Float32Array(0)
		let image: p5.Image
		let bufferWidth = 0
		let bufferHeight = 0
		let row = 0
		let rows = 0
		let draw: (k: number) => void = () => {}

		p.setup = async (): Promise<void> => {
			const dimensions = getCanvasDimensions(p)
			p.createCanvas(dimensions.width, dimensions.height, p.P2D)
			p.pixelDensity(2)
			ctx = p.drawingContext as CanvasRenderingContext2D
			colors = (await getColorPalette()).map((hex) => {
				const c = p.color(hex)
				return [p.red(c), p.green(c), p.blue(c)]
			})
			seed = p.floor(p.random(999999))
			generate()
		}

		const getColor = (v: number): [number, number, number] => {
			let value = Math.abs(v) % colors.length
			if (!Number.isFinite(value)) value = 0
			const c1 = colors[Math.floor(value) % colors.length]
			const c2 = colors[Math.floor(value + 1) % colors.length]
			const t = value % 1
			return [
				c1[0] + (c2[0] - c1[0]) * t,
				c1[1] + (c2[1] - c1[1]) * t,
				c1[2] + (c2[2] - c1[2]) * t,
			]
		}

		const present = (): void => {
			image.loadPixels()
			const pixels = image.pixels
			for (let i = 0, j = 0; i < buffer.length; i += 3, j += 4) {
				pixels[j] = Math.min(255, buffer[i])
				pixels[j + 1] = Math.min(255, buffer[i + 1])
				pixels[j + 2] = Math.min(255, buffer[i + 2])
				pixels[j + 3] = 255
			}
			image.updatePixels()
			p.image(image, 0, 0, p.width, p.height)
		}

		p.draw = (): void => {
			if (row >= rows) {
				if (p.isLooping()) {
					p.noLoop()
					ctx.canvas.dataset.done = "true"
				}
				return
			}
			const start = performance.now()
			while (row < rows && performance.now() - start < FRAME_BUDGET) {
				draw(row)
				row++
			}
			present()
		}

		const generate = (): void => {
			p.randomSeed(seed)
			p.noiseSeed(seed)
			ctx.canvas.dataset.done = "false"
			const density = p.pixelDensity()
			bufferWidth = Math.round(p.width * density)
			bufferHeight = Math.round(p.height * density)
			if (buffer.length !== bufferWidth * bufferHeight * 3) {
				buffer = new Float32Array(bufferWidth * bufferHeight * 3)
				image = p.createImage(bufferWidth, bufferHeight)
			}
			buffer.fill(30)

			// Drawn in a space where the short side of the canvas is 960 units
			const unit = p.min(p.width, p.height) / 960
			const des = p.random(10000)
			const det = settings.detail(p)
			const desCol = p.random(10000)
			const detCol = p.random(0.0004, 0.001)
			const cc = settings.count(p)
			const ss = 960 / cc
			const cols = p.ceil(p.width / unit / ss)
			rows = p.ceil(p.height / unit / ss) + 10
			const lar = settings.length(p)
			p.noiseDetail(2, 0.5)
			const weight = p.random(0.4, 1.2)
			const pattern = settings.pattern(p)

			// Light added by one half-unit step of a stroke, in pixel units
			const scale = unit * density
			const energy = (settings.alpha / 255) * weight * 0.5 * scale * scale
			const splat = (
				x: number,
				y: number,
				rgb: [number, number, number],
			): void => {
				const fx = x * scale - 0.5
				const fy = y * scale - 0.5
				const ix = Math.floor(fx)
				const iy = Math.floor(fy)
				if (ix < 0 || iy < 0 || ix >= bufferWidth - 1 || iy >= bufferHeight - 1)
					return
				const tx = fx - ix
				const ty = fy - iy
				const weights = [
					(1 - tx) * (1 - ty),
					tx * (1 - ty),
					(1 - tx) * ty,
					tx * ty,
				]
				const offsets = [0, 3, bufferWidth * 3, bufferWidth * 3 + 3]
				const base = (iy * bufferWidth + ix) * 3
				for (let n = 0; n < 4; n++) {
					const a = weights[n] * energy
					const o = base + offsets[n]
					buffer[o] += rgb[0] * a
					buffer[o + 1] += rgb[1] * a
					buffer[o + 2] += rgb[2] * a
				}
			}
			row = 0
			draw = (r: number): void => {
				const k = r - 5
				for (let j = -5; j < cols + 5; j++) {
					let x = j * ss
					let y = k * ss
					const rgb = getColor(
						p.noise(desCol + x * detCol, desCol + y * detCol) * 10 +
							pattern(j, k),
					)
					for (let i = 0; i < lar; i++) {
						const ang =
							(simplexNoise(des + x * det, des + y * det) * 2 - 1) *
							p.HALF_PI *
							18
						x += Math.cos(ang) * 0.5
						y += Math.sin(ang) * 0.5
						if (i > 0) splat(x, y, rgb)
					}
				}
			}
			p.loop()
		}

		p.keyPressed = setupKeyboardControls(p, {
			generateFn: () => {
				seed = p.floor(p.random(999999))
				generate()
			},
			algorithmName: settings.name,
		})
	}
