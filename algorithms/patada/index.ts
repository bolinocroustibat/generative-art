import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SPACE = 960
// Time spent drawing lines per frame, in milliseconds
const FRAME_BUDGET = 40

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D

	// State of the drawing in progress
	let det = 0
	let detCol = 0
	let ampX = 1
	let ccc = 0
	let ialp = 0
	let valp = 0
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
		return p.lerpColor(c1, c2, (v % 1) ** 0.9)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		ctx.canvas.dataset.done = "false"
		p.blendMode(p.BLEND)
		p.background(0)

		det = p.random(0.001)
		detCol = p.random(0.0005)
		ampX = p.random(1, 6)
		ccc = Math.trunc(p.random(1200, 2000) * 8)
		ialp = p.random(p.TWO_PI)
		valp = p.random(0.05) * p.random(1)
		cursor = 0
		p.loop()
	}

	// Each line wanders down the canvas, steered by noise; lines add up their light
	p.draw = (): void => {
		if (cursor >= ccc) {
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
		ctx.globalCompositeOperation = "lighter"
		ctx.lineWidth = 1
		ctx.lineJoin = "round"
		const start = performance.now()
		while (cursor < ccc && performance.now() - start < FRAME_BUDGET) {
			const i = cursor
			let x = SPACE * (0.5 + Math.cos((i / ccc) * ampX * p.PI) * 0.2)
			let y = p.map(i, 0, ccc, 0, SPACE)
			const cc = Math.trunc(p.random(200, 250) * 3)
			const col = getColor(p.noise(i * detCol) * colors.length * 4)
			const alpha = Math.max(0, Math.cos(ialp + valp * i) * 10 + 20) / 255
			ctx.strokeStyle = `rgba(${p.red(col)}, ${p.green(col)}, ${p.blue(col)}, ${alpha})`
			ctx.beginPath()
			const ia = p.noise(i * det, 0) * 10
			for (let j = 0; j < cc; j++) {
				const a = (p.noise(i * det, j * det) - ia) * 2.1
				x += Math.cos(a)
				y += Math.sin(a)
				if (j === 0) ctx.moveTo(x, y)
				else ctx.lineTo(x, y)
			}
			ctx.stroke()
			cursor++
		}
		ctx.globalCompositeOperation = "source-over"
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "patada",
	})
}

new p5(sketch)
