import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 800 x 800
const BASE = 800
const CANTIDAD = 2000
// Time spent drawing hairs per frame, in milliseconds
const FRAME_BUDGET = 50

// Thick hairs: two thousand wandering trails of shrinking dots in random palette colors.
// The arrow keys step the seed back and forth, as in the original; its PDF export is dropped.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D
	let cursor = CANTIDAD
	let ready = false
	// Scale from sketch units to pixels, and the canvas size in sketch units
	let unit = 1
	let w = BASE
	let h = BASE

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// A CPU-backed context: many small paths raster faster in software
		const element = document.createElement("canvas")
		element.getContext("2d", { willReadFrequently: true })
		p.createCanvas(dimensions.width, dimensions.height, p.P2D, element)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
		ready = true
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const pelo = (): void => {
		let x = p.random(-1.1, 1.1) * (w / 2) + w / 2
		let y = p.random(-1.1, 1.1) * (h / 2) + h / 2
		let ang = p.random(p.TWO_PI)
		let t = p.random(10, 100)
		p.random(0.4, 0.8)
		while (t > 0.1) {
			ang += p.random(-0.1, 0.1)
			const vel = t * 0.025
			x += p.cos(ang) * vel
			y += p.sin(ang) * vel
			t *= p.random(0.98, 0.99)
			ctx.fillStyle = rcol()
			ctx.beginPath()
			ctx.arc(x * unit, y * unit, (t / 2) * unit, 0, Math.PI * 2)
			ctx.fill()
		}
	}

	// Hairs are drawn over several frames; the random state carries over
	p.draw = (): void => {
		if (!ready) return
		if (cursor >= CANTIDAD) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		const start = performance.now()
		while (cursor < CANTIDAD && performance.now() - start < FRAME_BUDGET) {
			pelo()
			cursor++
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width / BASE, p.height / BASE)
		w = p.width / unit
		h = p.height / unit
		p.background(colors[3 % colors.length])
		p.noStroke()
		cursor = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "pelosss_rever",
		customHandlers: {
			arrowleft: () => {
				seed--
				generate()
			},
			arrowright: () => {
				seed++
				generate()
			},
		},
	})
}

new p5(sketch)
