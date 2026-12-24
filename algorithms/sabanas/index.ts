import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	gradientColor,
	paletteToRgb,
	type Rgb,
} from "../../helpers/paletteGradient.ts"

// Drawn in a 960 x 960 space, fitted to the canvas
const SPACE = 960
const TOTAL = 2200000
const PER_FRAME = 150000

const sketch = (p: p5) => {
	let seed: number
	let rgb: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let drawn = 0
	let desAng = 0
	let detAng = 0
	let desDes = 0
	let detDes = 0
	let det = 0
	let osc = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		rgb = paletteToRgb(p, await getColorPalette())
		seed = p.floor(p.random(999999))
		generate()
	}

	// Noise displacement: angle and distance from two noise fields
	const def = (x: number, y: number): [number, number] => {
		const ang = p.noise(desAng + x * detAng, desAng + y * detAng) * p.TWO_PI * 2
		const des = p.noise(desDes + x * detDes, desDes + y * detDes) * 50
		return [x + Math.cos(ang) * des, y + Math.sin(ang) * des]
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		desAng = p.random(1000)
		detAng = p.random(0.01)
		desDes = p.random(1000)
		detDes = p.random(0.01)
		p.background(10)
		det = p.random(0.004)
		osc = p.random(0.5, 1) * p.random(0.1, 0.2) * 0.2
		drawn = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	// Millions of additive dots pushed twice through the displacement, at two scales
	p.draw = (): void => {
		const s = p.min(p.width, p.height) / SPACE
		ctx.save()
		ctx.translate((p.width - SPACE * s) / 2, (p.height - SPACE * s) / 2)
		ctx.scale(s, s)
		ctx.globalCompositeOperation = "lighter"
		const bb = 40
		const n = rgb.length
		const end = Math.min(TOTAL, drawn + PER_FRAME)
		for (; drawn < end; drawn++) {
			let x = p.random(bb, SPACE - bb)
			let y = p.random(bb, SPACE - bb)
			let d = def(x, y)
			x = d[0] * 0.25
			y = d[1] * 0.25
			d = def(x, y)
			x = d[0] * 4
			y = d[1] * 4
			const c = gradientColor(
				rgb,
				p.noise(x * det, y * det) * n * 2 + p.random(2),
				1.8,
			)
			const sw = p.constrain(
				Math.abs(Math.cos(x * osc) * Math.sin(y * osc) * 1.2),
				0.4,
				1,
			)
			ctx.fillStyle = `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},0.96)`
			ctx.fillRect(x - sw / 2, y - sw / 2, sw, sw)
		}
		ctx.restore()
		if (drawn >= TOTAL) {
			ctx.canvas.dataset.done = "true"
			p.noLoop()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "sabanas",
	})
}

new p5(sketch)
