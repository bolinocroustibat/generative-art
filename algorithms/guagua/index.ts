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
		p.background(0)
		// Offsets are in a 960-wide space, scaled to the canvas
		const u = p.width / 960

		p.noStroke()
		const cc = p.floor(p.random(12, 36))
		const ss = p.width / cc
		const rows = p.ceil(p.height / ss)
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cc; i++) {
				p.fill(255)
				p.rect(i * ss + u, j * ss, ss - 2 * u, ss - 2 * u, 4 * u)
			}
		}

		for (let j = 0; j < 60; j++) {
			const lines: [number, number][] = []
			let x = p.floor(p.random(cc))
			let y = p.floor(p.random(rows))
			for (let i = 0; i < 20; i++) {
				lines.push([x, y])
				if (p.random(1) < 0.5) {
					x += p.random(1) < 0.5 ? -1 : 1
				} else {
					y += p.random(1) < 0.5 ? -1 : 1
				}
			}
			p.noFill()
			p.strokeCap(p.SQUARE)
			p.strokeJoin(p.MITER)
			p.strokeWeight(ss * 0.5)
			p.stroke(0, 20)
			p.beginShape()
			for (const [lx, ly] of lines) {
				p.vertex((lx + 0.5) * ss + 4 * u, (ly + 0.5) * ss + 3 * u)
			}
			p.endShape()
			p.stroke(getRandomColor(p, colors))
			p.beginShape()
			for (const [lx, ly] of lines) {
				p.vertex((lx + 0.5) * ss, (ly + 0.5) * ss - u)
			}
			p.endShape()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "guagua",
	})
}

new p5(sketch)
