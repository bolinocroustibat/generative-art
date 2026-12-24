import p5 from "p5"
import {
	DIENTE_SIZE,
	drawDiente,
	getDienteColor,
} from "../../helpers/dientes.ts"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SIZE = 960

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
		p.noiseSeed(seed)
		p.resetMatrix()
		p.background(getDienteColor(p, colors, p.random(2), 0.6))
		const unit = Math.max(p.width, p.height) / SIZE
		p.translate((p.width - SIZE * unit) / 2, (p.height - SIZE * unit) / 2)
		p.scale(unit)

		const detSca = p.random(0.001)
		for (let i = 0; i < 2000; i++) {
			let mult = 1
			const add = p.random(1) < 0.4
			if (add) mult = 0.4
			const x = p.random(SIZE)
			const y = p.random(SIZE)
			const ns = p.noise(x * detSca, y * detSca)
			const sca =
				p.random(0.5, 1.2) * p.random(1) * p.random(1) * p.random(1) * ns * 3
			if (sca < 0.1) continue
			p.push()
			p.translate(x, y)
			p.rotate(p.random(p.TWO_PI))
			const col = getDienteColor(p, colors, sca, 0.6)
			const alpha = p.random(90) * p.random(1) * mult
			drawDiente(p, DIENTE_SIZE * sca, DIENTE_SIZE * sca, col, alpha, add)
			p.pop()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "mientes",
	})
}

new p5(sketch)
