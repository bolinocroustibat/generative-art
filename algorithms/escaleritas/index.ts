import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Black and white only, like the original: its palette was never used
const sketch = (p: p5) => {
	let seed: number

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.background(0)
		p.resetMatrix()

		// The original picks its field of view before seeding
		const fov = p.PI / p.random(1.0, 1.3)
		const cameraZ = p.height / 2.0 / p.tan(fov / 2.0)
		p.perspective(fov, p.width / p.height, cameraZ / 100.0, cameraZ * 1000.0)

		// The original was 960 px tall
		const unit = p.height / 960

		p.push()
		p.translate(0, 0, 400 * unit)
		p.rotateX(-p.HALF_PI)

		p.randomSeed(seed)
		p.noiseSeed(seed)

		p.rotateX(p.HALF_PI * p.random(-1, 1))
		p.rotateY(p.HALF_PI * p.random(-1, 1))

		p.noStroke()
		for (let i = 0; i < 300; i++) {
			p.push()
			p.translate(0, 0, p.random(-p.width * 6, p.width * 6))
			v(
				p.random(10000) * unit,
				p.random(4, 220) * p.random(1) * unit,
				p.floor(p.random(2, 1000)),
			)
			p.pop()
		}
		p.pop()
	}

	// Two striped walls opening from the origin like a V, h tall, in sub steps
	const v = (s: number, h: number, sub: number): void => {
		const ang = p.PI * 1.5
		const amp = p.random(p.HALF_PI * 0.2, p.HALF_PI)
		const mh = h * 0.5

		const x1 = p.cos(ang + amp) * s
		const y1 = p.sin(ang + amp) * s
		const x2 = p.cos(ang - amp) * s
		const y2 = p.sin(ang - amp) * s

		p.beginShape(p.TRIANGLES)
		for (let i = 0; i < sub; i++) {
			const m1 = i / sub
			const m2 = (i + 1) / sub
			p.fill(i % 2 === 0 ? 255 : 0)
			quad(x1 * m1, y1 * m1, x1 * m2, y1 * m2, mh)
			p.fill(i % 2 === 1 ? 255 : 0)
			quad(x2 * m1, y2 * m1, x2 * m2, y2 * m2, mh)
		}
		p.endShape()
	}

	// Vertical quad from (ax, ay) to (bx, by), between z = -mh and z = +mh
	const quad = (
		ax: number,
		ay: number,
		bx: number,
		by: number,
		mh: number,
	): void => {
		p.vertex(ax, ay, mh)
		p.vertex(ax, ay, -mh)
		p.vertex(bx, by, -mh)
		p.vertex(ax, ay, mh)
		p.vertex(bx, by, -mh)
		p.vertex(bx, by, mh)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "escaleritas",
	})
}

new p5(sketch)
