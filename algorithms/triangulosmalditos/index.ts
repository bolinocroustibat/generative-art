import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Greys only, as in the original: no palette
const sketch = (p: p5) => {
	let seed: number

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		p.rectMode(p.CENTER)
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): number => {
		const v = p.random(1) < 0.4 ? 0 : 225
		return p.random(30) + v
	}

	const generate = (): void => {
		p.randomSeed(seed)
		// The original is 960 x 960 on a 50 px grid
		const unit = p.min(p.width, p.height) / 960
		const grid = 50 * unit

		// The original never clears: Processing's default grey shows through
		p.background(204)
		p.push()
		p.translate(p.width / 2, p.height / 2)
		p.rotate(p.PI / 4)

		const cc = 8000
		for (let i = 0; i < cc; i++) {
			let xx = p.random(-p.width * 1.5, p.width * 1.5)
			let yy = p.random(-p.height * 1.5, p.height * 1.5)
			const ss =
				(50 *
					2 **
						(p.floor(p.random(1, p.map(i, 0, cc, 10, 2))) +
							3 * p.floor(p.random(1.02))) *
					p.random(0, 1) +
					1) *
				unit
			xx -= xx % grid
			yy -= yy % grid
			const c = rcol()
			if (p.random(1) < 0.5 && i < cc / 2) {
				p.stroke(0, 3)
				p.noFill()
				for (let j = 5; j > 0; j--) {
					p.strokeWeight(j * unit)
					p.rect(xx, yy, ss, ss)
				}
				p.fill(c)
				p.noStroke()
				p.rect(xx, yy, ss, ss)
			} else if (p.random(1) < 0.5) {
				p.stroke(0, 2)
				p.noFill()
				for (let j = 5; j > 0; j--) {
					p.strokeWeight(j * unit)
					p.triangle(xx - ss / 2, yy, xx, yy + ss / 2, xx + ss / 2, yy)
				}
				p.fill(c)
				p.noStroke()
				p.triangle(xx - ss / 2, yy, xx, yy + ss / 2, xx + ss / 2, yy)
			} else {
				p.stroke(0, 3)
				p.noFill()
				for (let j = 3; j > 0; j--) {
					p.strokeWeight(j * unit)
					p.rect(xx, yy, ss, ss * p.random(0, 0.1))
				}
				p.fill(c)
				p.noStroke()
				p.rect(xx, yy, ss, ss * p.random(0, 0.1))
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "triangulosmalditos",
	})
}

new p5(sketch)
