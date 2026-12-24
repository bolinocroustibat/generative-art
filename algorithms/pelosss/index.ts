import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 800 x 800
const BASE_W = 800
const BASE_H = 800
const CANTIDAD = 5000
// Time spent drawing hairs per frame, in milliseconds
const FRAME_BUDGET = 40

// pelosss (2014): five thousand shrinking hairs of shaded dots over fine diagonal
// lines. Drawn over several frames.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ready = false
	let cursor = CANTIDAD
	let unit = 1
	let w = BASE_W
	let h = BASE_H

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

	const pelo = (): void => {
		let x = p.random(-1.1, 1.1) * (w / 2) + w / 2
		let y = p.random(-1.1, 1.1) * (h / 2) + h / 2
		let ang = p.random(p.TWO_PI)
		let t = p.random(40)
		const vel = p.random(0.4, 2)
		while (t > 0) {
			ang += p.random(-0.5, 0.5)
			x += p.cos(ang) * vel
			y += p.sin(ang) * vel
			t *= p.random(0.9, 1)
			t -= p.random(0.1)
			if (t <= 0) break
			p.fill(rcol())
			p.ellipse(x, y, t, t)
			p.fill(255, 20)
			p.arc(x, y, t, t, p.PI, p.PI * 1.5)
			p.fill(0, 20)
			p.arc(x, y, t, t, 0, p.PI * 0.5)
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width / BASE_W, p.height / BASE_H)
		w = p.width / unit
		h = p.height / unit
		p.push()
		p.scale(unit)
		p.background(rcol())
		p.stroke(250, 20)
		p.strokeWeight(1)
		const des = p.random(2, 5)
		for (let i = -Math.trunc(p.random(des)); i < w + h; i += des) {
			p.line(i, -2, -2, i)
		}
		p.pop()
		cursor = 0
		setDone("false")
		p.loop()
	}

	// Hairs are drawn over several frames; the random state carries over
	p.draw = (): void => {
		if (!ready) return
		if (cursor >= CANTIDAD) {
			if (p.isLooping()) {
				p.noLoop()
				setDone("true")
			}
			return
		}
		const start = performance.now()
		p.push()
		p.scale(unit)
		p.noStroke()
		while (cursor < CANTIDAD && performance.now() - start < FRAME_BUDGET) {
			pelo()
			cursor++
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "pelosss",
	})
}

new p5(sketch)
