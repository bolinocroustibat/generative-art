import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Discos (2014): a record cut in two, sixty thick half rings above and sixty below,
// with target dots on the diagonals and specks over a hatched ground.
// The original drew from three palettes at random; the port uses the active one.
// The Processing sketch was 600 x 600
const BASE = 600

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

	const rcol = (alpha = 255): p5.Color => {
		const c = getRandomColor(p, colors)
		return p.color(p.red(c), p.green(c), p.blue(c), alpha)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.min(p.width, p.height) / BASE
		const w = p.width / unit
		const h = p.height / unit
		p.push()
		p.scale(unit)
		p.background(rcol())
		let cant = p.floor(p.dist(0, 0, w, h) / 5)
		p.strokeWeight(0.5)
		for (let i = 0; i < cant; i++) {
			p.stroke(0, 10)
			p.line(i * 10 - 10, -10, -10, i * 10 - 10)
			p.stroke(255, 20)
			p.line(i * 10 - 11, -11, -11, i * 10 - 11)
		}
		const specks = (y0: number, y1: number): void => {
			p.noStroke()
			for (let i = 0; i < 20; i++) {
				const col = rcol(240)
				const tam = p.random(1, 4)
				const xx = p.random(w)
				const yy = p.random(y0, y1)
				p.fill(col)
				p.circle(xx, yy, tam)
			}
		}
		const x = w / 2
		const y = h / 2
		const maxDim = BASE - 40
		p.noFill()
		p.strokeCap(p.SQUARE)
		for (let i = 0; i < 60; i++) {
			const rl = p.random(1, 50)
			p.strokeWeight(rl)
			p.stroke(rcol(p.random(120, 255)))
			const dim = p.random(rl, maxDim)
			p.arc(x, y, dim, dim, p.PI, p.TWO_PI, p.OPEN)
		}
		cant = p.floor(p.random(4))
		p.noStroke()
		for (let i = 0; i < cant; i++) {
			let tam = p.random(100)
			const dis = p.random(tam / 2 + 10, maxDim / 2 - tam / 2)
			const ang = p.TWO_PI - (p.PI / 4) * (p.random(3) + 1)
			const xx = x + p.cos(ang) * dis
			const yy = y + p.sin(ang) * dis
			while (tam > 0) {
				p.fill(rcol())
				p.circle(xx, yy, tam)
				tam -= p.random(4, 20)
			}
		}
		specks(0, h / 2)

		p.noFill()
		p.strokeCap(p.SQUARE)
		for (let i = 0; i < 60; i++) {
			const rl = p.random(1, 50)
			p.strokeWeight(rl)
			p.stroke(rcol(p.random(80, 240)))
			const dim = p.random(rl, maxDim)
			p.arc(x, y, dim, dim, 0, p.PI, p.OPEN)
		}

		cant = p.floor(p.random(4))
		p.strokeWeight(1)
		for (let i = 0; i < cant; i++) {
			let tam = p.random(30, 100)
			const dis = p.random(tam / 2 + 10, maxDim / 2 - tam / 2)
			const ang = (p.PI / 4) * (p.random(3) + 1)
			const xx = x + p.cos(ang) * dis
			const yy = y + p.sin(ang) * dis
			rcol()
			p.noStroke()
			while (tam > 0) {
				p.fill(rcol())
				p.circle(xx, yy, tam)
				tam -= p.random(4, 16)
			}
		}
		specks(h / 2, h)
		p.pop()
		p.strokeCap(p.ROUND)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "discos",
	})
}

new p5(sketch)
