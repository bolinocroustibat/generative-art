import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Five million additive dots shaped by two cosine oscillations, drawn over
// several frames, then a new seed after a pause.
// Drawn in a 960 x 960 space, scaled to the canvas.
const SPACE = 960
const TOTAL = 5000000
const PER_FRAME = 100000
const PAUSE_FRAMES = 120

const sketch = (p: p5) => {
	let seed: number
	let canvas: HTMLCanvasElement
	let drawn = 0
	let pause = 0
	let osc = 0
	let amp = 0
	let osc2 = 0
	let amp2 = 0
	let v1 = 0
	let v2 = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		const renderer = p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		canvas = renderer.elt as HTMLCanvasElement
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		canvas.dataset.done = "false"
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.blendMode(p.BLEND)
		p.background(0)
		osc = p.random(0.05, 0.1) * p.random(3, 10)
		if (p.random(1) < 0.5) osc *= p.random(10)
		amp = p.random(0.3, 0.8)
		osc2 = p.random(0.06) * p.random(1) * p.random(p.random(1), 1) * 50
		amp2 = p.random(0.25) * p.random(1)
		v1 = p.random(-0.4, 0.4)
		v2 = p.random(-0.4, 0.4)
		drawn = 0
		pause = 0
	}

	p.draw = (): void => {
		if (drawn >= TOTAL) {
			pause++
			if (pause >= PAUSE_FRAMES) {
				seed = p.floor(p.random(999999))
				generate()
			}
			return
		}
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const sc = p.min(p.width, p.height) / SPACE
		ctx.save()
		ctx.globalCompositeOperation = "lighter"
		ctx.translate(p.width / 2, p.height / 2)
		ctx.scale(sc, sc)
		const alp = 100
		const end = Math.min(TOTAL, drawn + PER_FRAME)
		for (; drawn < end; drawn++) {
			let y = p.random(-0.5, 0.5) * 1.6
			y *= p.random(1) * p.random(0.8, 1)
			let x = p.random(-0.5, 0.5)
			x *=
				(p.random(p.random(1), 1) * p.random(0.8, 1)) ** 1.4 * 2 +
				Math.cos(y * SPACE * osc) * amp
			x += p.map(y, -1, 1, v1, v2)
			y += Math.cos(x * SPACE * osc2) * amp2
			x *= SPACE
			y *= SPACE
			const aa = p.random(alp * 0.5, alp)
			let style = `rgba(255,255,255,${(aa * 0.6) / 255})`
			const w = p.random(1, 2) * p.random(1)
			if (p.random(1) < 0.03) style = `rgba(255,0,0,${aa / 255})`
			if (p.random(1) < 0.03) style = `rgba(255,255,0,${aa / 255})`
			if (p.random(1) < 0.03) style = `rgba(255,0,255,${aa / 255})`
			ctx.fillStyle = style
			ctx.fillRect(x - w / 2, y - w / 2, w, w)
		}
		ctx.restore()
		if (drawn >= TOTAL) canvas.dataset.done = "true"
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "oscoscosc",
	})
}

new p5(sketch)
