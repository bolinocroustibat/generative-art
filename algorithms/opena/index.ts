import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled and centered on the canvas
const SPACE = 960

// Black and white stripes bent by layered noise and pulled toward the center
const sketch = (p: p5) => {
	let seed: number
	let detAng = 0
	let detDes = 0
	let detAng2 = 0
	let detDes2 = 0

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)

		seed = p.floor(p.random(999999))
		generate()
	}

	const def = (px: number, py: number): [number, number] => {
		let x = px
		let y = py
		let ang = p.noise(x * detAng, y * detAng) * p.TAU * 3
		let des =
			p.constrain((p.noise(x * detDes, y * detDes) - 0.6) * 4, 0, 1) * 40
		x += Math.cos(ang) * des
		y += Math.sin(ang) * des
		ang = p.noise(x * detAng2, y * detAng2) * p.TAU * 3
		des = p.constrain((p.noise(x * detDes2, y * detDes2) - 0.2) * 3, 0, 1) * 160
		x += Math.cos(ang) * des
		y += Math.sin(ang) * des

		const dd = (p.dist(x, y, SPACE * 0.5, SPACE * 0.5) * 220) / SPACE
		const aa = Math.atan2(SPACE * 0.5 - y, SPACE * 0.5 - x)
		x += Math.cos(aa) * dd
		y += Math.sin(aa) * dd
		return [x, y]
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.noiseDetail(4)

		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)
		p.background(255)

		p.push()
		p.scale(p.min(p.width, p.height) / SPACE)
		p.translate(-SPACE / 2, -SPACE / 2)

		detAng = p.random(0.001)
		detDes = p.random(0.02)
		detAng2 = p.random(0.001)
		detDes2 = p.random(0.01)

		const sub = Math.trunc(p.random(60, 90)) * 2
		const ss = SPACE / sub

		p.stroke(0)
		p.strokeWeight(1)
		for (let i = -20; i < sub + 20; i++) {
			p.fill(((i + 200) % 2) * 255)
			p.beginShape(p.QUAD_STRIP)
			for (let j = -100; j < SPACE + 100; j += 2) {
				const x1 = i * ss
				const x2 = x1 + ss
				const [ax, ay] = def(x1, j)
				const [bx, by] = def(x2, j)
				p.vertex(ax, ay)
				p.vertex(bx, by)
			}
			p.endShape()
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "opena",
	})
}

new p5(sketch)
