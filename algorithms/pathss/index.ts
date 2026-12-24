import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SPACE = 960
// Time spent drawing paths per frame, in milliseconds
const FRAME_BUDGET = 40
const PATHS = 40
const STEPS = 500

type Dot = { x: number; y: number; s: number; style: string }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D
	let cursor = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (value: number): p5.Color => {
		const v = Math.abs(value) % colors.length
		const c1 = p.color(colors[Math.floor(v % colors.length)])
		const c2 = p.color(colors[Math.floor((v + 1) % colors.length)])
		return p.lerpColor(c1, c2, v % 1)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		ctx.canvas.dataset.done = "false"
		p.background(0)
		cursor = 0
		p.loop()
	}

	// One path per step: a strip of 300 x 40 dots stamped along a noise flow
	const drawPath = (): void => {
		const ww = 300
		const hh = 40

		const desAng = p.random(10000)
		const detAng = p.random(0.001)
		let x = p.random(SPACE)
		let y = p.random(SPACE)
		const vel = p.random(10)
		const actSeed = Math.trunc(p.random(999999))

		// The same dots are stamped at every step: the random state restarts from actSeed
		p.randomSeed(actSeed)
		const ic = p.random(colors.length)
		const dc = p.random(0.1)
		const dots: Dot[] = []
		for (let i = 0; i < 20; i++) {
			const s = p.random(80) * p.random(1) * p.random(1) * 0.1
			const col = getColor(ic + dc * i)
			const alpha = p.random(p.random(120), 255) / 255
			const style = `rgba(${p.red(col)}, ${p.green(col)}, ${p.blue(col)}, ${alpha})`
			dots.push({ x: p.random(ww), y: p.random(hh), s, style })
		}

		for (let j = 0; j < STEPS; j++) {
			const ang =
				simplexNoise(desAng + x * detAng, desAng + y * detAng) * p.TWO_PI * 2
			x += Math.cos(ang) * vel
			y += Math.sin(ang) * vel
			ctx.save()
			ctx.translate(x, y)
			ctx.rotate(ang)
			for (const dot of dots) {
				ctx.fillStyle = dot.style
				ctx.beginPath()
				ctx.arc(dot.x, dot.y, dot.s * 0.5, 0, p.TWO_PI)
				ctx.fill()
			}
			ctx.restore()
		}
	}

	p.draw = (): void => {
		if (cursor >= PATHS) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		p.push()
		const unit = Math.max(p.width, p.height) / SPACE
		p.translate((p.width - SPACE * unit) / 2, (p.height - SPACE * unit) / 2)
		p.scale(unit)
		const start = performance.now()
		while (cursor < PATHS && performance.now() - start < FRAME_BUDGET) {
			drawPath()
			cursor++
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "pathss",
	})
}

new p5(sketch)
