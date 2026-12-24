import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import {
	gradientColor,
	paletteToRgb,
	type Rgb,
} from "../../helpers/paletteGradient.ts"

// Drawn in a 960 x 960 space, fitted to the canvas, seen through a 60 degree
// perspective from in front of its center
const SPACE = 960
const EYE = SPACE / 2 / Math.tan(Math.PI / 6)

const sketch = (p: p5) => {
	let seed: number
	let rgb: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let layer = 0
	let params = { det: 0, osc1: 0, osc2: 0, amp: 0, detCol: 0, des: 0 }

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		rgb = paletteToRgb(p, await getColorPalette())
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)
		const det = p.random(0.01)
		const osc1 =
			p.random(0.05, 0.2) * p.random(0.5, 1) * p.random(p.random(2)) * 100
		let osc2 = osc1
		if (p.random(1) < 0.5) osc2 = p.random(0.5, 2)
		const amp = p.random(300, 800)
		const detCol = p.random(0.002) * 0.7
		const des = p.random(0.008) * 8
		params = { det, osc1, osc2, amp, detCol, des }
		layer = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	// Fourteen clouds of dots lifted into relief by a folded height field, one per frame
	p.draw = (): void => {
		if (layer >= 14) return
		const { det, osc1, osc2, amp, detCol, des } = params
		ctx.save()
		const s = p.min(p.width, p.height) / SPACE
		ctx.translate((p.width - SPACE * s) / 2, (p.height - SPACE * s) / 2)
		ctx.scale(s, s)
		const dot = 1 / s
		const max = 0.3
		const dx = SPACE * p.random(-0.3, 0.3)
		const dy = SPACE * p.random(-0.3, 0.3)
		for (let i = 0; i < 80000; i++) {
			const vv = p.random(p.random(p.random(max), max))
			const x = dx + SPACE * p.random(0.5 - vv, 0.5 + vv)
			let y = dy + SPACE * p.random(0.5 - vv, 0.5 + vv)
			y += Math.cos(x * 10)
			const dep = simplexNoise(x * det, y * det, seed * 0.01)
			const z = Math.max(Math.cos(x * osc1), Math.sin(y * osc2)) * amp * dep
			const c = gradientColor(
				rgb,
				y * detCol * 5 + p.noise(x * des, y * des) * 6,
				0.6,
			)
			const alpha = p.random(40, 170) / 255
			if (z >= EYE - 1) continue
			const f = EYE / (EYE - z)
			const sx = SPACE / 2 + (x - SPACE / 2) * f
			const sy = SPACE / 2 + (y - SPACE / 2) * f
			ctx.fillStyle = `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${alpha})`
			ctx.fillRect(sx - dot / 2, sy - dot / 2, dot, dot)
		}
		ctx.restore()
		layer++
		if (layer >= 14) {
			ctx.canvas.dataset.done = "true"
			p.noLoop()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "sundi",
	})
}

new p5(sketch)
