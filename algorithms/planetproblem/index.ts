import p5 from "p5"
import {
	applyProcessingFilter,
	createProcessingFilter,
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import postSource from "./post.frag?raw"

// planetProblem (2015): a slowly tumbling lit planet of a random color, bristling
// with four hundred antennas tipped by red or green cubes, over a dark grid, through
// a chromatic aberration, grain and vignette pass
// The Processing sketch was 640 x 640 (P3D)
const BASE = 640

const sketch = (p: p5) => {
	let seed: number
	let post: p5.Shader
	let ready = false

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		post = createProcessingFilter(p, postSource)
		seed = p.floor(p.random(999999999))
		ready = true
	}

	p.draw = (): void => {
		if (!ready) return
		const fc = p.frameCount
		p.randomSeed(seed)
		const unit = p.min(p.width, p.height) / BASE
		const w = p.width / unit
		const h = p.height / unit

		p.background(20)
		p.push()
		// Processing coordinates: origin top left, in sketch units
		p.translate(-p.width / 2, -p.height / 2)
		p.scale(unit)
		p.stroke(16)
		p.strokeWeight(1)
		for (let i = 0; i <= w; i += 20) p.line(i, 0, i, h)
		for (let i = 0; i <= h; i += 20) p.line(0, i, w, i)

		p.translate(w / 2, h / 2, 0)
		p.rotateX(fc * 0.002)
		p.rotateY(fc * 0.00073)
		p.rotateZ(fc * 0.00007)

		p.lights()
		p.noStroke()
		p.fill(p.random(256), p.random(256), p.random(256))
		const s = BASE * p.random(0.2, 0.3)
		p.sphere(s, 48, 32)

		for (let i = 0; i < 400; i++) {
			p.push()
			p.rotateX(p.random(p.TWO_PI))
			p.rotateY(p.random(p.TWO_PI))
			p.rotateZ(p.random(p.TWO_PI))
			p.stroke(0)
			p.line(0, 0, 0, s + 8, 0, 0)
			p.translate(s + 8, 0, 0)
			p.fill(p.random(1) < 0.5 ? p.color(255, 0, 0) : p.color(0, 255, 0))
			p.box(2)
			p.pop()
		}
		p.pop()

		applyProcessingFilter(p, post, { time: p.millis() / 1000 })
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999999))
		},
		algorithmName: "planetproblem",
	})
}

new p5(sketch)
