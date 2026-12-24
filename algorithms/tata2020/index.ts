import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { drawTataLayer } from "../../helpers/tata.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SPACE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(getRandomColor(p, colors))
		p.push()
		p.scale(p.max(p.width, p.height) / SPACE)
		p.translate(-SPACE / 2, -SPACE / 2)
		const cc = p.floor(p.random(80, 280) * 0.2)
		const ic1 = p.random(colors.length)
		const ic2 = p.random(colors.length)
		const dc = p.random(0.2)
		const det = p.random(0.001)
		p.random(0.001)
		p.random(0.001)
		drawTataLayer(p, colors, SPACE, {
			cc,
			ic1,
			ic2,
			dc,
			det,
			depth: 1,
			alpha: 255,
		})
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "tata2020",
	})
}

new p5(sketch)
