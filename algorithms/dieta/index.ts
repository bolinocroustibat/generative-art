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

// Non-overlapping stacks of teeth, drawn in a 960 x 960 space scaled to cover the canvas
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
		p.background(0)

		p.push()
		p.translate(p.width / 2, p.height / 2)
		p.scale(p.max(p.width, p.height) / 960)
		p.translate(-480, -480)
		const detSca = p.random(0.001)
		p.random(0.001) // color detail, kept for the random sequence
		const points: { x: number; y: number; z: number }[] = []
		const black = p.color(0)

		for (let i = 0; i < 9000; i++) {
			let mult = 1
			let add = false
			if (p.random(1) < 0.1) {
				add = true
				mult = 0.5
			}
			const x = p.random(960)
			const y = p.random(960)
			const ns = p.noise(x * detSca, y * detSca) ** 1.4
			const sca =
				0.05 + p.random(0.5, 1.2) * p.random(1.4) * p.random(1) * ns * 4

			let free = true
			for (const other of points) {
				if (
					p.dist(x, y, other.x, other.y) <
					740 * ((sca + other.z) * 0.3) ** 0.9
				) {
					free = false
					break
				}
			}
			if (!free) continue

			for (let k = 0; k < 8; k++) {
				p.push()
				p.translate(x, y)
				p.rotate(p.random(p.TAU))
				const ns2 = p.noise(x * detSca * 2, y * detSca * 2) ** 2
				let col = getDienteColor(p, colors, sca * 3 + k * 0.5, 1.2)
				col = p.lerpColor(col, black, ns2 * 0.1)
				const alpha = p.random(250) * mult * p.random(0.8, 1)
				const s = DIENTE_SIZE * sca * 0.6 * (1 + k * 0.05)
				drawDiente(p, s, s, col, alpha, add)
				p.pop()
			}
			points.push({ x, y, z: sca })
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "dieta",
	})
}

new p5(sketch)
