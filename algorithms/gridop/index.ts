import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, stretched to the canvas
const SIZE = 960

const sketch = (p: p5) => {
	let seed: number
	// Palette: background, row bands, column bands
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		colors = await getColorPalette()
		generate()
	}

	// Band from y1 to y2(i) along i, drawn as one polygon; swap exchanges the axes
	const band = (y1: number, heights: number[], swap: boolean): void => {
		p.beginShape()
		for (let i = 0; i <= SIZE; i++) {
			if (swap) p.vertex(y1, i)
			else p.vertex(i, y1)
		}
		for (let i = SIZE; i >= 0; i--) {
			if (swap) p.vertex(heights[i], i)
			else p.vertex(i, heights[i])
		}
		p.endShape(p.CLOSE)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.resetMatrix()
		p.background(colors[0])
		p.scale(p.width / SIZE, p.height / SIZE)

		const cc = 64
		const ss = SIZE / cc

		const det1 = p.random(1)
		const det2 = p.random(0.01)
		const amp1 = p.random(2)
		const amp2 = p.random(2)
		const amp3 = p.random(2)

		p.noStroke()
		for (let j = 0; j < cc; j++) {
			const v1 = p.noise(j * det1) * amp1
			const y1 = ss * j

			const rows: number[] = []
			const cols: number[] = []
			for (let i = 0; i <= SIZE; i++) {
				const n = p.noise(i * det2)
				rows.push(ss * (j + v1 * n * amp2))
				cols.push(ss * (j + v1 * n * amp3))
			}
			p.fill(colors[1 % colors.length])
			band(y1, rows, false)
			p.fill(colors[2 % colors.length])
			band(y1, cols, true)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "gridop",
	})
}

new p5(sketch)
