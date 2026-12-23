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

		// The Processing sketch was a square of cc x cc cells: keep square cells and fill the canvas
		const span = p.min(p.width, p.height)
		const u = span / 960
		const cc = p.floor(p.random(4, 50))
		const ss = span / cc
		const sss = ss * 0.2
		const cols = p.ceil(p.width / ss)
		const rows = p.ceil(p.height / ss)

		p.strokeWeight(u)
		p.noFill()
		p.stroke(0, 8)
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				p.noFill()
				p.rect(i * ss, j * ss, ss, ss)
				if (p.random(1) < 0.5) {
					p.random(2)
					if (p.random(1) < 0.5) p.fill(0)
					else p.fill(255)
					p.push()
					p.translate((i + 0.5) * ss, (j + 0.5) * ss)
					p.rotate(p.floor(p.random(8)) * p.HALF_PI * 0.5)
					p.ellipse(0, 0, sss, sss)
					p.pop()
				}
			}
		}

		const c2 = p.floor(p.random(2, p.pow(cc, 1.2) * p.random(1)))
		const off = 2 * u
		p.noStroke()
		for (let i = 0; i < c2; i++) {
			const rnd = p.floor(p.random(4))
			if (rnd === 0) {
				let w = p.floor(p.random(2, cc * 0.5))
				let h = p.floor(p.random(2, cc * 0.5))
				if (p.random(1) < 0.5) w = 1
				else h = 1
				const x = p.floor(p.random(1, cols - w - 3))
				const y = p.floor(p.random(1, rows - h - 3))
				p.noStroke()
				p.fill(0, 40)
				p.rect(x * ss + off, y * ss + off, w * ss, h * ss)
				p.fill(getRandomColor(p, colors))
				p.rect(x * ss, y * ss, w * ss, h * ss)
			}
			if (rnd === 1) {
				const s = p.floor(p.random(2, cc * 0.5))
				const x = p.floor(p.random(1, cols - s - 1))
				const y = p.floor(p.random(1, rows - s - 1))
				p.noFill()
				p.strokeWeight(ss)
				p.ellipseMode(p.CORNERS)
				p.stroke(0, 40)
				p.ellipse(
					(x + 0.5) * ss + off,
					(y + 0.5) * ss + off,
					(x + s - 0.5) * ss,
					(y + s - 0.5) * ss,
				)
				p.ellipse(
					(x + 0.5) * ss + off,
					(y + 0.5) * ss + off,
					(x + s - 0.5) * ss + off,
					(y + s - 0.5) * ss + off,
				)
				p.stroke(getRandomColor(p, colors))
				p.ellipse(
					(x + 0.5) * ss,
					(y + 0.5) * ss,
					(x + s - 0.5) * ss,
					(y + s - 0.5) * ss,
				)
				p.strokeWeight(u)
				p.ellipseMode(p.CENTER)
			}
			if (rnd === 2) {
				const x = p.floor(p.random(1, cols - 1))
				const y = p.floor(p.random(1, rows - 1))
				const col = getRandomColor(p, colors)
				p.stroke(0, 40)
				for (let l = 0; l < 8; l++) {
					const dd = p.map(l, 0, 7, 0, ss)
					p.line(
						x * ss + dd + off,
						y * ss - ss * 0.1 + off,
						x * ss + dd + off,
						y * ss + ss * 1.1 + off,
					)
					p.line(
						x * ss - ss * 0.1 + off,
						y * ss + dd + off,
						x * ss + ss * 1.1 + off,
						y * ss + dd + off,
					)
				}
				p.stroke(col)
				for (let l = 0; l < 8; l++) {
					const dd = p.map(l, 0, 7, 0, ss)
					p.line(x * ss + dd, y * ss - ss * 0.1, x * ss + dd, y * ss + ss * 1.1)
					p.line(x * ss - ss * 0.1, y * ss + dd, x * ss + ss * 1.1, y * ss + dd)
				}
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "carnaza",
	})
}

new p5(sketch)
