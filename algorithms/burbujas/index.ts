import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Point = { x: number; y: number }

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

	const getColor = (value: number): p5.Color => {
		const v = value % colors.length
		const c1 = p.color(colors[p.floor(v % colors.length)])
		const c2 = p.color(colors[p.floor((v + 1) % colors.length)])
		return p.lerpColor(c1, c2, v % 1)
	}

	// Pushes a point along the noise field (y uses the already displaced x)
	const des = (pos: Point, d: number, s: number): Point => {
		pos.x += p.noise(pos.x * d, pos.y * d) * s
		pos.y += p.noise(pos.x * d, pos.y * d) * s
		return pos
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		// The original is 960 x 960: sizes follow the short side, grids cover the long one
		const unit = p.min(p.width, p.height) / 960
		const span = p.max(p.width, p.height) * 1.4
		const gridScale = p.max(p.width, p.height) / 960

		p.background(getColor(p.random(colors.length)))
		p.push()
		p.translate(p.width * 0.5, p.height * 0.5)
		p.rotate(p.random(p.TWO_PI))

		p.noStroke()
		p.fill(0, 20)
		points(span, p.floor(p.random(30, 50) * gridScale), 2 * unit)

		p.noStroke()
		p.rectMode(p.CENTER)
		for (let i = 0; i < 200; i++) {
			const x = p.width * p.random(-0.7, 0.7)
			const y = p.height * p.random(-0.7, 0.7)
			const s = 960 * unit * p.random(0.55) * p.random(1)
			const det = 0.4 / s
			const ds = s * p.random(1.2)
			const res = p.max(32, p.floor(s / p.PI) * 2)
			const r = s * 0.5
			const da = p.TWO_PI / res
			const a = p.random(p.TWO_PI)
			p.random(3, 6)
			p.random(colors.length * 2)
			p.fill(getColor(p.random(colors.length)))
			p.beginShape()
			for (let k = 0; k < res; k++) {
				const pt = des(
					{ x: x + p.cos(da * k + a) * r, y: y + p.sin(da * k + a) * r },
					det,
					ds,
				)
				p.vertex(pt.x, pt.y)
			}
			p.endShape(p.CLOSE)

			if (i === 100) {
				rects(
					span,
					p.floor(p.random(5, p.random(5, 40))),
					p.random(0.02) / unit,
					p.random(40) * unit,
				)
			}

			if (i === 180) {
				p.fill(0, 10)
				points(span, p.floor(p.random(30, 50) * gridScale), p.random(2) * unit)
			}

			for (let j = 0; j < 2; j++) {
				if (p.random(1) < 0.5) continue
				const xx = p.random(p.width) - p.width / 2
				const yy = p.random(p.height) - p.height / 2
				const ss = p.random(20) * p.random(1) * unit
				p.fill(getColor(p.random(colors.length)))
				p.push()
				p.translate(xx, yy)
				p.rotate(p.random(p.TWO_PI))
				p.rect(0, 0, ss, ss)
				p.pop()
			}

			if (p.random(1) >= 0.5) {
				const xx = p.random(p.width) - p.width / 2
				const yy = p.random(p.height) - p.height / 2
				const ss = p.random(10, 100) * unit
				rectColor(
					xx,
					yy,
					ss,
					ss * p.random(0.01, 0.08),
					p.floor(p.random(2, p.random(2, 10))),
				)
			}
		}
		p.pop()
	}

	const rectColor = (
		x: number,
		y: number,
		w: number,
		h: number,
		cc: number,
	): void => {
		p.push()
		p.rectMode(p.CORNER)
		const range = [0, 1]
		for (let i = 0; i < cc; i++) range.push(p.random(1))
		range.sort((a, b) => a - b)
		for (let i = 0; i < cc; i++) {
			const dx = range[i] * w
			const ww = w * (range[i + 1] - range[i])
			p.fill(getColor(p.random(colors.length)))
			p.rect(x + dx, y, ww, h)
		}
		p.pop()
	}

	const points = (span: number, c: number, s: number): void => {
		const step = span / c
		p.push()
		p.translate(-span * 0.5, -span * 0.5)
		for (let j = 0; j < c; j++) {
			for (let i = 0; i < c; i++) {
				p.ellipse(i * step, j * step, s, s)
			}
		}
		p.pop()
	}

	const rects = (span: number, c: number, det: number, ds: number): void => {
		const step = span / c
		p.push()
		p.translate(-span * 0.5, -span * 0.5)
		p.rectMode(p.CENTER)
		for (let j = 0; j < c; j++) {
			for (let i = 0; i < c; i++) {
				const p1 = des({ x: i * step, y: j * step }, det, ds)
				const p2 = des({ x: i * step + step, y: j * step }, det, ds)
				const p3 = des({ x: i * step + step, y: j * step + step }, det, ds)
				const p4 = des({ x: i * step, y: j * step + step }, det, ds)
				const ce = {
					x: (p1.x + p2.x + p3.x + p4.x) / 4,
					y: (p1.y + p2.y + p3.y + p4.y) / 4,
				}
				const col = getColor(p.random(colors.length))
				const ss =
					step * p.map(p.noise(ce.x * det, ce.y * det), 0, 1, 0.08, 0.16)
				p.noStroke()
				p.fill(p.red(col), p.green(col), p.blue(col), 30)
				p.rect(ce.x, ce.y, ss * 1.6, ss * 1.6)
				p.fill(col)
				p.rect(ce.x, ce.y, ss, ss)
				p.stroke(col)
				p.line(p1.x, p1.y, ce.x, ce.y)
				p.line(p2.x, p2.y, ce.x, ce.y)
				p.line(p3.x, p3.y, ce.x, ce.y)
				p.line(p4.x, p4.y, ce.x, ce.y)
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "burbujas",
	})
}

new p5(sketch)
