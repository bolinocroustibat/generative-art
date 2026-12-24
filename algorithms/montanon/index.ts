import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// A 400 x 400 grid of short noise-steered strokes whose color drifts along the palette and
// whose alpha oscillates along each stroke. Drawn row by row over several frames.
const SUB = 400
const FRAME_BUDGET_MS = 40

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let row = 0
	let field = {
		detAng: 0,
		desAng: 0,
		desCol: 0,
		detAmp: 0,
		desAmp: 0,
		detDes: 0,
		desDes: 0,
	}

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const canvasData = (): DOMStringMap =>
		(p.drawingContext as CanvasRenderingContext2D).canvas.dataset

	let rgb: number[][] = []

	// Interpolated palette color at position v, as [r, g, b]
	const getColor = (v: number): number[] => {
		const n = rgb.length
		const a = Math.abs(v) % n
		const c1 = rgb[Math.floor(a) % n]
		const c2 = rgb[Math.floor(a + 1) % n]
		const t = a % 1
		return [0, 1, 2].map((i) => c1[i] + (c2[i] - c1[i]) * t)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.noiseDetail(2)
		p.background(0)
		rgb = colors.map((c) => {
			const col = p.color(c)
			return [p.red(col), p.green(col), p.blue(col)]
		})
		field = {
			detAng: p.random(0.004, 0.006) * 0.1,
			desAng: p.random(1000),
			desCol: p.random(1000),
			detAmp: p.random(0.004, 0.006) * 0.1,
			desAmp: p.random(1000),
			detDes: p.random(0.004, 0.006) * 0.1,
			desDes: p.random(1000),
		}
		row = 0
		canvasData().done = "false"
		p.loop()
	}

	const drawRow = (j: number): void => {
		const f = field
		const n = colors.length
		for (let i = 0; i < SUB; i++) {
			p.random(250)
			p.random(0.5)
			p.random(n)
			let x = p.width * p.lerp(-0.05, 1.05, (i + p.random(-0.3, 0.3)) / SUB)
			let y = p.height * p.lerp(-0.05, 1.05, (j + p.random(-0.3, 0.3)) / SUB)
			const detCol = p.map(
				p.noise(f.desAmp + x * f.detAmp, f.desAmp + x * f.detAmp),
				0,
				1,
				0.001,
				0.002,
			)
			const ic = p.noise(f.desCol + x * detCol, f.desCol + y * detCol) * n * 2
			const dc = p.random(0.9) * p.random(0.2)
			p.strokeWeight(p.random(0.2, p.random(0.4, 1.8)))
			const alp = p.random(40, 250) * p.random(0.1, 0.9)
			const osc = p.random(10.1) * p.random(1) * p.random(0.5, 1)
			const velX = p.random(0.4, 1.8) * 0.8
			const velY = p.random(0.4, 1.8) * 0.8
			for (let k = 0; k < 40; k++) {
				const des = p.lerp(
					0.01,
					2,
					p.noise(f.desDes + x * f.detDes, f.desDes + x * f.detDes),
				)
				const inner = p.noise(f.desAng + x * f.detAng, f.desAng + y * f.detAng)
				const a =
					p.noise(p.noise(200 + Math.cos(inner * p.TWO_PI * 12) * des)) *
					p.TWO_PI *
					20
				const nx = x + Math.cos(a) * velX
				const ny = y + Math.sin(a) * velY
				const alpha = alp * Math.cos(k * osc)
				if (k < 39 && alpha > 0) {
					const [r, g, b] = getColor(ic + dc * k)
					p.stroke(r, g, b, alpha)
					p.line(x, y, nx, ny)
				}
				x = nx
				y = ny
			}
		}
	}

	p.draw = (): void => {
		if (canvasData().done !== "false") return
		p.noFill()
		const start = performance.now()
		while (row < SUB && performance.now() - start < FRAME_BUDGET_MS) {
			drawRow(row)
			row++
		}
		if (row >= SUB) {
			canvasData().done = "true"
			p.noLoop()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "montanon",
	})
}

new p5(sketch)
