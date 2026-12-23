import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 1000 x 600
const DESIGN_HEIGHT = 600

// A grid of small circles, each cut into pie slices of random colors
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

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.min(p.width, p.height) / DESIGN_HEIGHT
		p.background(getRandomColor(p, colors))
		const bordes = p.floor(p.random(4, 12)) * 2 * unit
		const tam = p.floor(p.random(4, 10)) * unit
		const cx = p.floor((p.width - bordes * 2) / tam)
		const sw = (p.width - bordes * 2 - cx * tam) / (cx - 1)
		const cy = p.floor((p.height - bordes * 2) / tam)
		const sh = (p.height - bordes * 2 - cy * tam) / (cy - 1)
		p.noStroke()
		for (let j = 0; j < cy; j++) {
			for (let i = 0; i < cx; i++) {
				const x = bordes + tam / 2 + (tam + sw) * i
				const y = bordes + tam / 2 + (tam + sh) * j
				const ang = p.random(p.TWO_PI)
				const cant = p.floor(p.random(2, 12))
				const da = p.TWO_PI / cant
				for (let k = 0; k < cant; k++) {
					p.fill(getRandomColor(p, colors))
					p.arc(x, y, tam, tam, ang + da * k, ang + da * (k + 1))
				}
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "circulosdete",
	})
}

new p5(sketch)
