import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to the canvas
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(250)

		const s0 = p.min(p.width, p.height) / 960
		p.push()
		p.translate((p.width - 960 * s0) / 2, (p.height - 960 * s0) / 2)
		p.scale(s0)
		for (let i = 0; i < 14; i++) {
			const x = p.random(960)
			const y = p.random(960)
			const s = 960 * p.random(0.1, 0.4)

			p.stroke(0)
			const c = p.color(rcol())
			c.setAlpha(p.random(255))
			p.fill(c)
			p.ellipse(x, y, s, s)

			p.noStroke()
			p.fill(0)
			p.ellipse(x, y, s * 0.1, s * 0.1)
			p.fill(rcol())
			p.ellipse(x, y, s * 0.02, s * 0.02)

			p.stroke(250)
			p.noFill()
			p.ellipse(x, y, s * 2, s * 2)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "spacee",
	})
}

new p5(sketch)
