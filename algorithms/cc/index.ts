import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to the canvas
const BASE = 960
// Time spent drawing lines per frame, in milliseconds
const FRAME_BUDGET = 40

type Line = { x1: number; y1: number; x2: number; y2: number; alpha: number }

const sketch = (p: p5) => {
	let seed: number
	let ctx: CanvasRenderingContext2D
	let lines: Line[] = []
	let cursor = 0
	let kkk = 0
	let detDes = 0
	let detDes2 = 0
	let desDes = 0
	let offsetX = 0
	let offsetY = 0
	let angle = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		seed = p.floor(p.random(999999))
		generate()
	}

	// Noise-rotated and displaced position of a grid point
	const def = (x: number, y: number): [number, number] => {
		const c = (p.noise(kkk * x, kkk * y) * 2 - 1) * 1.2
		let qx = c * x
		let qy = y
		const ax = desDes + detDes * qx
		const ay = desDes + detDes * qy
		const dx1 = (p.noise(ax, ay, 999) * 2 - 1) * 120
		const dy1 = (p.noise(ax, ay, 111) * 2 - 1) * 120
		qx += dx1
		qy += dy1
		const bx = desDes + detDes2 * qx
		const by = desDes + detDes2 * qy
		qx += (p.noise(bx, by, 999) * 2 - 1) * 30
		qy += (p.noise(bx, by, 111) * 2 - 1) * 30
		return [qx, qy]
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(230)
		p.random(0.002)
		p.random(10000)
		detDes = p.random(0.001, 0.002)
		detDes2 = p.random(0.001, 0.002)
		desDes = p.random(10000)
		kkk = 0
		const des = def(0, 0)
		kkk =
			p.random(0.4, 0.6) *
			p.random(0.03, 0.04) *
			p.random(0.2, 1) *
			p.random(0.5, 1) *
			0.4
		const w = BASE * 2
		const h = BASE * 2
		offsetX = -des[0] + p.random(-50, 50)
		offsetY = -des[1] + p.random(-50, 50)
		const s = Math.min(w, h)
		const div = Math.floor(
			p.random(160, 220) * p.random(1.8, 2) * ((s * 0.5) / BASE),
		)
		const ss = s / div
		angle = p.random(p.TWO_PI)
		lines = []
		for (let i = 0; i <= div; i++) {
			const xx = ss * (i - div * 0.5)
			const yy = ss * (i - div * 0.5)
			const alpha = p.random(25, 35) / 255
			const amp = p.random(0.2 + p.random(0.3), 0.5)
			lines.push({
				x1: xx,
				y1: -ss * div * amp,
				x2: xx,
				y2: ss * div * amp,
				alpha,
			})
			lines.push({
				x1: -ss * div * amp,
				y1: yy,
				x2: ss * div * amp,
				y2: yy,
				alpha,
			})
		}
		cursor = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	p.draw = (): void => {
		if (cursor >= lines.length) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		const unit = Math.min(p.width, p.height) / BASE
		ctx.save()
		ctx.translate(p.width / 2, p.height / 2)
		ctx.scale(unit, unit)
		ctx.translate(offsetX, offsetY)
		ctx.rotate(angle)
		ctx.lineWidth = 1 / unit
		const start = performance.now()
		while (cursor < lines.length && performance.now() - start < FRAME_BUDGET) {
			const l = lines[cursor++]
			const res = Math.floor(p.dist(l.x1, l.y1, l.x2, l.y2) * 2)
			ctx.strokeStyle = `rgba(0,0,0,${l.alpha})`
			ctx.beginPath()
			for (let i = 0; i <= res; i++) {
				const v = i / res
				const [x, y] = def(p.lerp(l.x1, l.x2, v), p.lerp(l.y1, l.y2, v))
				if (i === 0) ctx.moveTo(x, y)
				else ctx.lineTo(x, y)
			}
			ctx.stroke()
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "cc",
	})
}

new p5(sketch)
