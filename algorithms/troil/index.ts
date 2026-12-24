import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { drawCornerShape } from "../../helpers/troil.ts"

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

	// A grid of cells, each with outlined rectangles shrinking into random corners
	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(getRandomColor(p, colors))
		const cc = Math.trunc(p.random(4, 9 * p.random(1)))
		const sw = p.width / (cc + 1)
		const sh = p.height / (cc + 1)
		const div = 10
		p.strokeWeight(2)
		p.stroke(0)
		for (let j = 0; j < cc; j++) {
			for (let i = 0; i < cc; i++) {
				const xx = (i + 0.5) * sw
				const yy = (j + 0.5) * sh
				p.random(1)
				for (let k = 0; k < div; k++) {
					if (p.random(1) < 0.5) continue
					p.fill(getRandomColor(p, colors))
					drawCornerShape(p, 1, xx, yy, sw, sh, 1 - k / div)
				}
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "troil",
	})
}

new p5(sketch)
