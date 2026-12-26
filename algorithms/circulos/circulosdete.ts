import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers"

// A grid of pie charts, each cut into two to eleven equal slices of random palette colors.
// Their size follows the canvas: from a fine texture of tiny pies to a few large ones.

const sketch = (p: p5) => {
	let seed: number
	let colors: string[]

	p.setup = async () => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = () => {
		p.randomSeed(seed)
		p.background(getRandomColor(p, colors))
		const short = p.min(p.width, p.height)
		const bordes = short * p.random(0.01, 0.06)
		// Pie size from about 1 % to 20 % of the short side, small sizes more likely
		const tam = short * p.lerp(0.01, 0.2, p.random(1) ** 2)
		// Gap between pies, from touching to half a pie
		const gap = tam * p.random(1) * p.random(0.5)
		const cx = p.max(1, p.floor((p.width - bordes * 2 + gap) / (tam + gap)))
		const cy = p.max(1, p.floor((p.height - bordes * 2 + gap) / (tam + gap)))
		// The leftover space is shared between the gaps, so the grid reaches the borders
		const sw = cx > 1 ? (p.width - bordes * 2 - cx * tam) / (cx - 1) : 0
		const sh = cy > 1 ? (p.height - bordes * 2 - cy * tam) / (cy - 1) : 0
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

	// Set up keyboard controls
	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "circulos/circulosdete",
	})
}

new p5(sketch)
