import p5 from "p5"
import { loadBrushes2020 } from "../../helpers/brush2020.ts"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SPACE = 960

const sketch = (p: p5) => {
	let seed: number
	let brushes: p5.Image[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		const elements = await loadBrushes2020()
		brushes = await Promise.all(elements.map((img) => p.loadImage(img.src)))
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(20)

		const detAng = p.random(0.01)
		const desAng = p.random(10000)
		const detCol = p.random(0.002)

		p.push()
		p.scale(p.max(p.width, p.height) / SPACE)
		p.translate(-SPACE / 2, -SPACE / 2)
		const gl = p.drawingContext as WebGL2RenderingContext
		gl.disable(gl.DEPTH_TEST)
		p.noStroke()
		p.imageMode(p.CENTER)

		// Gray brush strokes in horizontal bands that thin out toward the middle and edges
		for (let i = 0; i < 10000; i++) {
			let xx = p.random(SPACE)
			const yy = p.random(SPACE)
			const ww = p.random(4, 12) * p.random(1) * 0.8
			// Two draws kept so each seed gives the same strokes as before
			p.random(20)
			p.random(1)
			let hh = ww * p.random(0.1, 0.3) * p.random(0.4, 1.2)
			xx -= (p.noise(xx * 0.01) * 2 - 1) * 500

			const gray =
				p.random(p.random(120), 255) * p.noise(xx * detCol, yy * detCol) * 1.3
			p.tint(gray, p.random(255) * p.random(1))
			p.push()
			p.translate(xx + p.random(-2, 2), yy + p.random(-2, 2))
			p.rotate(
				p.HALF_PI +
					(p.noise(desAng + xx * detAng, desAng + yy * detAng) * 2 - 1) * 0.1,
			)
			const amp = Math.abs(Math.sin((yy * p.TAU) / SPACE)) ** 0.7
			let sca = 3 + p.random(1)
			sca *= p.random(16, 24) * 1.4
			sca *= amp
			hh *= amp
			p.random(1) // draw kept for the same reason
			const brush = brushes[Math.floor(p.random(brushes.length))]
			p.image(brush, 0, 0, ww * sca, hh * sca)
			p.pop()
		}
		p.noTint()
		gl.enable(gl.DEPTH_TEST)
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "water",
	})
}

new p5(sketch)
