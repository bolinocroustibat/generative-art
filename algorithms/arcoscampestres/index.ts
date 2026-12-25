import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// arcosCampestres (2015): a centered grid of discs, each cut into pie slices of
// one to eight eighths, each slice a random palette color
// Drawn in an 800 x 400 space; the own palette holds earthy greens, yellows and ochres
const BASE_W = 800
const BASE_H = 400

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
		const unit = p.min(p.width / BASE_W, p.height / BASE_H)
		const w = p.width / unit
		const h = p.height / unit

		p.push()
		p.scale(unit)
		p.background(240)

		const tt = BASE_H * p.random(0.8) * p.random(0.1, 1)
		const ss = BASE_H * p.random(0.1, 0.2)
		const cw = p.floor(w / (tt + ss))
		const ch = p.floor(h / (tt + ss))
		const sw = (w - (tt * cw + ss * (cw - 1))) / 2 + tt / 2
		const sh = (h - (tt * ch + ss * (ch - 1))) / 2 + tt / 2

		p.noStroke()
		for (let j = 0; j < ch; j++) {
			for (let i = 0; i < cw; i++) {
				const x = sw + i * (tt + ss)
				const y = sh + j * (tt + ss)
				const mc = 8
				const a = p.floor(p.random(mc))
				let c = 0
				while (c < mc) {
					const nc = p.floor(p.random(mc - c) + 1)
					p.fill(getRandomColor(p, colors))
					p.arc(
						x,
						y,
						tt,
						tt,
						((a + c) * p.PI) / 4,
						((a + c + nc) * p.PI) / 4,
						p.PIE,
					)
					c += nc
				}
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "arcoscampestres",
	})
}

new p5(sketch)
