import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 x 960
const DESIGN_SIZE = 960

type Point = { x: number; y: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		// Processing's default gray: the sketch never clears, each run paints over the last
		p.background(204)
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	// The curve pow(t, 0.01) jumps almost at once to the next color
	const getColor = (v: number): p5.Color => {
		const value = v % colors.length
		const c1 = p.color(colors[p.floor(value % colors.length)])
		const c2 = p.color(colors[p.floor((value + 1) % colors.length)])
		return p.lerpColor(c1, c2, p.pow(value % 1, 0.01))
	}

	// Pushes a point down and right by noise; y reads the already displaced x
	const displace = (pos: Point, d: number, s: number): Point => {
		pos.x += p.noise(pos.x * d, pos.y * d) * s
		pos.y += p.noise(pos.x * d, pos.y * d) * s
		return pos
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.resetMatrix()
		const unit = p.min(p.width, p.height) / DESIGN_SIZE
		p.scale(unit)
		const width = p.width / unit
		const height = p.height / unit
		const span = p.max(width, height)

		p.noStroke()
		const veil = getColor(p.random(colors.length))
		veil.setAlpha(4)
		p.fill(veil)
		p.rectMode(p.CORNER)
		p.rect(0, 0, width, height)
		p.push()
		p.translate(width / 2, height / 2)
		p.rotate(p.random(p.TWO_PI))

		for (let i = 0; i < 100; i++) {
			p.fill(getColor(p.random(colors.length)))
			const xx = p.random(width)
			const yy = p.random(height)
			const ss = DESIGN_SIZE * p.random(0.1)
			p.ellipse(xx, yy, ss, ss)
		}

		// One big rotated field of displaced cells
		const size = span * 2
		const det = p.random(0.01) * p.random(1)
		const cc = p.floor(p.random(6, 200))
		const des = size * p.random(0.2)
		rects(0, 0, size, size, cc, det, des)
		p.pop()
	}

	const rects = (
		x: number,
		y: number,
		w: number,
		h: number,
		c: number,
		det: number,
		des: number,
	): void => {
		const sx = w / c
		const sy = h / c
		p.push()
		p.translate(-w * 0.5 + x, -h * 0.5 + y)
		for (let j = 0; j < c; j++) {
			for (let i = 0; i < c; i++) {
				const p1 = displace({ x: i * sx, y: j * sy }, det, des)
				const p2 = displace({ x: i * sx + sx, y: j * sy }, det, des)
				const p3 = displace({ x: i * sx + sx, y: j * sy + sy }, det, des)
				const p4 = displace({ x: i * sx, y: j * sy + sy }, det, des)
				const ce = {
					x: (p1.x + p2.x + p3.x + p4.x) / 4,
					y: (p1.y + p2.y + p3.y + p4.y) / 4,
				}

				// The original shades two corners 3% lighter and darker; a 2D canvas fills flat
				p.fill(getColor(p.random(colors.length)))
				p.quad(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y, p4.x, p4.y)

				const lineColor = rcol()
				lineColor.setAlpha(p.random(256) * p.random(1))
				p.stroke(lineColor)
				p.line(p1.x, p1.y, ce.x, ce.y)
				p.line(p2.x, p2.y, ce.x, ce.y)
				p.line(p3.x, p3.y, ce.x, ce.y)
				p.line(p4.x, p4.y, ce.x, ce.y)
				p.noStroke()

				p.fill(rcol())
				if (p.random(1) < 0.5) {
					p.ellipse(ce.x, ce.y, sx * 0.08, sy * 0.08)
				} else {
					p.push()
					p.rectMode(p.CENTER)
					p.translate(ce.x, ce.y)
					p.rotate(p.PI * 0.5)
					p.rect(0, 0, sx * 0.1, sx * 0.08)
					p.pop()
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
		algorithmName: "fields2017",
	})
}

new p5(sketch)
