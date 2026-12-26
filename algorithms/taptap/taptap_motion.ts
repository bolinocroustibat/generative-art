import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in an 800 x 800 space, scaled to fit the canvas
const BASE = 800

type Item = {
	x: number
	y: number
	s: number
	cl: string
	isLoader: boolean
	weight: number
	c: number
	speed: number
}

// Moving version of taptap: the same thousand loaders and progress bars, each filling up one,
// two or three times per loop and starting over when full. At time 0 it is the still's picture;
// it loops seamlessly.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let items: Item[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const color = (index: number): string => colors[index % colors.length]

	const bar = (
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		s: number,
		c: number,
		cl: string,
	): void => {
		p.push()
		p.strokeWeight(s)
		p.stroke(color(1))
		p.line(x1, y1, x2, y2)
		p.stroke(cl)
		p.line(x1, y1, x1 + (x2 - x1) * c, y1 + (y2 - y1) * c)
		p.pop()
	}

	const loader = (
		x: number,
		y: number,
		s: number,
		c: number,
		cl: string,
	): void => {
		p.push()
		p.noStroke()
		p.fill(226)
		p.ellipse(x, y, s, s)
		p.fill(cl)
		p.arc(x, y, s, s, p.PI * 1.5, p.PI * (1.5 + c * 2))
		p.fill(0, 18)
		p.ellipse(x, y, s * 0.69, s * 0.69)
		p.fill(color(2))
		p.ellipse(x, y, s * 0.6, s * 0.6)
		p.pop()
	}

	const build = (): void => {
		p.randomSeed(seed)
		const unit = p.min(p.width / BASE, p.height / BASE)
		const width = p.width / unit
		const height = p.height / unit
		items = []
		for (let i = 0; i < 1000; i++) {
			const x = p.random(width)
			const y = p.random(height)
			const s = p.random(10, 380) * p.random(1)
			const cl = color(3 + p.floor(p.random(3)))
			const isLoader = p.random(100) < 80
			const weight = isLoader ? 0 : s * p.random(0.04, 0.12)
			const c = p.random(1)
			items.push({ x, y, s, cl, isLoader, weight, c, speed: 1 })
		}
		// Fill speeds, in whole fills per loop, drawn after the picture's own random values
		for (const item of items) item.speed = 1 + p.floor(p.random(3))
	}

	p.draw = (): void => {
		if (items.length === 0) return

		const turns = loopPhase(p) / p.TWO_PI
		const unit = p.min(p.width / BASE, p.height / BASE)
		p.background(252)
		p.push()
		p.scale(unit)
		for (const { x, y, s, cl, isLoader, weight, c, speed } of items) {
			const fill = c + speed * turns
			const fraction = fill - Math.floor(fill)
			if (isLoader) {
				loader(x, y, s, fraction, cl)
			} else {
				bar(x - s / 2, y, x + s / 2, y, weight, fraction, cl)
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "taptap/taptap_motion",
	})
}

new p5(sketch)
