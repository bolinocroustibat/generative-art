import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 600 x 600
const BASE_W = 600
const BASE_H = 600
const STEPS = 1200
// Processing's frameRate when the sketch is running
const FRAME_RATE = 60
// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 40

type Particula = {
	stroke: p5.Color
	fill: p5.Color
	x: number
	y: number
	t: number
	da: number
	vel: number
	des: number
}

// lovetrigonometri (2014): particles chase a target that runs once around a wobbling
// circle, leaving translucent dots. Drawn over several frames.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ready = false
	let unit = 1
	let w = BASE_W
	let h = BASE_H
	let particulas: Particula[] = []
	let step = STEPS
	let cv = 1
	let av = 0
	let amplitud = 0.3

	// Read by scripts/smoke.ts: "false" while drawing, "true" when finished
	const setDone = (value: "true" | "false"): void => {
		const canvas = (p.drawingContext as CanvasRenderingContext2D).canvas
		canvas.dataset.done = value
	}

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
		ready = true
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	// Translucent stroke and fill of one color (separate objects)
	const tints = (hex: string): { stroke: p5.Color; fill: p5.Color } => {
		const stroke = p.color(hex)
		stroke.setAlpha(30)
		const fill = p.color(hex)
		fill.setAlpha(20)
		return { stroke, fill }
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width / BASE_W, p.height / BASE_H)
		w = p.width / unit
		h = p.height / unit

		particulas = []
		const cant = p.floor(p.random(3, 300))
		for (let i = 0; i < cant; i++) {
			particulas.push({
				...tints(rcol()),
				x: w * 0.4,
				y: 0,
				da: p.random(0.5),
				vel: p.random(0.2, 1),
				des: p.random(0.2, 1.8),
				t: p.random(2, 12),
			})
		}
		p.background(20)
		cv = p.random(1, 10)
		av = p.random(p.TWO_PI)
		amplitud = p.random(0.2, 0.4)
		step = 0
		setDone("false")
		p.loop()
	}

	const advance = (j: number): void => {
		const aa = p.TWO_PI * (1 / STEPS) * j
		const amp = BASE_W * (amplitud - p.cos(p.TWO_PI * (j / STEPS) * cv) / 20)
		const cx = w / 2 + p.cos(aa + av) * amp
		const cy = h / 2 + p.sin(aa + av) * amp
		for (const q of particulas) {
			const ang = p.atan2(cy - q.y, cx - q.x)
			const v = q.vel * p.dist(q.x, q.y, cx, cy) * 0.4
			q.x += p.cos(ang) * v + p.cos(q.da * FRAME_RATE) * v * (q.des + 0.3)
			q.y += p.sin(ang) * v + p.sin(q.da * FRAME_RATE) * v * (q.des + 0.3)
			p.stroke(q.stroke)
			p.fill(q.fill)
			p.ellipse(q.x, q.y, q.t, q.t)
		}
	}

	p.draw = (): void => {
		if (!ready) return
		if (step >= STEPS) {
			if (p.isLooping()) {
				p.noLoop()
				setDone("true")
			}
			return
		}
		const start = performance.now()
		p.push()
		p.scale(unit)
		while (step < STEPS && performance.now() - start < FRAME_BUDGET) {
			advance(step)
			step++
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "lovetrigonometri",
	})
}

new p5(sketch)
