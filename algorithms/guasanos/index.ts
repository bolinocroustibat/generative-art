import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 800 px wide
const DESIGN_SIZE = 800
const CW = 40
const CH = 60

const sketch = (p: p5) => {
	let seed: number

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
	}

	// The original animates the noise field over time
	p.draw = (): void => {
		p.background(255)
		const unit = p.min(p.width, p.height) / DESIGN_SIZE
		p.push()
		p.translate(
			(p.width - DESIGN_SIZE * unit) * 0.5,
			(p.height - DESIGN_SIZE * unit) * 0.5,
		)
		p.scale(unit)
		p.strokeWeight(1)

		const time = p.millis() * 0.0001

		const border = 20
		const w = DESIGN_SIZE - border * 2
		const h = DESIGN_SIZE - border * 2

		const valuesW: number[][] = []
		const valuesH: number[][] = []
		const totalW: number[] = new Array(CH).fill(0)
		// Rows are summed by column index, as in the original
		const totalH: number[] = new Array(CH).fill(0)

		const det = 0.02

		for (let i = 0; i < CW; i++) {
			valuesW.push(new Array(CH).fill(0))
			valuesH.push(new Array(CH).fill(0))
		}

		for (let j = 0; j < CH; j++) {
			for (let i = 0; i < CW; i++) {
				valuesW[i][j] = 0.2 + p.noise(i * det, j * det, time) * 0.8
				totalW[j] += valuesW[i][j]
				valuesH[i][j] = 0.2 + p.noise(j * det, i * det, time) * 0.8
				totalH[i] += valuesH[i][j]
			}
		}

		p.fill(255)
		p.stroke(0)
		p.ellipseMode(p.CORNERS)
		for (let j = 0; j < CH; j++) {
			let x = border
			let y = border
			for (let i = 0; i < CW; i++) {
				const ww = w * (valuesW[i][j] / totalW[j])
				const hh = h * (valuesH[i][j] / totalH[j])
				// Rows past the 40th divide by zero in the original and draw nothing
				if (Number.isFinite(hh)) p.ellipse(x, y, x + ww, y + hh)
				x += ww
				y += hh
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "guasanos",
	})
}

new p5(sketch)
