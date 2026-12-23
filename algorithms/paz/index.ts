import p5 from "p5"
import {
	applyProcessingFilter,
	createProcessingFilter,
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import postSource from "./post.frag?raw"

// The Processing sketch was 960 px square
const BASE = 960

const sketch = (p: p5) => {
	let seed: number
	let post: p5.Shader

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		post = createProcessingFilter(p, postSource)
		seed = p.floor(p.random(999999))
		generate()
	}

	// A cube at a random spot and orientation in a box of 1000 units
	const cube = (size: number): void => {
		p.translate(p.random(-500, 500), p.random(-500, 500), p.random(-500, 500))
		p.rotateX(p.random(p.TAU))
		p.rotateY(p.random(p.TAU))
		p.rotateZ(p.random(p.TAU))
		p.box(size)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(240)

		// Processing's default P3D camera: the z = 0 plane maps one to one onto the canvas
		const fov = p.PI / 3
		const eyeZ = p.height / 2 / p.tan(fov / 2)
		p.perspective(fov, p.width / p.height, eyeZ / 10, eyeZ * 10)
		p.camera(0, 0, eyeZ, 0, 0, 0, 0, 1, 0)

		const unit = p.min(p.width, p.height) / BASE
		const W = p.width / unit
		const H = p.height / unit

		p.push()
		p.scale(unit)
		p.translate(-W / 2, -H / 2)
		p.translate(p.random(W), p.random(H))

		// Flat colors: full ambient light only
		p.ambientLight(255, 255, 255)
		p.noStroke()

		// Large black cubes
		const big = 200
		for (let i = 0; i < big; i++) {
			p.push()
			p.noStroke()
			p.fill(0)
			cube(80)
			p.pop()
		}
		p.noStroke()

		// Small black and white cubes
		for (let i = 0; i < 800; i++) {
			p.push()
			p.fill(p.random(1) < 0.5 ? 0 : 240)
			cube(10)
			p.pop()
		}

		// Specks
		for (let i = 0; i < 800; i++) {
			p.push()
			p.fill(p.random(1) < 0.5 ? 0 : 240)
			cube(2)
			p.pop()
		}
		p.pop()

		applyProcessingFilter(p, post)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "paz",
	})
}

new p5(sketch)
