import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 800 x 600
const BASE_W = 800
const BASE_H = 600

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	// Scale from sketch units to pixels, and the canvas size in sketch units
	let unit = 1
	let w = BASE_W
	let h = BASE_H

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	// Regular polygon
	const forma = (
		x: number,
		y: number,
		d: number,
		c: number,
		ang: number,
	): void => {
		const r = d / 2
		const da = p.TWO_PI / c
		p.beginShape()
		for (let i = 0; i < c; i++) {
			p.vertex(x + p.cos(da * i + ang) * r, y + p.sin(da * i + ang) * r)
		}
		p.endShape(p.CLOSE)
	}

	// Star: alternates outer and inner (hun) radius
	const estrella = (
		x: number,
		y: number,
		d: number,
		c: number,
		ang: number,
		hun: number,
	): void => {
		const r = d / 2
		const da = p.TWO_PI / c
		p.beginShape()
		for (let i = 0; i < c; i += 0.5) {
			const rr = i % 1 === 0 ? r : r * hun
			p.vertex(x + p.cos(da * i + ang) * rr, y + p.sin(da * i + ang) * rr)
		}
		p.endShape(p.CLOSE)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width / BASE_W, p.height / BASE_H)
		w = p.width / unit
		h = p.height / unit

		p.push()
		p.scale(unit)
		p.background(rcol())
		const cantplanos = 8
		const cx = w / 2
		const cy = h / 2
		for (let j = 0; j < cantplanos; j++) {
			// Each plane leaves a growing empty disc in the middle
			const tam = p.map(j, 0, cantplanos, -10, BASE_W)
			const t = p.map(j, 0, cantplanos, 10, 160)
			const cant = p.floor(
				p.map(j, 0, cantplanos, 1000, 300) * p.map(j, 0, cantplanos, 2, 0.6),
			)
			for (let i = 0; i < cant; i++) {
				const x = p.random(w)
				const y = p.random(h)
				if (p.dist(x, y, cx, cy) <= tam / 2 + t / 2) continue
				const c = p.floor(p.random(3, 8))
				const ang = p.random(p.TWO_PI)
				const hun = p.random(0.5, 1)
				const star = p.random(1) >= 0.5
				// Soft shadow from stacked translucent strokes
				p.noFill()
				p.stroke(0, 4)
				for (let s = 0; s < 10; s++) {
					p.strokeWeight(s)
					if (star) estrella(x, y, t, c, ang, hun)
					else forma(x, y, t, c, ang)
				}
				p.noStroke()
				p.fill(rcol())
				if (star) estrella(x, y, t, c, ang, hun)
				else forma(x, y, t, c, ang)
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "circulosformas",
	})
}

new p5(sketch)
