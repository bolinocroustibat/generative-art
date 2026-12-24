import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(99999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.resetMatrix()
		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)
		p.blendMode(p.BLEND)
		p.background(0)
		p.blendMode(p.ADD)
		p.noStroke()

		// Perspective camera looking at the canvas plane, top-left origin
		const eyeZ = p.height / 2 / Math.tan(p.PI / 6)
		p.perspective(p.PI / 3, p.width / p.height, eyeZ / 10, eyeZ * 10)
		p.camera(0, 0, eyeZ, 0, 0, 0, 0, 1, 0)
		p.translate(-p.width / 2, -p.height / 2)

		// Drawn in a space where the short side of the canvas is 960 units
		const unit = p.min(p.width, p.height) / 960
		const w = p.width / unit
		const h = p.height / unit
		p.scale(unit)

		const count = p.floor((110 * w * h) / 960 ** 2)
		for (let i = 0; i < count; i++) {
			let x = w * p.random(1)
			let y = h * p.random(1)
			const z = 20 * p.floor(p.random(10))
			x -= x % 20
			y -= y % 20
			const r = 2 ** p.floor(p.random(7)) * 10 * 0.5
			const col = p.color(colors[p.floor(p.random(colors.length))])
			let a1 = 90
			let a2 = 5
			if (p.random(1) < 0.5) [a1, a2] = [a2, a1]

			// Each square sinks a little deeper than the previous one
			p.translate(0, 0, z - 100)

			const fill = (alpha: number): void => {
				p.fill(p.red(col), p.green(col), p.blue(col), alpha)
			}
			p.beginShape()
			if (p.random(1) < 0.5) {
				fill(a1)
				p.vertex(x + r, y - r)
				p.vertex(x + r, y + r)
				fill(a2)
				p.vertex(x - r, y + r)
				p.vertex(x - r, y - r)
			} else {
				fill(a1)
				p.vertex(x - r, y - r)
				p.vertex(x + r, y - r)
				fill(a2)
				p.vertex(x + r, y + r)
				p.vertex(x - r, y + r)
			}
			p.endShape(p.CLOSE)
		}
		p.blendMode(p.BLEND)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(99999))
			generate()
		},
		algorithmName: "traer",
	})
}

new p5(sketch)
