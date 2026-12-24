import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// A hundred white wireframed spheres scattered in a cube, on black.
// Drawn in a 960 x 960 space, scaled to the canvas.
const SPACE = 960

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
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.resetMatrix()
		p.background(0)
		const sc = p.max(p.width, p.height) / SPACE
		p.scale(sc)
		p.fill(255)
		p.stroke(0)
		p.strokeWeight(1)
		for (let i = 0; i < 100; i++) {
			p.push()
			p.rotateX(p.HALF_PI)
			p.translate(
				SPACE * p.random(-0.5, 0.5),
				SPACE * p.random(-0.5, 0.5),
				SPACE * p.random(-0.5, 0.5),
			)
			p.sphere(20)
			p.pop()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "ojosss",
	})
}

new p5(sketch)
