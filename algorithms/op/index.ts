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
		p.smooth()
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(getRandomColor(p, colors))

		p.random(12, 30) // the original draws a cell count, then forces it to 30
		const cc = 30
		const ss = p.width / cc
		const rows = p.ceil(p.height / ss)

		p.noStroke()
		p.rectMode(p.CENTER)
		const fields: [number, number][] = []
		for (let k = 0; k < 4; k++) {
			fields.push([p.random(10000), p.random(0.05)])
		}
		const corners: [number, number][] = [
			[-0.3, -0.3],
			[0.3, -0.3],
			[0.3, 0.3],
			[-0.3, 0.3],
		]
		for (let j = -1; j <= rows; j++) {
			for (let i = -1; i <= cc; i++) {
				const xx = ss * (i + 0.5)
				const yy = ss * (j + 0.5)

				p.fill((i + j) % 2 === 0 ? 0 : 255)
				p.rect(xx, yy, ss, ss)

				p.fill((i + j) % 2 === 1 ? 0 : 255)
				for (let k = 0; k < 4; k++) {
					const [des, det] = fields[k]
					if (p.noise(des + i * det, des + j * det) < 0.5) {
						p.rect(
							xx + ss * corners[k][0],
							yy + ss * corners[k][1],
							ss * 0.2,
							ss * 0.2,
						)
					}
				}
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "op",
	})
}

new p5(sketch)
