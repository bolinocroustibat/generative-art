import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SPACE = 960
// Time spent drawing strokes per frame, in milliseconds
const FRAME_BUDGET = 60
const LAYERS = 6
// Every fourth stroke is drawn, four times as opaque, to keep the render fast
const LINE_STEP = 4
const STEPS = 800
const SAMPLE = 8
const samples = new Float64Array(STEPS / SAMPLE + 1)

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D
	let det = 0
	let detCol = 0
	let ampX = 1
	let ccc = 0
	let layer = 0
	let index = 0
	let ang = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (value: number): string => {
		const v = Math.abs(value) % colors.length
		const c1 = colors[p.floor(v) % colors.length]
		const c2 = colors[p.floor(v + 1) % colors.length]
		const c = p.lerpColor(p.color(c1), p.color(c2), (v % 1) ** 0.9)
		return `rgba(${p.red(c)}, ${p.green(c)}, ${p.blue(c)}, ${(10 * LINE_STEP) / 255})`
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(255)
		det = p.random(0.001) * 0.1
		detCol = p.random(0.0008, 0.001) * 0.001
		ampX = p.random(1, 6)
		ccc = p.floor(p.random(1200, 2000) * 16)
		layer = 0
		index = 0
		ang = p.PI * p.random(-1, 1)
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	// Strokes are drawn over several frames; the random state carries over
	p.draw = (): void => {
		if (layer >= LAYERS) return
		const scale = p.max(p.width, p.height) / SPACE
		p.push()
		p.translate((p.width - SPACE * scale) / 2, (p.height - SPACE * scale) / 2)
		p.scale(scale)
		ctx.lineWidth = 1
		const start = performance.now()
		while (performance.now() - start < FRAME_BUDGET) {
			if (index >= ccc) {
				layer++
				index = 0
				if (layer >= LAYERS) break
				ang = p.PI * p.random(-1, 1)
			}
			const i = index
			let x = SPACE * (0.5 + p.cos((i / ccc) * ampX * p.PI) * 0.2)
			let y = p.map(i, 0, ccc, SPACE * -0.1, SPACE * 1.1)
			ctx.strokeStyle = getColor(
				simplexNoise(i * detCol, 0) * colors.length * 40,
			)
			const ia = p.noise(i * det, 0) + ang
			// The noise field is smooth along a stroke: sample it every few steps
			for (let k = 0; k <= STEPS; k += SAMPLE) {
				samples[k / SAMPLE] = simplexNoise(i * det, k * det)
			}
			ctx.beginPath()
			for (let j = 0; j < STEPS; j++) {
				const k = Math.floor(j / SAMPLE)
				const t = (j % SAMPLE) / SAMPLE
				const n = samples[k] + (samples[k + 1] - samples[k]) * t
				const a = (n - ia) * 2.1
				x += Math.cos(a)
				y += Math.sin(a)
				if (j === 0) ctx.moveTo(x, y)
				else if (j % 4 === 3) ctx.lineTo(x, y)
			}
			ctx.stroke()
			index += LINE_STEP
		}
		p.pop()
		if (layer >= LAYERS) {
			p.noLoop()
			ctx.canvas.dataset.done = "true"
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "gradd",
	})
}

new p5(sketch)
