import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 px wide
const DESIGN_SIZE = 960

const sketch = (p: p5) => {
	let seed: number

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		// Drawn before the seed in the original, so the view changes on every render
		const time = p.random(10)

		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(230)

		// Default perspective camera, like Processing's, centered on the canvas
		const unit = p.min(p.width, p.height) / DESIGN_SIZE
		p.push()
		p.scale(1.2 * unit)
		p.rotateX(p.PI * time)
		p.rotateY(p.PI * time)
		p.rotateZ(p.PI * time)

		const size = 400

		p.stroke(0)
		p.strokeWeight(1)
		p.line(-size, 0, 0, size, 0, 0)
		p.line(0, -size, 0, 0, size, 0)
		p.line(0, 0, -size, 0, 0, size)

		const d1 = p.random(0.1) * 10.1
		const d2 = p.random(0.1) * 10.1
		const d3 = p.random(0.1) * 10.1
		const i1 = p.random(p.TWO_PI) * p.random(1)
		const i2 = p.random(p.TWO_PI) * p.random(1)
		const i3 = p.random(p.TWO_PI) * p.random(1)
		p.noFill()
		p.stroke(0, 120)
		p.beginShape()
		for (let i = 0; i < 100000; i++) {
			p.vertex(
				p.cos(i1 + d1 * i) * size,
				p.cos(i2 + d2 * i) * size,
				p.cos(i3 + d3 * i) * size,
			)
		}
		p.endShape()
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "grita",
	})
}

new p5(sketch)
