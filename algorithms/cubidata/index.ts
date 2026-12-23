import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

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
		p.background(getRandomColor(p, colors))

		const cc = p.floor(p.random(4, 120))
		const ss = p.width / cc
		const rows = p.ceil(p.height / ss)

		p.stroke(0, 8)

		if (p.random(1) < 0.5) p.fill(0)
		else p.fill(255)
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cc; i++) {
				p.rect(i * ss, j * ss, ss, ss)

				if (p.random(1) < 0.5) {
					const sss = ss * 0.2
					if (p.random(1) < 0.5) p.fill(0)
					else p.fill(255)
					p.rect(
						(i + 0.5) * ss - sss * 0.5,
						(j + 0.5) * ss - sss * 0.5,
						sss,
						sss,
					)
				}
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "cubidata",
	})
}

new p5(sketch)
