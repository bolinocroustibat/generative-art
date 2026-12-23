import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 920 x 920
const DESIGN_SIZE = 920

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

	const rcol = (): p5.Color => getRandomColor(p, colors)
	const getColor = (v: number): p5.Color => getInterpolatedColor(p, colors, v)

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.resetMatrix()
		const unit = p.min(p.width, p.height) / DESIGN_SIZE
		p.scale(unit)
		const width = p.width / unit
		const height = p.height / unit
		p.background(0)

		// Gradient discs scattered over the background
		p.noStroke()
		for (let i = 0; i < 100; i++) {
			const x = p.random(width)
			const y = p.random(height)
			const s = p.random(DESIGN_SIZE) * p.random(1)

			const cc = p.floor(p.random(s * 0.3, s * 0.5) * p.random(0.1, 1))
			const ic = p.random(colors.length)
			const dc = p.random(10) * p.random(1) * p.random(1)
			for (let j = 0; j < cc; j++) {
				const ss = p.map(j, 0, cc, s, 0)
				p.fill(getColor(ic + dc * j))
				p.ellipse(x, y, ss, ss)
			}
		}

		// An 8 x 8 grid of tiles: empty, nested squares, or a square with corner tips
		const size = p.min(width, height) * 0.9
		const dx = (width - size) * 0.5
		const dy = (height - size) * 0.5
		const cc = 8
		const ss = size / cc

		for (let j = 0; j < cc; j++) {
			for (let i = 0; i < cc; i++) {
				p.fill(rcol())
				const rnd = p.floor(p.random(3))
				const xx = dx + i * ss
				const yy = dy + j * ss

				if (rnd === 1) {
					const ccc = p.floor(p.random(ss * 0.3, ss * 0.5) * p.random(0.1, 1))
					const ic = p.random(colors.length)
					const dc = p.random(100) * p.random(1) * p.random(1)
					for (let k = 0; k < ccc; k++) {
						const sss = p.map(k, 0, ccc, ss, 0)
						p.fill(getColor(ic + dc * k))
						p.rect(
							xx + ss * 0.5 - sss * 0.5,
							yy + ss * 0.5 - sss * 0.5,
							sss,
							sss,
						)
					}
				} else if (rnd === 2) {
					const s2 = ss * p.random(0.5)
					p.rect(xx, yy, ss, ss)
					p.fill(rcol())
					if (p.random(1) < 0.5) {
						p.triangle(xx + s2, yy, xx, yy + s2, xx, yy)
						p.triangle(xx + ss - s2, yy, xx + ss, yy + s2, xx + ss, yy)
						p.triangle(
							xx + ss - s2,
							yy + ss,
							xx + ss,
							yy + ss - s2,
							xx + ss,
							yy + ss,
						)
						p.triangle(xx + s2, yy + ss, xx, yy + ss - s2, xx, yy + ss)
					} else {
						p.arc(xx, yy, s2, s2, 0, p.HALF_PI)
						p.arc(xx + ss, yy, s2, s2, p.HALF_PI, p.PI)
						p.arc(xx + ss, yy + ss, s2, s2, p.PI, p.PI * 1.5)
						p.arc(xx, yy + ss, s2, s2, p.PI * 1.5, p.TWO_PI)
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
		algorithmName: "puntas",
	})
}

new p5(sketch)
