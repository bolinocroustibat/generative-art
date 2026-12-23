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
	}

	// Rows of bars whose brightness ramps black > color > white and scrolls over time
	p.draw = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		p.noStroke()
		// The original was 960 px wide
		const unit = p.width / 960
		const ch = p.floor(p.random(1, 18))
		const h = p.height / ch
		const black = p.color(0)
		const white = p.color(255)
		for (let j = 0; j < ch; j++) {
			const cw = p.floor(p.random(1, 80))
			const w = p.width / cw
			const col = rcol()
			const dd = p.random(50) / (w / unit)
			const dt = p.random(1) + p.frameCount * p.random(-0.1, 0.1)
			const pwr = p.random(0.5, 2)
			for (let i = 0; i < cw; i++) {
				let val = Math.abs((dt + dd * i) % 1)
				val = val ** pwr
				val = Math.abs(val * 2 - 1)
				if (val < 0.5) p.fill(p.lerpColor(black, col, p.map(val, 0, 0.5, 0, 1)))
				else p.fill(p.lerpColor(col, white, p.map(val, 0.5, 1, 0, 1)))
				// Slight overlap hides seams between neighbouring bars
				p.rect(i * w, j * h, w + 0.5, h + 0.5)
			}
		}
		p.pop()
	}

	const rcol = (): p5.Color => {
		return p.color(colors[p.floor(p.random(colors.length))])
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
		},
		algorithmName: "tevebe",
	})
}

new p5(sketch)
