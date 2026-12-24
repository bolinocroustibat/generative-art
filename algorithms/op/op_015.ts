import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const sketch = (p: p5) => {
	let seed: number

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// WEBGL for per-vertex fill gradients, with the origin moved back to the top-left
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.smooth()
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)
		p.push()
		p.translate(-p.width / 2, -p.height / 2)

		const scale = p.min(p.width, p.height) / 960
		const div = p.floor(p.random(4, p.random(8, 120)))
		const ss = p.height / div
		const det = p.random(0.01) / scale
		const des = p.random(10000)
		const amp = p.random(1, 8)
		const umbral = 0
		p.noiseDetail(2)
		p.noStroke()
		const c1 = p.color(0)
		const c2 = p.color(255)
		const step = 1
		const offset = (x: number, y: number): number => {
			let nn = p.noise(des + x * det, des + y * det)
			nn = p.constrain(p.map(nn, umbral, 1, 0, 1), 0, 1)
			return nn * ss * amp
		}
		for (let j = Math.trunc(-amp); j < div + amp; j++) {
			const y1 = ss * j
			const y2 = ss * j + ss
			// Top edge in c1, bottom edge in c2: a strip keeps the vertical gradient
			p.beginShape(p.TRIANGLE_STRIP)
			for (let i = 0; i <= p.width; i += step) {
				p.fill(c1)
				p.vertex(i, y1 + offset(i, y1))
				p.fill(c2)
				p.vertex(i, y2 + offset(i, y2))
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
		algorithmName: "op/op_015",
	})
}

new p5(sketch)
