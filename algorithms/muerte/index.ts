import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { type Rgb, rgbaString, toRgb } from "../../helpers/rgbPalette.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SIZE = 960
const CLOUDS = 47
// Time spent drawing dust per frame, in milliseconds
const FRAME_BUDGET = 60

const sketch = (p: p5) => {
	let seed: number
	let rgb: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let cloud = CLOUDS

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		rgb = toRgb(p, await getColorPalette())
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)
		cloud = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	const ellipse = (x: number, y: number, w: number, h: number): void => {
		ctx.beginPath()
		ctx.ellipse(x, y, Math.abs(w) / 2, Math.abs(h) / 2, 0, 0, Math.PI * 2)
		ctx.fill()
	}

	// A cloud of dust: three faint halos and a disc of scattered points
	const drawCloud = (): void => {
		let x = p.random(SIZE)
		let y = p.random(SIZE)
		x = p.lerp(x, SIZE * 0.5, p.random(0.3))
		y = p.lerp(y, SIZE * 0.5, p.random(0.3))
		let s = SIZE * p.random(0.05) * 0.8
		s *= p.random(30)
		const col = rgb[p.floor(p.random(rgb.length))]
		ctx.fillStyle = rgbaString(col, 8)
		ellipse(x, y, s * p.random(1, 3), s)
		ellipse(x, y, s * p.random(1, 3) * 0.5, s * 0.5)
		ellipse(x, y, s * p.random(1, 3) * 0.05, s * 0.05)
		for (let j = 0; j < s * s * 0.3; j++) {
			const ang = p.random(p.TWO_PI)
			const dis = Math.sqrt(p.random(1)) * s * p.random(p.random(0.1), 1)
			ctx.fillStyle = rgbaString(col, p.random(60, 90))
			const px = x + Math.cos(ang) * dis
			const py = y + Math.sin(ang) * dis
			ctx.fillRect(px - 0.5, py - 0.5, 1, 1)
			if (p.random(1) < 0.1) {
				ctx.globalCompositeOperation = "lighter"
				ctx.fillRect(px - 0.5, py - 0.5, 1, 1)
				ctx.globalCompositeOperation = "source-over"
			}
		}
	}

	p.draw = (): void => {
		if (cloud >= CLOUDS) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		const unit = Math.max(p.width, p.height) / SIZE
		ctx.save()
		ctx.translate((p.width - SIZE * unit) / 2, (p.height - SIZE * unit) / 2)
		ctx.scale(unit, unit)
		const start = performance.now()
		while (cloud < CLOUDS && performance.now() - start < FRAME_BUDGET) {
			drawCloud()
			cloud++
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "muerte",
	})
}

new p5(sketch)
