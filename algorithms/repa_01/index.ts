import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { paletteToRgb, type Rgb } from "../../helpers/paletteGradient.ts"
import { createRepaSampler } from "../../helpers/repa.ts"

// Drawn in a 960 x 960 space centered on the canvas
const SPACE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[]

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)

		colors = paletteToRgb(p, await getColorPalette())
		seed = p.floor(p.random(999999))
		generate()
	}

	// Faint squares subtracted from a light background, then the whole picture inverted.
	// Inverting a subtraction is an addition on the inverted background, so the squares
	// are added onto a near-black ground.
	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		p.resetMatrix()
		ctx.globalCompositeOperation = "source-over"
		p.background(255 - 250)

		const sampler = createRepaSampler(
			p,
			colors,
			0.01,
			(v) => 2 + p.random(1.2) * v * 60,
		)
		const k = Math.min(p.width, p.height) / SPACE
		p.translate(p.width / 2, p.height / 2)
		p.scale(k)
		ctx.globalCompositeOperation = "lighter"
		for (let i = 0; i < 60000; i++) {
			const mark = sampler()
			if (!mark) continue
			const alpha = (p.random(p.random(150), 260) * 0.06) / 255
			const [r, g, b] = mark.color
			ctx.fillStyle = `rgba(${r},${g},${b},${Math.min(1, alpha)})`
			ctx.fillRect(mark.x, mark.y, mark.size, mark.size)
		}
		ctx.globalCompositeOperation = "source-over"
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		customHandlers: {
			c: () => p.background(0),
		},
		algorithmName: "repa_01",
	})
}

new p5(sketch)
