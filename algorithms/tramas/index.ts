import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 800 x 800
const BASE_W = 800
const BASE_H = 800

// tramas (2015): stacked rotated layers of dot screens and line grids, each blurring
// what lies below. The original sampled its colors from a photo (ref2.jpg) that is
// missing: the sketch's own palette, which it defined but never used, stands in.
// One layer is drawn per frame.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ready = false
	let unit = 1
	let w = BASE_W
	let h = BASE_H
	let ss = 10
	let layers = 0
	let layer = 0
	let rotation = 0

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

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width / BASE_W, p.height / BASE_H)
		w = p.width / unit
		h = p.height / unit

		p.push()
		p.scale(unit)
		p.background(rcol())
		p.stroke(255, 100)
		ss = p.floor(p.random(10, 40))
		p.strokeWeight(ss * p.random(0.2, 0.4))
		for (let i = 0; i < w + h; i += ss) {
			p.line(i, -2, -2, i)
		}
		p.pop()

		layers = p.floor(p.random(1, 14))
		layer = 0
		rotation = 0
		setDone("false")
		p.loop()
	}

	const drawLayer = (): void => {
		p.filter(p.BLUR, p.random(1.6) * unit)
		p.push()
		p.scale(unit)
		p.translate(w / 2, h / 2)
		// Rotations add up from layer to layer, like the original's single matrix
		rotation += p.random(p.TWO_PI)
		p.rotate(rotation)
		const ccc = Math.trunc(w + h)
		if (p.floor(p.random(2)) < 1) {
			p.random(10, 100) // the original's unused "sep"
			const tt = p.random(1, 5)
			p.noStroke()
			for (let j = -ccc; j < ccc; j += ss) {
				for (let i = -ccc; i < ccc; i += ss) {
					p.fill(rcol())
					p.ellipse(i, j, tt, tt)
				}
			}
		} else {
			p.random(1) // the original's unused "two"
			p.random(10, 100) // the original's unused "sep"
			const diag = p.dist(0, 0, w, h)
			p.strokeWeight(p.random(1, 5))
			for (let j = -ccc; j < ccc; j += ss) {
				const c = p.color(rcol())
				c.setAlpha(p.random(1) < 0.5 ? p.random(256) : 255)
				p.stroke(c)
				p.line(j, -diag, j, diag)
				p.line(-diag, j, diag, j)
			}
		}
		p.pop()
	}

	p.draw = (): void => {
		if (!ready) return
		if (layer >= layers) {
			if (p.isLooping()) {
				p.noLoop()
				setDone("true")
			}
			return
		}
		drawLayer()
		layer++
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "tramas",
	})
}

new p5(sketch)
