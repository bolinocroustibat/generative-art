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
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (alpha: number): p5.Color => {
		const c = p.color(colors[p.floor(p.random(colors.length))])
		return p.color(p.red(c), p.green(c), p.blue(c), alpha)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		// The original is 960 x 960: noise is sampled in its pixel units
		const unit = p.min(p.width, p.height) / 960

		p.blendMode(p.BLEND)
		p.background("#1E211C")
		p.blendMode(p.ADD)

		p.stroke(255, 5)
		const step = 8 * unit
		for (let i = 0; i <= p.max(p.width, p.height); i += step) {
			p.line(i, 0, i, p.height)
			p.line(0, i, p.width, i)
		}

		const det = p.random(0.01)
		const det2 = p.random(0.01, 0.1) * p.random(1)
		const des = p.random(100)

		const cc = p.floor(p.random(180, 480))
		for (let j = 0; j <= cc; j++) {
			p.fill(rcol(6))
			p.stroke(rcol(22))
			p.beginShape()
			for (let i = -2; i <= p.width + 2; i++) {
				const y =
					p.noise((i / unit) * det + des, j * det2) * (p.height / 2) +
					p.map(j, 0, cc, -p.height, p.height)
				p.vertex(i, y)
			}
			p.vertex(p.width + 2, p.height)
			p.vertex(-2, p.height)
			p.endShape(p.CLOSE)
		}
		p.blendMode(p.BLEND)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "perlintextures",
	})
}

new p5(sketch)
