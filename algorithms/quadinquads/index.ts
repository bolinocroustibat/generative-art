import p5 from "p5"
import {
	applyProcessingFilter,
	createProcessingFilter,
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import repeatSource from "./repeat.frag?raw"

type Square = { x: number; y: number; z: number }

// Nested square rings, ornamented along their top and left sides; the repeat
// shader then shows one quadrant of the drawing, zoomed in and mirrored
const sketch = (p: p5) => {
	let seed: number
	let repeat: p5.Shader

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		repeat = createProcessingFilter(p, repeatSource)
		seed = p.floor(p.random(99999999))
		generate()
	}

	const form1 = (x: number, y: number, w: number, h: number): void => {
		const amp = 0.5
		p.beginShape()
		p.vertex(x, y)
		p.vertex(x + w * amp, y)
		p.vertex(x + w, y + h - h * amp)
		p.vertex(x + w, y + h)
		p.vertex(x + w - w * amp, y + h)
		p.vertex(x, y + h * amp)
		p.endShape(p.CLOSE)
	}

	const form2 = (x: number, y: number, w: number, h: number): void => {
		const amp = 0.25
		p.beginShape()
		p.vertex(x, y + h * amp)
		p.vertex(x, y)
		p.vertex(x + w * amp, y)
		p.vertex(x + w * 0.5, y + h * amp)
		p.vertex(x + w - w * amp, y)
		p.vertex(x + w, y)
		p.vertex(x + w, y + h * amp)
		p.vertex(x + w - w * amp, y + h * 0.5)
		p.vertex(x + w, y + h - h * amp)
		p.vertex(x + w, y + h)
		p.vertex(x + w - w * amp, y + h)
		p.vertex(x + w * 0.5, y + h - h * amp)
		p.vertex(x + w * amp, y + h)
		p.vertex(x, y + h)
		p.vertex(x, y + h - h * amp)
		p.vertex(x + w * amp, y + h * 0.5)
		p.endShape(p.CLOSE)
	}

	const form3 = (x: number, y: number, w: number, h: number): void => {
		const amp = 0.3333
		p.beginShape()
		p.vertex(x, y + h)
		p.vertex(x, y)
		p.vertex(x + w, y)
		p.vertex(x + w, y + h * amp)
		p.vertex(x + w * amp, y + h * amp)
		p.vertex(x + w * amp, y + h)
		p.endShape(p.CLOSE)
		p.beginShape()
		p.vertex(x + w * (1 - amp), y + h * (1 - amp))
		p.vertex(x + w, y + h * (1 - amp))
		p.vertex(x + w, y + h)
		p.vertex(x + w * (1 - amp), y + h)
		p.endShape(p.CLOSE)
	}

	const rombo = (x: number, y: number, w: number, h: number): void => {
		p.beginShape()
		p.vertex(x + w * 0.5, y)
		p.vertex(x + w, y + h * 0.5)
		p.vertex(x + w * 0.5, y + h)
		p.vertex(x, y + h * 0.5)
		p.endShape(p.CLOSE)
	}

	const generate = (): void => {
		p.randomSeed(seed)

		// The original square is the 960 x 960 canvas; here the larger side,
		// so the zoomed quadrant fills the canvas
		const size = p.max(p.width, p.height)
		const rects: Square[] = [{ x: 0, y: 0, z: size }]

		p.background(255)
		p.stroke(0)
		p.strokeWeight((2 * size) / 960)
		p.noFill()
		const sub = 120
		const minDiv = p.floor(p.random(3, p.random(3, 20)))
		const maxDiv = p.floor(p.random(minDiv, 100))
		for (let i = 0; i < sub; i++) {
			const rect = rects[i]
			const div = p.floor(p.random(minDiv, p.random(minDiv, maxDiv)))
			const ss = rect.z / div
			rombo(rect.x, rect.y, ss, ss)
			const rnd = p.floor(p.random(4))
			for (let k = 1; k < p.floor(div / 2) + 1; k++) {
				if (rnd === 0) {
					p.rect(rect.x + k * ss, rect.y, ss, ss)
					p.rect(rect.x, rect.y + k * ss, ss, ss)
					p.ellipse(rect.x + ss * (k + 0.5), rect.y + ss * 0.5, ss * 0.8)
					p.ellipse(rect.x + ss * 0.5, rect.y + ss * (k + 0.5), ss * 0.8)
				} else if (rnd === 1) {
					form1(rect.x + k * ss, rect.y, ss, ss)
					form1(rect.x, rect.y + k * ss, ss, ss)
				} else if (rnd === 2) {
					form2(rect.x + k * ss, rect.y, ss, ss)
					form2(rect.x, rect.y + k * ss, ss, ss)
				} else {
					form3(rect.x + k * ss, rect.y, ss, ss)
					form3(rect.x, rect.y + k * ss, ss, ss)
				}
			}
			rects.push({ x: rect.x + ss, y: rect.y + ss, z: rect.z - ss * 2 })
		}

		applyProcessingFilter(p, repeat)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(99999999))
			generate()
		},
		algorithmName: "quadinquads",
	})
}

new p5(sketch)
