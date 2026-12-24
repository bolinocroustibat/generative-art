import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch opened a PeasyCam 400 units away from the first box; the port
// frames the whole chain a little closer, as if zoomed in with the mouse
const CAMERA_DISTANCE = 220

const sketch = (p: p5) => {
	let seed: number

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.smooth()
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	// The chain of boxes wobbles over time, redrawn every frame as in the original
	p.draw = (): void => {
		// Drawn before reseeding, so this factor stays the same from one frame to the next
		const time = p.millis() * p.random(0.1)

		p.randomSeed(seed)
		p.background(0)

		// Same vertical field of view as Processing and PeasyCam
		const distance = CAMERA_DISTANCE
		p.perspective(p.PI / 3, p.width / p.height, distance / 10, distance * 10)

		p.noFill()
		p.stroke(255, 200)
		p.strokeWeight(1)
		p.push()
		let s = 16
		const d = p.random(1, 3)
		// Middle of the chain: the boxes shrink by 0.8 and step d times their size to the left
		const middle = (-d * 16 * (1 - 0.8 ** 12)) / 0.2 / 2
		p.camera(middle, 0, distance, middle, 0, 0, 0, 1, 0)
		const maxAng = p.random(0.8) * p.random(1)
		for (let i = 0; i < 12; i++) {
			p.line(-s, 0, 0, s, 0, 0)
			p.line(0, -s, 0, 0, s, 0)
			p.line(0, 0, -s, 0, 0, s)
			p.box(s * (1 + p.cos(time * p.random(0.4)) * 0.1))
			p.rotateX(p.random(-maxAng, maxAng) * p.cos(time * p.random(0.2)))
			p.rotateY(p.random(-maxAng, maxAng) * p.cos(time * p.random(0.2)))
			p.rotateZ(p.random(-maxAng, maxAng) * p.cos(time * p.random(0.2)))
			p.translate(-d * s, 0, 0)
			s *= 0.8
		}
		p.pop()
	}

	const generate = (): void => {
		p.randomSeed(seed)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "futurismo",
	})
}

new p5(sketch)
