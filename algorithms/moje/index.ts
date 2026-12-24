import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { paletteRgb, type Rgb, toRgb } from "../../helpers/rgbPalette.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SIZE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgb: Rgb[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		rgb = toRgb(p, colors)
		seed = p.floor(p.random(999999))
		generate()
	}

	// Uniform value in [low, high); an empty range gives low and draws nothing
	const rand = (low: number, high: number): number =>
		low >= high ? low : p.random(low, high)

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const fillColor = (v: number): void => {
		const c = paletteRgb(rgb, v, 0.6)
		p.fill(c[0], c[1], c[2])
	}

	// Tapered segment from (ax, ay) to (nx, ny)
	const segment = (
		ax: number,
		ay: number,
		nx: number,
		ny: number,
		a: number,
		mw1: number,
		mw2: number,
	): void => {
		p.beginShape()
		p.vertex(
			ax + Math.cos(a - p.HALF_PI) * mw1,
			ay + Math.sin(a - p.HALF_PI) * mw1,
		)
		p.vertex(
			ax + Math.cos(a + p.HALF_PI) * mw1,
			ay + Math.sin(a + p.HALF_PI) * mw1,
		)
		p.vertex(
			nx + Math.cos(a + p.HALF_PI) * mw2,
			ny + Math.sin(a + p.HALF_PI) * mw2,
		)
		p.vertex(
			nx + Math.cos(a - p.HALF_PI) * mw2,
			ny + Math.sin(a - p.HALF_PI) * mw2,
		)
		p.endShape(p.CLOSE)
	}

	// Branch with dark joints; every fourth level grows a single child
	const ramab = (
		x: number,
		y: number,
		w: number,
		h: number,
		a: number,
		ite: number,
		ampAng: number,
	): void => {
		ite--
		const nx = x + Math.cos(a) * h
		const ny = y + Math.sin(a) * h
		if (ite <= 0) return
		const mw1 = w * 0.6
		const mw2 = w * 0.1
		p.noStroke()
		fillColor(ite)
		segment(x, y, nx, ny, a, mw1, mw2)
		p.fill(0)
		const head = p.random(0.3, 0.6)
		p.ellipse(x, y, mw1 * head, mw1 * head)
		p.ellipse(nx, ny, mw2 * head, mw2 * head)
		const cc = Math.trunc(rand(2, p.random(2, 4.6) * p.random(1)))
		if (ite % 4 === 0) {
			const v = p.random(p.random(0.3, 0.5), 1)
			const aa =
				a + p.random(-1, 1) * ampAng * p.random(p.random(1), 1) * p.random(1)
			const nw = w * p.random(0.6, 0.8) * 0.9
			const nh = h * p.random(0.6, 0.8) * 0.9
			ramab(p.lerp(x, nx, v), p.lerp(y, ny, v), nw, nh, aa, ite, ampAng * 1.1)
		} else {
			for (let k = 0; k < cc; k++) {
				const v = p.random(p.random(0.3, 0.5), 1)
				const aa =
					a +
					(p.random(-1, 1) * p.random(0.8, 4.2) + p.random(-0.4, 0.4)) *
						p.random(p.random(1), 1) *
						p.random(1)
				const nw = w * p.random(0.6, 0.8) * 0.9
				const nh = h * p.random(0.6, 0.8) * 0.9
				const next = ite - Math.trunc(p.random(1.1))
				ramab(
					p.lerp(x, nx, v),
					p.lerp(y, ny, v),
					nw,
					nh,
					aa,
					next,
					ampAng * 1.1,
				)
			}
		}
		const extra = Math.trunc(p.random(-20, 2))
		for (let k = 0; k < extra; k++) {
			p.random(0.2, 0.6)
			rcol()
		}
	}

	// Thin branch without joints
	const rama = (
		x: number,
		y: number,
		w: number,
		h: number,
		a: number,
		ite: number,
	): void => {
		ite--
		const nx = x + Math.cos(a) * h
		const ny = y + Math.sin(a) * h
		if (ite <= 0) {
			if (p.random(1) < 0.002) {
				rcol()
				p.random(20)
			}
			return
		}
		const mw1 = w * 0.6
		const mw2 = w * 0.1
		p.noStroke()
		fillColor(ite)
		segment(x, y, nx, ny, a, mw1, mw2)
		const cc = Math.trunc(rand(2, p.random(2, 4.6) * p.random(1)))
		// Every fourth level grows a single child on the same level
		const count = ite % 4 === 0 ? 1 : cc
		for (let k = 0; k < count; k++) {
			const v = p.random(p.random(0.3, 0.5), 1)
			const aa =
				a +
				(p.random(-1, 1) * p.random(0.8, 4.2) + p.random(-0.4, 0.4)) *
					p.random(p.random(1), 1) *
					p.random(1)
			const nw = w * p.random(0.6, 0.8) * 0.9
			const nh = h * p.random(0.6, 0.8) * 0.9
			const next = ite % 4 === 0 ? ite : ite - Math.trunc(p.random(1.1))
			rama(p.lerp(x, nx, v), p.lerp(y, ny, v), nw, nh, aa, next)
		}
		const extra = Math.trunc(p.random(-20, 2))
		for (let k = 0; k < extra; k++) {
			p.random(0.2, 0.6)
			rcol()
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.resetMatrix()
		p.background(rcol())
		const unit = Math.max(p.width, p.height) / SIZE
		p.translate((p.width - SIZE * unit) / 2, (p.height - SIZE * unit) / 2)
		p.scale(unit)
		p.noStroke()

		// Tiny dots, denser toward the bottom
		const points: p5.Vector[] = []
		for (let i = 0; i < 4000; i++) {
			let x = SIZE * p.random(0, 1)
			let y = SIZE * p.random(p.random(1), 1)
			x -= x % 5
			y -= y % 5
			const s = p.random(10, 20) * p.random(1) * 0.15
			if (p.random(1) < 0.5) p.random(8, 30)
			else p.random(8, 30)
			if (s > 10) points.push(p.createVector(x, y))
			p.fill(rcol())
			p.ellipse(x, y, s, s)
		}
		if (points.length > 0) {
			for (let i = 0; i < 10; i++) {
				const tri = [0, 1, 2].map(
					() => points[Math.trunc(p.random(points.length))],
				)
				p.beginShape(p.TRIANGLES)
				for (const v of tri) {
					const c = p.color(rcol())
					c.setAlpha(p.random(255))
					p.fill(c)
					p.vertex(v.x, v.y)
				}
				p.endShape()
			}
		}

		// Sixty plants: a stem, a bulb, a few roots and a crown of branches
		p.rectMode(p.CENTER)
		for (let i = 0; i < 60; i++) {
			const rx = p.random(1)
			const ry = p.random(p.random(1), 1)
			let x = SIZE * rx
			let y = SIZE * ry
			x -= x % 10
			y -= y % 10
			let s = p.random(10, 40) * p.random(1) * p.random(10) * p.lerp(0.8, 1, ry)
			s *= p.random(3)
			p.fill(rcol())
			p.push()
			p.translate(x, y)
			p.rotate(p.random(-0.5, 0.5) * p.random(0.8, 1))
			p.rect(0, -s * p.random(0.2, 0.4), s * 0.5, s * 4)
			p.fill(rcol())
			p.ellipse(0, 0, s * 0.5, s * 0.5)
			rama(0, 0, s * 0.02, s * 0.3, p.HALF_PI, 5)
			const bw = s * p.random(0.2, 0.6)
			const bh = s * p.random(1, 3)
			ramab(0, 0, bw, bh, p.PI * 1.5, 10, p.random(5) * p.random(0.4, 1))
			p.pop()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "moje",
	})
}

new p5(sketch)
