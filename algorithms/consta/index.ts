import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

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

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const generate = (): void => {
		p.background(0)
		p.noiseSeed(seed)
		p.randomSeed(seed)
		p.lights()

		// Drawn in a 960 x 960 space centered on the canvas, scaled to it
		const unit = p.min(p.width, p.height) / 960
		p.push()
		p.scale(unit)

		// Unused grid count, kept so the random sequence stays the same
		p.random(120, 160)

		for (let i = 0; i < 30; i++) {
			p.push()
			p.rotateX(p.random(p.TAU))
			p.rotateY(p.random(p.TAU))
			p.rotateZ(p.random(p.TAU))
			const s = 960 * p.random(0.3, 0.5)
			p.stroke(rcol())
			p.line(0, 0, 0, s, 0, 0)

			p.noStroke()
			p.fill(rcol())
			const sss = p.random(10, 20)
			const ccc = p.floor(p.random(s / sss))
			for (let k = 0; k < 2; k++) {
				for (let j = 0; j < ccc; j++) {
					p.push()
					p.translate(
						p.map(j, 0, ccc, s - sss * 0.5, sss * 0.5),
						(k - 0.5) * sss * 1.2,
						0,
					)
					p.box(sss * 0.2, sss * 0.5, sss * 0.2)
					p.pop()
				}
			}
			p.pop()
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "consta",
	})
}

new p5(sketch)
