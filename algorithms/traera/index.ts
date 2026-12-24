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
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(99999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.resetMatrix()
		p.blendMode(p.BLEND)
		p.background(0)
		p.blendMode(p.ADD)
		p.noStroke()

		// Drawn in a space where the short side of the canvas is 960 units
		const unit = p.min(p.width, p.height) / 960
		const w = p.width / unit
		const h = p.height / unit
		p.scale(unit)

		const count = p.floor((60 * w * h) / 960 ** 2)
		for (let i = 0; i < count; i++) {
			let x = w * p.random(1)
			let y = h * p.random(1)
			p.random(5)
			x -= x % 20
			y -= y % 20
			const s = 2 ** p.floor(p.random(7)) * 10
			const col = p.color(colors[p.floor(p.random(colors.length))])
			let a1 = 90
			let a2 = 10
			if (p.random(1) < 0.5) [a1, a2] = [a2, a1]
			p.fill(p.red(col), p.green(col), p.blue(col), p.random(a2, a1))
			p.circle(x, y, s)
			p.fill(p.red(col), p.green(col), p.blue(col), p.random(a2, a1))
			p.circle(x, y, s * 0.1)
		}
		p.blendMode(p.BLEND)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(99999))
			generate()
		},
		algorithmName: "traera",
	})
}

new p5(sketch)
