import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 800 x 600 (P3D)
const BASE_H = 600
const ARC_DETAIL = 32

// naves01 (2015): a row of hexagonal prisms of random lengths and radii, each with a
// half-ring above it, turning slowly over a floor grid.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ready = false

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		generate()
		ready = true
	}

	const generate = (): void => {
		seed = p.floor(p.random(999999999))
	}

	const grid = (count: number, sep: number): void => {
		const cc = Math.trunc(count / 2)
		p.strokeWeight(1)
		for (let i = -cc; i <= cc; i++) {
			p.line(i * sep, -cc * sep, i * sep, cc * sep)
			p.line(-cc * sep, i * sep, cc * sep, i * sep)
		}
	}

	// Processing's arc: the fill is a pie, the stroke only follows the curve
	const arc = (
		d: number,
		a1: number,
		a2: number,
		fill: p5.Color,
		stroke: p5.Color,
	): void => {
		const r = d / 2
		p.noStroke()
		p.fill(fill)
		p.beginShape(p.TRIANGLE_FAN)
		p.vertex(0, 0, 0)
		for (let i = 0; i <= ARC_DETAIL; i++) {
			const a = p.lerp(a1, a2, i / ARC_DETAIL)
			p.vertex(p.cos(a) * r, p.sin(a) * r, 0)
		}
		p.endShape()
		p.noFill()
		p.stroke(stroke)
		for (let i = 0; i < ARC_DETAIL; i++) {
			const a = p.lerp(a1, a2, i / ARC_DETAIL)
			const b = p.lerp(a1, a2, (i + 1) / ARC_DETAIL)
			p.line(p.cos(a) * r, p.sin(a) * r, 0, p.cos(b) * r, p.sin(b) * r, 0)
		}
	}

	p.draw = (): void => {
		if (!ready) return
		p.randomSeed(seed)
		p.background(20)
		const unit = p.height / BASE_H
		p.scale(unit)
		p.translate(0, 0, -160)
		p.rotateX(-p.PI * 0.14)
		p.rotateY(p.frameCount * 0.008)
		p.stroke(40)
		p.noFill()
		p.rotateX(p.PI / 2)
		grid(22, 20)
		p.rotateX(-p.PI / 2)

		let cc = 0
		while (cc < 20) {
			const hex = colors[p.floor(p.random(colors.length))]
			const col = p.color(hex)
			// p.color(aColor) returns the same object: build the fill from the hex
			const fill = p.color(hex)
			fill.setAlpha(20)
			p.stroke(col)
			p.strokeWeight(p.floor(p.random(1, 3)))
			p.fill(fill)
			const xx = cc - 10
			// Processing's random(low, high) returns low when high <= low
			const high = p.random(p.min(11, 20 - cc))
			const sep = high <= 1 ? 1 : p.floor(p.random(1, high))
			const amp = p.random(5, 60)
			const lc = 6
			const da = p.TWO_PI / lc
			const x0 = (cc - 10) * 20
			const x1 = (cc - 10 + sep) * 20
			for (let i = 0; i < lc; i++) {
				const ca = p.cos(da * i) * amp
				const sa = p.sin(da * i) * amp
				const cb = p.cos(da * (i + 1)) * amp
				const sb = p.sin(da * (i + 1)) * amp
				p.beginShape()
				p.vertex(x0, ca, sa)
				p.vertex(x0, cb, sb)
				p.vertex(x1, cb, sb)
				p.vertex(x1, ca, sa)
				p.endShape(p.CLOSE)
				p.beginShape()
				p.vertex(x0, ca, sa)
				p.vertex(x0, cb, sb)
				p.vertex(x0, 0, 0)
				p.endShape(p.CLOSE)
				p.beginShape()
				p.vertex(x1, cb, sb)
				p.vertex(x1, ca, sa)
				p.vertex(x1, 0, 0)
				p.endShape(p.CLOSE)
			}
			cc += sep
			p.push()
			p.translate((xx + Math.trunc(sep / 2) + (sep % 2) * 0.5) * 20, -70, 0)
			arc(sep * 20, p.PI, p.TWO_PI, fill, col)
			p.pop()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: generate,
		algorithmName: "naves",
	})
}

new p5(sketch)
