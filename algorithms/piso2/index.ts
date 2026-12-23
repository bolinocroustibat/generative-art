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

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const withAlpha = (c: p5.Color, alpha: number): p5.Color =>
		p.color(p.red(c), p.green(c), p.blue(c), alpha)

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(rcol())
		p.rectMode(p.CORNER)

		// The original was 960 x 960 with square cells: rows fill the height
		const unit = p.min(p.width, p.height) / 960
		const cc = p.floor(p.random(6, 20))
		const ss = p.width / cc
		const rows = p.max(1, p.ceil(p.height / ss))
		const wrapY = rows * ss

		p.strokeWeight(2 * unit)

		for (let i = 0; i < 10; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.width * p.random(0.02, 0.12)
			const amp = p.random(0.3, 0.8)
			const col = rcol()
			for (let dy = -1; dy < 2; dy++) {
				for (let dx = -1; dx < 2; dx++) {
					p.noFill()
					p.stroke(col)
					p.ellipse(x + dx * p.width, y + dy * p.height, s, s)
					p.noStroke()
					p.fill(col)
					p.ellipse(x + dx * p.width, y + dy * p.height, s * amp, s * amp)
				}
			}
		}

		p.rectMode(p.CENTER)
		p.noFill()
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cc; i++) {
				p.stroke(rcol())
				p.rect((i + 0.5) * ss, (j + 0.5) * ss, ss, ss)
				p.stroke(rcol())
				p.rect((i + 0.5) * ss, (j + 0.5) * ss, ss * 0.5, ss * 0.5)
				p.stroke(rcol())
				p.rect((i + 0.5) * ss, (j + 0.5) * ss, ss * 0.25, ss * 0.25)
			}
		}

		for (let i = 0; i < 10; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.width * p.random(0.1, 0.5)
			p.fill(withAlpha(rcol(), 200))

			p.noStroke()
			for (let dy = -1; dy < 2; dy++) {
				for (let dx = -1; dx < 2; dx++) {
					p.ellipse(x + dx * p.width, y + dy * p.height, s, s)
				}
			}
		}

		p.noStroke()
		const rr = p.random(p.HALF_PI) * p.random(1)
		const ms = p.random(p.random(0.1, 0.5), 0.9)
		const amp1 = p.random(0.1, 0.3)
		for (let j = -1; j < rows - 1; j++) {
			for (let i = -1; i < cc - 1; i++) {
				const sss = ss * p.random(0.1, 1)
				const xx = (i + 0.5) * ss
				const yy = (j + 0.5) * ss
				const aa = p.floor(p.random(4))
				let a1 = aa * p.HALF_PI
				let a2 = a1 + p.PI * 1.5
				a1 += rr
				a2 -= rr
				const c1 = rcol()
				const c2 = rcol()
				const c3 = rcol()
				const c4 = rcol()
				const c5 = rcol()

				// Cells of the first row and column also wrap to the opposite side
				const cx = i === -1 ? 2 : 1
				const cy = j === -1 ? 2 : 1
				for (let dy = 0; dy < cy; dy++) {
					for (let dx = 0; dx < cx; dx++) {
						const xxx = xx + p.width * dx
						const yyy = yy + wrapY * dy
						p.fill(c1)
						p.ellipse(xxx + ss * 0.5, yyy + ss * 0.5, sss, sss)
						p.fill(c2)
						p.ellipse(xxx + ss * 0.5, yyy + ss * 0.5, sss * 0.41, sss * 0.41)
						p.fill(c3)
						p.arc(xxx, yyy, sss, sss, a1, a2, p.CHORD)
						p.fill(c4)
						p.arc(xxx, yyy, sss * ms, sss * ms, a1, a2, p.CHORD)
						p.fill(c5)
						p.arc(xxx, yyy, sss * ms * amp1, sss * ms * amp1, a1, a2, p.CHORD)
					}
				}
			}
		}

		p.strokeWeight(unit)

		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cc; i++) {
				const xx = (i + 0.5) * ss
				const yy = (j + 0.5) * ss
				const s = ss * 0.5
				p.noFill()
				p.stroke(rcol())
				p.beginShape()
				p.vertex(xx - s, yy)
				p.vertex(xx, yy - s)
				p.vertex(xx + s, yy)
				p.vertex(xx, yy + s)
				p.endShape()
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "piso2",
	})
}

new p5(sketch)
