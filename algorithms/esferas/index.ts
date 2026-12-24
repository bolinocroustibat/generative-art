import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 600 x 600
const BASE_W = 600
const BASE_H = 600

// Esferas (2014): bars of exponential height, five units wide, side by side across
// the canvas. Only the first few fit; the rest fill the height, leaving their black
// outlines as a regular stripe. The original kept a one-color palette it never used.
const sketch = (p: p5) => {
	let unit = 1
	let w = BASE_W
	let h = BASE_H

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		generate()
	}

	const generate = (): void => {
		unit = p.min(p.width / BASE_W, p.height / BASE_H)
		w = p.width / unit
		h = p.height / unit

		p.push()
		p.scale(unit)
		p.background(0)
		p.fill(255)
		p.stroke(0)
		p.strokeWeight(1)
		for (let i = 0; i < w / 5; i++) {
			// Clamp so huge heights stay finite for the canvas
			const bar = p.min(p.exp(i), h * 4)
			p.rect(i * 5, h / 2 - bar / 2, 5, bar)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: generate,
		algorithmName: "esferas",
	})
}

new p5(sketch)
