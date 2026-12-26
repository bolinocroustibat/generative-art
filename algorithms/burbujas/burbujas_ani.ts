import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Point = { x: number; y: number }

const FRAMES = 300

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let time = 0
	// The original is 820 x 820
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		unit = p.min(p.width, p.height) / 820
		generate()
	}

	const generate = (): void => {
		seed = p.floor(p.random(999999))
	}

	p.draw = (): void => {
		if (!colors.length) return
		time = (p.frameCount % FRAMES) / FRAMES
		if (p.frameCount % (FRAMES / 2) === 0) generate()
		render()
	}

	const getColor = (value: number): p5.Color => {
		const v = value % colors.length
		const c1 = p.color(colors[p.floor(v % colors.length)])
		const c2 = p.color(colors[p.floor((v + 1) % colors.length)])
		return p.lerpColor(c1, c2, v % 1)
	}

	const des = (pos: Point, d: number, s: number, t: number): Point => {
		pos.x += p.noise(pos.x * d, pos.y * d, t) * s - s * 0.5
		pos.y += p.noise(pos.x * d + 4535, pos.y * d, t + 100) * s - s * 0.5
		return pos
	}

	const render = (): void => {
		p.noiseSeed(seed)
		p.randomSeed(seed)

		p.background(getColor(p.random(colors.length)))
		p.push()
		p.translate(p.width * 0.5, p.height * 0.5)
		p.rotate(p.random(p.TWO_PI))

		const side = p.min(p.width, p.height)
		const span = p.max(p.width, p.height) * 1.4
		p.noStroke()
		for (let i = 0; i < 100; i++) {
			let tt = (time + p.random(1)) % 1
			const dt = p.random(0.3, 0.7)
			if (tt > dt) tt = p.map(tt, dt, 1, dt, 0)
			tt *= p.random(1.2)

			const x = p.width * p.random(-0.7, 0.7)
			const y = p.height * p.random(-0.7, 0.7)
			const s = side * p.random(0.55) * p.random(1)
			const det = 0.4 / s
			const dd = s * p.random(1.2)
			const pos = des({ x, y }, det, dd, tt)
			const res = p.max(32, p.floor(s / unit / p.PI))
			const r = s * 0.5
			const da = p.TWO_PI / res
			const a = p.random(p.TWO_PI)
			p.fill(getColor(p.random(colors.length)))
			p.beginShape()
			for (let k = 0; k < res; k++) {
				const q = des(
					{ x: x + p.cos(da * k + a) * r, y: y + p.sin(da * k + a) * r },
					det,
					dd,
					tt,
				)
				p.vertex(pos.x + q.x, pos.y + q.y)
			}
			p.endShape(p.CLOSE)

			if (i === 50) {
				rects(
					span,
					span,
					p.floor(p.random(5, p.random(5, 40))),
					p.random(0.02) / unit,
					p.random(40) * unit,
				)
			}

			for (let j = 0; j < 2; j++) {
				if (p.random(1) < 0.5) continue
				const xx = p.random(p.width) - p.width / 2
				const yy = p.random(p.height) - p.height / 2
				const ss = p.random(20) * p.random(1) * unit
				const vv = p.floor(p.random(8)) - 4
				p.fill(getColor(p.random(colors.length)))
				p.push()
				p.translate(xx, yy)
				p.rotate(p.random(p.TWO_PI) + time * vv * p.HALF_PI)
				p.rectMode(p.CENTER)
				p.rect(0, 0, ss, ss)
				p.pop()
			}

			if (p.random(1) < 0.5) continue
			const xx = p.random(p.width) - p.width / 2
			const yy = p.random(p.height) - p.height / 2
			const ss = p.random(10, 100) * unit
			const t = (time + p.random(1)) % 1
			rectColor(
				xx,
				yy,
				ss,
				ss * p.random(0.01, 0.08),
				p.floor(p.random(2, p.random(2, 10))),
				t,
			)
		}
		p.pop()
	}

	const rectColor = (
		x: number,
		y: number,
		w: number,
		h: number,
		cc: number,
		tt: number,
	): void => {
		p.push()
		p.rectMode(p.CORNER)
		const range = [0, 1]
		for (let i = 0; i < cc; i++) range.push(p.random(1))
		range.sort((a, b) => a - b)
		const dw = p.width * p.random(1, 1.2)
		for (let i = 0; i < cc; i++) {
			const dx = range[i] * w + dw * tt * 2 - dw
			const ww = w * (range[i + 1] - range[i])
			p.fill(getColor(p.random(colors.length)))
			p.rect(x + dx, y, ww, h)
		}
		p.pop()
	}

	const rects = (
		w: number,
		h: number,
		c: number,
		det: number,
		dd: number,
	): void => {
		const sx = w / c
		const sy = h / c
		let tt = (time + p.random(1)) % 1
		if (tt > 0.6) tt = p.map(tt, 0.6, 1, 0.6, 0)
		tt *= p.random(0.2, 1.3)
		p.push()
		p.translate(-w * 0.5, -h * 0.5)
		p.rectMode(p.CENTER)
		p.strokeWeight(unit)
		for (let j = 0; j < c; j++) {
			for (let i = 0; i < c; i++) {
				const p1 = des({ x: i * sx, y: j * sy }, det, dd, tt)
				const p2 = des({ x: i * sx + sx, y: j * sy }, det, dd, tt)
				const p3 = des({ x: i * sx + sx, y: j * sy + sy }, det, dd, tt)
				const p4 = des({ x: i * sx, y: j * sy + sy }, det, dd, tt)
				const ce = {
					x: (p1.x + p2.x + p3.x + p4.x) / 4,
					y: (p1.y + p2.y + p3.y + p4.y) / 4,
				}

				const col = getColor(p.random(colors.length))
				const ss = sx * p.map(p.noise(ce.x * det, ce.y * det), 0, 1, 0.08, 0.16)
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
		p.noStroke()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: generate,
		algorithmName: "burbujas/burbujas_ani",
	})
}

new p5(sketch)
