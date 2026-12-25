import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 x 960
const DESIGN_SIZE = 960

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

	const getColor = (value: number): p5.Color => {
		const n = colors.length
		const v = p.abs(value) % n
		const c1 = p.color(colors[p.floor(v) % n])
		const c2 = p.color(colors[p.floor(v + 1) % n])
		return p.lerpColor(c1, c2, v % 1)
	}

	// p5 2.x takes a cubic bezier as three bezierVertex calls
	const cubic = (
		x2: number,
		y2: number,
		x3: number,
		y3: number,
		x4: number,
		y4: number,
	): void => {
		p.bezierVertex(x2, y2)
		p.bezierVertex(x3, y3)
		p.bezierVertex(x4, y4)
	}

	// Almond outline of an eye, s wide on each side, with control offsets mx and my
	const almond = (
		x: number,
		y: number,
		s: number,
		mx: number,
		my: number,
	): void => {
		p.beginShape()
		p.vertex(x - s * 1.1, y)
		cubic(x - s * 1.1, y - my, x - mx, y - s * 0.6, x, y - s * 0.6)
		cubic(x + mx, y - s * 0.6, x + s * 1.1, y - my, x + s * 1.1, y)
		p.vertex(x + s * 1.1, y)
		cubic(x + s * 1.1, y + my, x + mx, y + s * 0.6, x, y + s * 0.6)
		cubic(x - mx, y + s * 0.6, x - s * 1.1, y + my, x - s * 1.1, y)
		p.endShape(p.CLOSE)
	}

	// Nested almonds twisting down to a single eye at the center
	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.min(p.width, p.height) / DESIGN_SIZE
		p.background(rcol())
		p.noStroke()

		const cc = p.floor(p.random(10, 200))
		const mdx = p.random(0.55, 0.64)
		const mdy = p.random(0.08, 0.13)
		const ic = p.random(colors.length)
		const dc = p.random(10) * p.random(1)
		const ss = p.random(50, 260) * unit
		const rot = p.random(-p.PI, p.PI)

		for (let i = 0; i < cc; i++) {
			const s = p.map(i, 0, cc, DESIGN_SIZE * unit * 1.5, ss)
			p.push()
			p.translate(p.width / 2, p.height / 2)
			p.rotate(p.map(i, 0, cc, rot, 0))
			p.fill(getColor(ic + dc * i))
			almond(0, 0, s, s * mdx, s * mdy)
			p.pop()
		}

		eye(p.width / 2, p.height / 2, ss)
	}

	const eye = (x: number, y: number, s: number): void => {
		const amp = p.random(0.5, p.random(0.5, 0.9))
		p.fill("#EADBC6")
		almond(x, y, s, s * p.random(0.55, 0.64), s * p.random(0.08, 0.13))
		p.fill(rcol())
		p.ellipse(x, y, s, s)
		p.fill(10)
		p.ellipse(x, y, s * amp, s * amp)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "eyes2017/eyes001",
	})
}

new p5(sketch)
