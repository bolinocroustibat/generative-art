import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 800 x 600
const BASE_W = 800
const BASE_H = 600
// The original added one trail per key press; this plays them on its own
const FRAMES_PER_TRAIL = 2
const MAX_TRAILS = 120

// Trails of shrinking translucent squares, each sliding along a gentle curve, piling up
// on a white page. A trail appears every few frames; any key other than space and s adds
// one more, as in the original, and space starts over on a blank page.
const sketch = (p: p5) => {
	let seed: number
	let unit = 1
	let w = BASE_W
	let h = BASE_H
	let trails = 0

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generar = (): void => {
		p.push()
		p.scale(unit)
		p.stroke(0, 80)
		p.fill(200, 40)
		let x = p.random(w)
		let y = p.random(h)
		const cant = 40
		let ang = p.random(p.TWO_PI)
		const da = p.random(-0.01, 0.01)
		const rot = p.random(p.TWO_PI)
		for (let i = 0; i < cant; i++) {
			p.push()
			p.translate(x, y)
			p.rotate(rot)
			const tam = cant - i
			const half = p.floor(tam / 2)
			p.rect(-half, -half, tam, tam)
			p.pop()
			ang += da
			x += p.cos(ang)
			y += p.sin(ang)
		}
		p.pop()
		trails++
	}

	const canvas = (): HTMLCanvasElement =>
		(p.drawingContext as CanvasRenderingContext2D).canvas

	const generate = (): void => {
		p.randomSeed(seed)
		unit = p.min(p.width / BASE_W, p.height / BASE_H)
		w = p.width / unit
		h = p.height / unit
		trails = 0
		p.background(255)
		canvas().dataset.done = "false"
		p.loop()
	}

	p.draw = (): void => {
		if (trails >= MAX_TRAILS) {
			canvas().dataset.done = "true"
			p.noLoop()
			return
		}
		if (p.frameCount % FRAMES_PER_TRAIL === 0) generar()
	}

	const keyboard = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "hotpoints",
	})

	p.keyPressed = (): void => {
		const key = p.key.toLowerCase()
		if (key === " " || key === "s") keyboard()
		else generar()
	}
}

new p5(sketch)
