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

// Scattered translucent teeth, drawn in a 960 x 960 space scaled to cover the canvas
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
		p.background(colors[p.floor(p.random(colors.length))])

		p.push()
		p.translate(p.width / 2, p.height / 2)
		p.scale(p.max(p.width, p.height) / 960)
		p.translate(-480, -480)
		const detSca = p.random(0.001)

		for (let i = 0; i < 2000; i++) {
			const add = p.random(1) < 0.4
			const x = p.random(960)
			const y = p.random(960)
			p.push()
			p.translate(x, y)
			p.rotate(p.random(p.TAU))
			const ns = p.noise(x * detSca, y * detSca)
			const sca =
				p.random(0.5, 1.2) * p.random(1) * p.random(1) * p.random(1) * ns * 3
			const col = getDienteColor(p, colors, sca, 0.6)
			const alpha = p.random(90) * p.random(1)
			drawDiente(p, DIENTE_SIZE * sca, DIENTE_SIZE * sca, col, alpha, add)
			p.pop()
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "dientes",
	})
}

new p5(sketch)
