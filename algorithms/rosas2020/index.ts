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

// Faint scattered teeth, then roses of stacked teeth packed inside a central disc,
// drawn in a 960 x 960 space scaled to the canvas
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
		p.background(10)
		p.push()
		p.translate(p.width / 2, p.height / 2)
		p.scale(p.max(p.width, p.height) / 960)
		p.translate(-480, -480)

		let detCol = p.random(0.0005)
		for (let i = 0; i < 1200; i++) {
			const x = p.random(960)
			const y = p.random(960)
			let sca = p.random(1.4) * p.random(1) * p.random(1) * 0.8
			if (p.dist(x, y, 480, 480) > 960 * 0.38) sca *= 0.8
			p.push()
			p.translate(x, y)
			p.rotate(p.random(p.TAU))
			const col = getDienteColor(
				p,
				colors,
				p.noise(x * detCol, y * detCol) * 10 + p.random(1),
				0.6,
			)
			const alpha = p.random(10)
			drawDiente(p, DIENTE_SIZE * sca, DIENTE_SIZE * sca, col, alpha, false)
			p.pop()
		}

		detCol = p.random(0.005)
		const detSca = p.random(0.01)
		const detAmp = p.random(0.01)
		const points: number[][] = []
		for (let i = 0; i < 3400; i++) {
			let mult = 1.0
			let add = false
			if (p.random(1) < 0.3) {
				add = true
				mult = 0.1
			}
			const x = p.random(960)
			const y = p.random(960)
			if (p.dist(x, y, 480, 480) > 960 * 0.38) continue

			const amp =
				p.constrain(p.noise(x * detAmp, y * detAmp) * 20 - 12, 0, 1) * 0.1 + 0.9
			let sca = p.noise(x * detSca, y * detSca) ** 2 * p.random(0.5, 1)
			sca = sca ** 0.9 * amp
			sca *= 1.2
			if (sca < 0.1) continue

			let free = true
			for (const o of points) {
				if (p.dist(x, y, o[0], o[1]) < (sca + o[2]) * 0.28) {
					free = false
					break
				}
			}
			if (free) {
				const nc = p.noise(x * detCol, y * detCol) * colors.length * 2
				const cc = p.floor(p.random(4, 7))
				for (let k = 0; k < cc; k++) {
					p.push()
					p.translate(x, y)
					p.scale(1 - k * 0.02)
					p.rotate(p.random(p.TAU))
					const col = getDienteColor(p, colors, sca * 0.6 + nc + k * 0.5, 0.6)
					const alpha = p.random(255) * p.random(0.9, 1) * mult
					drawDiente(p, DIENTE_SIZE * sca, DIENTE_SIZE * sca, col, alpha, add)
					p.pop()
				}
				points.push([x, y, sca * DIENTE_SIZE])
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "rosas2020",
	})
}

new p5(sketch)
