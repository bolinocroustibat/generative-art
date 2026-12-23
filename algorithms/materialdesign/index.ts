import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { MATERIAL } from "./material.ts"

// The Processing sketch was 960 x 960
const DESIGN_SIZE = 960
const DISCS = 1000

const sketch = (p: p5) => {
	let seed: number

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	// A thousand discs from two Material palettes, each with a soft drop shadow
	// built from five faint strokes of decreasing width.
	// The sketch picks its colors from its own Material table, not from the palette setting.
	const generate = (): void => {
		p.randomSeed(seed)
		p.background(234)
		const unit = p.min(p.width, p.height) / DESIGN_SIZE

		const p1 = p.floor(p.random(MATERIAL.length - 5))
		const p2 = p.floor(p.random(MATERIAL.length - 5))

		for (let i = 0; i < DISCS; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.random(20) * 2 ** p.random(4) * unit

			p.noFill()
			p.stroke(0, 2)
			for (let j = 5; j > 0; j--) {
				p.strokeWeight(j * unit)
				p.ellipse(x, y, s, s)
			}
			const palette = MATERIAL[p.random(1) < 0.5 ? p1 : p2]
			// The last shadow stroke (1 px, nearly transparent) stays on the disc
			p.fill(palette[p.floor(p.random(palette.length))])
			p.ellipse(x, y, s, s)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "materialdesign",
	})
}

new p5(sketch)
