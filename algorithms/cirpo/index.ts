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
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	// Four nested quarter discs centered on (cx, cy)
	const quarters = (cx: number, cy: number, ss: number, a: number): void => {
		for (const k of [2, 1, 0.5, 0.25]) {
			p.fill(rcol())
			p.arc(cx, cy, ss * k, ss * k, a, a + p.HALF_PI, p.PIE, 24)
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(rcol())
		p.push()
		// Top-left origin, y down
		p.translate(-p.width / 2, -p.height / 2)

		const cc = p.floor(p.random(12, 18) * 0.3) * 2
		const ss = p.width / cc
		const rows = p.ceil(p.height / ss)
		const det = p.random(0.008) * (960 / p.width)

		p.noStroke()
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cc; i++) {
				const xx = i * ss
				const yy = j * ss
				p.fill(rcol())
				p.rect(xx, yy, ss, ss)
				if (p.random(1) < 0.5) {
					p.fill(rcol())
					p.ellipse(xx + ss * 0.5, yy + ss * 0.5, ss, ss, 48)
				}
				if (p.random(1) < 0.5) {
					p.fill(rcol())
					p.ellipse(xx + ss * 0.5, yy + ss * 0.5, ss * 0.5, ss * 0.5, 32)
				}
				const noi = p.noise(xx * det, yy * det) * 8
				let rnd = p.floor(noi + (i % 2) + j * 2) % 4
				if (p.random(1) < 0.25) rnd = -1
				if (rnd === 3) quarters(xx, yy, ss, 0)
				if (rnd === 2) quarters(xx + ss, yy, ss, p.HALF_PI)
				if (rnd === 1) quarters(xx, yy + ss, ss, p.PI * 1.5)
				if (rnd === 0) quarters(xx + ss, yy + ss, ss, p.PI)
			}
		}

		for (let j = 0; j <= rows * 2; j++) {
			for (let i = 0; i <= cc * 2; i++) {
				if (p.random(1) < 0.4) continue
				const xx = i * ss * 0.5
				const yy = j * ss * 0.5
				const sca = 1 + ((i + j + 1) % 2)
				let s = ss * 0.125 * sca
				p.fill(rcol())
				p.ellipse(xx, yy, s, s, 24)
				s *= 0.5
				p.fill(rcol())
				p.ellipse(xx, yy, s, s, 24)
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "cirpo",
	})
}

new p5(sketch)
