import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 600 x 800
const BASE_W = 600
const BASE_H = 800

// helve1 (2014): a thousand pale "Dormir." in random hues, five large ones on top and a
// light frame. The Helvetica Bold .vlw bitmap fonts become a Helvetica CSS stack.
const FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif'

const sketch = (p: p5) => {
	let seed: number

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.min(p.width / BASE_W, p.height / BASE_H)
		const w = p.width / unit
		const h = p.height / unit

		p.push()
		p.scale(unit)
		// Processing's default background
		p.background(204)
		p.noStroke()
		p.textFont(FONT)
		p.textStyle(p.BOLD)

		p.colorMode(p.HSB, 360, 100, 100)
		p.textAlign(p.CENTER, p.CENTER)
		p.textSize(90)
		for (let i = 0; i < 1000; i++) {
			p.fill(p.random(360), p.random(0, 20), 80)
			p.text("Dormir.", p.random(w), p.random(h))
		}

		p.colorMode(p.RGB, 255)
		p.fill(220)
		p.textAlign(p.LEFT, p.TOP)
		p.textSize(128)
		for (let i = 0; i < 5; i++) {
			p.text("Dormir.", 30, 30 + i * 110)
		}
		p.rect(0, 0, w, 10)
		p.rect(0, 0, 10, h)
		p.rect(w - 10, 0, 10, h)
		p.rect(0, h - 30, w, 30)
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "helvetica",
	})
}

new p5(sketch)
