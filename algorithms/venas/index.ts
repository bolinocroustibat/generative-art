import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

// Number of veins and steps tried by each
const VEINS = 1000
const STEPS = 10000
// Time spent walking veins per frame, in milliseconds
const FRAME_BUDGET = 50

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let unit = 1
	let det = 0
	let des = 0
	let cursor = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	// Veins are walked over several frames; the random state carries over
	p.draw = (): void => {
		if (rgbColors.length === 0) return
		if (cursor >= VEINS) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		const start = performance.now()
		while (cursor < VEINS && performance.now() - start < FRAME_BUDGET) {
			vein()
			cursor++
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(20)
		// The Processing sketch was 960 x 960: noise and step length run in its units
		unit = p.min(p.width, p.height) / 960
		det = p.random(0.001)
		des = p.random(1000)
		cursor = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	const field = (x: number, y: number): number =>
		p.noise(des + (x / unit) * det, des + (y / unit) * det)

	// A walker that only moves along the iso-line of the noise field it started on
	const vein = (): void => {
		let xx = p.random(p.width)
		let yy = p.random(p.height)
		const val = field(xx, yy)
		let dir = p.random(p.TWO_PI)
		const [r, g, b] = rcol()
		ctx.strokeStyle = `rgba(${r},${g},${b},${90 / 255})`
		ctx.lineWidth = unit
		ctx.beginPath()
		ctx.moveTo(xx, yy)
		for (let j = 0; j < STEPS; j++) {
			const ndir = dir + p.random(p.random(-p.HALF_PI), p.random(p.HALF_PI))
			const nx = xx + Math.cos(ndir) * unit
			const ny = yy + Math.sin(ndir) * unit
			const nv = field(nx, ny)
			dir += p.random(-0.1, 0.1)
			if (Math.abs(nv - val) < 0.002) {
				ctx.lineTo(nx, ny)
				dir = ndir
				xx = nx
				yy = ny
			}
		}
		ctx.stroke()
	}

	const rcol = (): Rgb => rgbColors[p.floor(p.random(rgbColors.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "venas",
	})
}

new p5(sketch)
