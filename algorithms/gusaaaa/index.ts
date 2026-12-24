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

	const getColor = (v: number): p5.Color => getDienteColor(p, colors, v, 1.2)

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.resetMatrix()
		p.background(getColor(p.random(colors.length)))
		const unit = Math.max(p.width, p.height) / SIZE
		p.translate((p.width - SIZE * unit) / 2, (p.height - SIZE * unit) / 2)
		p.scale(unit)

		const detCol = p.random(0.01)
		const detSca = p.random(0.1)
		const points: p5.Vector[] = []

		for (let i = 0; i < 1800; i++) {
			const x = p.random(SIZE)
			const y = p.random(SIZE)
			const ns = p.noise(x * detSca, y * detSca) ** 2
			const sca = 0.05 + p.random(0.5, 1.2) * p.random(1.4) * ns * 5

			let add = true
			for (const other of points) {
				if (
					p.dist(x, y, other.x, other.y) <
					450 * ((sca + other.z) * 0.2) ** 0.8
				) {
					add = false
					break
				}
			}
			if (!add) continue

			let mult = 1
			const additive = p.random(1) < 0.1
			if (additive) mult = 0.1

			// A worm of shrinking teeth spiraling away from the point
			const da = p.random(p.PI * 0.1) * p.random(1) * 0.25
			const nc = p.noise(x * detCol, y * detCol)
			const ang = p.random(p.TWO_PI)
			const alp = p.random(0.9, 1)
			const ampDa = p.random(0.6, 1.2) * 0.5
			const ampDes = p.random(1, 5)
			const ns2 = p.noise(x * detSca * 50, y * detSca * 50) ** 2
			for (let k = 0; k < 12000; k++) {
				p.push()
				p.translate(x, y)
				p.rotate(ang + da * ampDa * k + p.random(0.1) * p.random(0.1))
				const col = getColor(
					sca * 3 + nc * 7 + ns2 * 2 + k * 0.02 + p.random(0.1),
				)
				const ma = Math.min(1, k * 0.01)
				const alpha = 240 * mult * alp * ma
				const des = 3.6 * k * sca * ampDes
				const ms = Math.cos(k * 0.01) * 0.8
				p.scale((1 - k * 0.001) * ms * p.random(1, 1.01))
				const bx = Math.cos(da * 0.01 * k) * des
				const by = Math.sin(da * 0.01 * k) * des * 0.3
				const bs = DIENTE_SIZE * sca
				p.translate(bx, by)
				drawDiente(p, bs, bs, col, alpha, additive)
				if (p.random(1) < 0.02) {
					drawDiente(p, bs * 10, bs * 10, col, alpha * 0.12, true)
				}
				p.pop()
				if (ms < 0) break
			}
			points.push(p.createVector(x, y, sca))
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "gusaaaa",
	})
}

new p5(sketch)
