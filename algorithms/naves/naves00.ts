import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 800 x 600 (P3D)
const BASE_H = 600
const ARC_DETAIL = 32

// naves00 (2015): translucent half-discs standing on a floor grid, turning slowly.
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
		p.translate(0, 0, -200)
		p.rotateX(-p.PI * 0.16)
		p.rotateY(p.frameCount * 0.008)
		p.stroke(40)
		p.noFill()
		p.rotateX(p.PI / 2)
		grid(20, 20)
		p.rotateX(-p.PI / 2)

		const cc = p.floor(p.random(3, 30))
		for (let i = 0; i < cc; i++) {
			p.push()
			const hex = colors[p.floor(p.random(colors.length))]
			const col = p.color(hex)
			// p.color(aColor) returns the same object: build the fill from the hex
			const fill = p.color(hex)
			fill.setAlpha(20)
			p.strokeWeight(p.floor(p.random(1, 4)))
			const s = p.floor(p.random(1, p.random(1, 10)))
			const x = p.floor(p.random(-10 + s, 10 - s))
			const y = p.floor(p.random(-10 + s, 10 - s))
			p.translate(x * 20, 0, y * 20)
			p.rotateY(p.PI * 0.5 * p.floor(p.random(2)))
			arc(s * 40, p.PI, p.TWO_PI, fill, col)
			p.pop()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: generate,
		algorithmName: "naves/naves00",
	})
}

new p5(sketch)
