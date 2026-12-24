import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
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

	// Ten translucent tile grids of different densities stacked in depth
	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)
		p.push()
		p.scale(p.max(p.width, p.height) / SPACE)
		p.translate(-SPACE / 2, -SPACE / 2)
		for (let k = 0; k < 10; k++) {
			const cc = p.floor(p.random(80, 280) * 0.6)
			const ic1 = p.random(colors.length)
			const ic2 = p.random(colors.length)
			const dc = p.random(0.4)
			const det = p.random(0.002)
			p.random(0.001)
			p.random(0.001)
			const alpha = p.min(255, p.random(30, 120) * 1.9)
			drawTataLayer(p, colors, SPACE, {
				cc,
				ic1,
				ic2,
				dc,
				det,
				depth: 2,
				alpha,
			})
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "tatado",
	})
}

new p5(sketch)
