import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { paletteToRgb, type Rgb } from "../../helpers/paletteGradient.ts"
import { createRepaSampler, type RepaSampler } from "../../helpers/repa.ts"

// Drawn in a 960 x 960 space centered on the canvas, seen in perspective from 831 units
const SPACE = 960
const EYE = SPACE / 2 / Math.tan(Math.PI / 6)
const TOTAL = 6000000
const PER_FRAME = 150000

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[]
	let sampler: RepaSampler
	let done = 0
	let image: ImageData
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D

		colors = paletteToRgb(p, await getColorPalette())
		seed = p.floor(p.random(999999))
		generate()
	}

	const clear = (gray: number): void => {
		image.data.fill(gray)
		for (let i = 3; i < image.data.length; i += 4) image.data[i] = 255
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		image = ctx.createImageData(ctx.canvas.width, ctx.canvas.height)
		clear(250)
		sampler = createRepaSampler(p, colors, 0.001, (v) => p.random(1.2) * v)
		done = 0
		ctx.putImageData(image, 0, 0)
	}

	// Millions of tiny dots, blended straight into the pixels: each dot covers a square of
	// its weight, and a dot smaller than a pixel tints one pixel by the area it covers
	const plot = (
		x: number,
		y: number,
		size: number,
		c: Rgb,
		alpha: number,
	): void => {
		const data = image.data
		const w = image.width
		const h = image.height
		if (size < 1) {
			const px = Math.floor(x)
			const py = Math.floor(y)
			if (px < 0 || py < 0 || px >= w || py >= h) return
			const a = alpha * size * size
			const i = (py * w + px) * 4
			data[i] += (c[0] - data[i]) * a
			data[i + 1] += (c[1] - data[i + 1]) * a
			data[i + 2] += (c[2] - data[i + 2]) * a
			return
		}
		const x0 = Math.max(0, Math.round(x - size / 2))
		const y0 = Math.max(0, Math.round(y - size / 2))
		const x1 = Math.min(w, Math.round(x + size / 2))
		const y1 = Math.min(h, Math.round(y + size / 2))
		for (let py = y0; py < y1; py++) {
			for (let px = x0; px < x1; px++) {
				const i = (py * w + px) * 4
				data[i] += (c[0] - data[i]) * alpha
				data[i + 1] += (c[1] - data[i + 1]) * alpha
				data[i + 2] += (c[2] - data[i + 2]) * alpha
			}
		}
	}

	// Drawn a slice per frame so the page stays responsive
	p.draw = (): void => {
		if (!sampler || done >= TOTAL) return
		const density = ctx.canvas.width / p.width
		const k = (Math.min(p.width, p.height) / SPACE) * density
		const cx = ctx.canvas.width / 2
		const cy = ctx.canvas.height / 2
		const end = Math.min(TOTAL, done + PER_FRAME)
		for (; done < end; done++) {
			const mark = sampler()
			if (!mark) continue
			const alpha = Math.min(255, p.random(p.random(250), 260)) / 255
			// Dots rise toward the viewer with their distance from the center
			const f = EYE / (EYE - mark.d * 0.1)
			plot(
				cx + mark.x * k * f,
				cy + mark.y * k * f,
				mark.size * density,
				mark.color,
				alpha,
			)
		}
		ctx.putImageData(image, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		customHandlers: {
			c: () => {
				clear(0)
				ctx.putImageData(image, 0, 0)
			},
		},
		algorithmName: "repa",
	})
}

new p5(sketch)
