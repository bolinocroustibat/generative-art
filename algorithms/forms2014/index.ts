import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 600 x 800
const BASE_W = 600
const BASE_H = 800

type Point = { x: number; y: number }

// A hundred gray quadrilaterals, each filled with black and white bands along a random
// direction, piled over a white page. The original set a palette fill that the gray fill
// always replaced, so no palette is used.
const sketch = (p: p5) => {
	let seed: number

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const intersection = (
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		x3: number,
		y3: number,
		x4: number,
		y4: number,
	): Point | null => {
		const d = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4)
		if (d === 0) return null
		const xi =
			((x3 - x4) * (x1 * y2 - y1 * x2) - (x1 - x2) * (x3 * y4 - y3 * x4)) / d
		const yi =
			((y3 - y4) * (x1 * y2 - y1 * x2) - (y1 - y2) * (x3 * y4 - y3 * x4)) / d
		if (xi < Math.min(x1, x2) || xi > Math.max(x1, x2)) return null
		if (xi < Math.min(x3, x4) || xi > Math.max(x3, x4)) return null
		return { x: xi, y: yi }
	}

	const form = (ix: number, iy: number, cant: number, tam: number): void => {
		const dang = p.random(p.TWO_PI)
		const points: Point[] = []
		for (let i = 0; i < cant; i++) {
			const dis = p.random(tam * 0.8, tam * 1.2)
			const cang = p.TWO_PI / cant
			const ang = p.random(cang * i, cang * (i + 1)) + dang
			points.push({ x: p.cos(ang) * dis, y: p.sin(ang) * dis })
		}
		let xmin = ix
		let xmax = ix
		let ymin = iy
		let ymax = iy
		for (const aux of points) {
			xmin = Math.min(xmin, ix + aux.x)
			xmax = Math.max(xmax, ix + aux.x)
			ymin = Math.min(ymin, iy + aux.y)
			ymax = Math.max(ymax, iy + aux.y)
		}
		const w = xmax - xmin
		const h = ymax - ymin
		const x = xmin + w / 2
		const y = ymin + h / 2
		const dig = p.dist(xmin, ymin, xmax, ymax)
		for (const aux of points) {
			aux.x += ix - x
			aux.y += iy - y
		}

		p.noStroke()
		p.fill(p.random(56, 200))
		p.beginShape()
		for (const aux of points) p.vertex(x + aux.x, y + aux.y)
		p.endShape(p.CLOSE)

		// Bands: chords of the shape along parallel lines 4 px apart
		const step = 4
		const cl = p.floor(dig / step)
		const ang = p.random(p.TWO_PI)
		const des = ang + p.PI / 2
		const rad = dig / 2
		const lineas: [Point, Point][] = []
		for (let i = -p.floor(cl / 2); i <= p.floor(cl / 2); i++) {
			const dx = p.cos(des) * step * i
			const dy = p.sin(des) * step * i
			const x1 = x + dx + p.cos(ang) * rad
			const y1 = y + dy + p.sin(ang) * rad
			const x2 = x + dx + p.cos(ang) * -rad
			const y2 = y + dy + p.sin(ang) * -rad
			const linea: Point[] = []
			for (let j = 0; j < cant; j++) {
				const p1 = points[j]
				const p2 = points[(j + 1) % cant]
				const hit = intersection(
					x + p1.x,
					y + p1.y,
					x + p2.x,
					y + p2.y,
					x1,
					y1,
					x2,
					y2,
				)
				if (hit) linea.push(hit)
			}
			if (linea.length === 2) lineas.push([linea[0], linea[1]])
		}
		for (let i = 1; i < lineas.length; i++) {
			const l1 = lineas[i - 1]
			const l2 = lineas[i]
			if (i % 2 === 0) p.fill(0, 240)
			else p.fill(255, 240)
			p.quad(
				l1[0].x,
				l1[0].y,
				l1[1].x,
				l1[1].y,
				l2[1].x,
				l2[1].y,
				l2[0].x,
				l2[0].y,
			)
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.min(p.width / BASE_W, p.height / BASE_H)
		const width = p.width / unit
		const height = p.height / unit
		p.background(255)
		p.push()
		p.scale(unit)
		for (let i = 0; i < 100; i++) {
			const tam = p.random(60, 200)
			form(p.random(width), p.random(height), 4, tam)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "forms2014",
	})
}

new p5(sketch)
