import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const SIZES = [1 / 3, 1 / 2, 1, 2]

// Circles, quarter arcs and rectangles snapped to a grid, multiplied together
// with a darken blend; a new composition every 40 frames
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

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.blendMode(p.BLEND)
		p.background("#FFFDF5")
		p.blendMode(p.DARKEST)

		const sub = p.floor(p.random(4, p.random(20, 80)))
		const des = p.width / sub
		p.strokeWeight(1)
		const lineColor = rcol()
		lineColor.setAlpha(100)
		p.stroke(lineColor)
		for (let j = 0; j < p.height; j += des) p.line(0, j, p.width, j)
		for (let i = 0; i < p.width; i += des) p.line(i, 0, i, p.height)

		p.noStroke()
		const cc = p.floor(sub * sub * (p.height / p.width) * p.random(0.2, 2))
		for (let i = 0; i < cc; i++) {
			let x = p.random(p.width)
			let y = p.random(p.height)
			x -= x % des
			y -= y % des
			let s = des * SIZES[p.floor(p.random(SIZES.length))]
			const rnd = p.floor(p.random(3))
			if (rnd === 0) {
				p.noStroke()
				p.fill(rcol())
				p.ellipse(x, y, s, s)
			} else if (rnd === 1) {
				if (p.random(1) < 0.5) s -= des / 3
				p.strokeWeight(des / 3)
				p.strokeCap(p.SQUARE)
				p.stroke(rcol())
				p.noFill()
				const a1 = p.HALF_PI * p.floor(p.random(4))
				const a2 = a1 + p.HALF_PI * p.floor(p.random(4))
				if (a2 > a1) p.arc(x, y, s, s, a1, a2)
			} else {
				const w = des * SIZES[p.floor(p.random(SIZES.length))]
				const h = des * SIZES[p.floor(p.random(SIZES.length))]
				if (p.random(1) < 0.5) {
					x -= w * 0.5
					y -= h * 0.5
				}
				p.noStroke()
				p.fill(rcol())
				p.rect(x, y, w, h)
			}
		}
	}

	p.draw = (): void => {
		if (p.frameCount % 40 === 0) {
			seed = p.floor(p.random(999999))
			generate()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "circlesdarknes",
	})
}

new p5(sketch)
