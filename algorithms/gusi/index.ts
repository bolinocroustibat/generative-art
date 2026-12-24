import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 px wide
const DESIGN_SIZE = 960

const sketch = (p: p5) => {
	let seed: number

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(255)

		const unit = p.min(p.width, p.height) / DESIGN_SIZE
		const virtualWidth = p.width / unit
		const virtualHeight = p.height / unit
		// 240 pieces on a 960 x 960 canvas, same density on any aspect ratio
		const count = p.round(
			(240 * virtualWidth * virtualHeight) / (DESIGN_SIZE * DESIGN_SIZE),
		)

		p.push()
		p.scale(unit)
		p.rectMode(p.CENTER)
		p.noStroke()
		for (let i = 0; i < count; i++) {
			let x = p.random(virtualWidth)
			let y = p.random(virtualHeight * 1.2)

			x -= x % 4
			y -= y % 4

			const s = p.random(20, 160) * 4 * p.random(0.2, 1)
			p.push()
			p.translate(x, y)
			p.rotate(p.random(p.PI) * p.floor(p.random(2)))
			p.fill(0)
			p.rect(0, 0, s * 0.2, s)
			const dd = 2 + p.random(p.random(40))
			const cc = p.floor(s / dd)
			for (let j = 1; j < cc; j++) {
				const yy = p.map(j, 0, cc, -s * 0.5, s * 0.5)
				p.fill(0)
				p.rect(0, yy, s * 0.42, 1.3)
				p.fill(255)
				p.rect(0, yy, s * 0.2, 1.3)
			}
			p.fill(255)
			p.ellipse(0, 0, s * 0.008, s * 0.008)
			p.pop()
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "gusi",
	})
}

new p5(sketch)
