import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 600 x 800
const BASE_W = 600
const BASE_H = 800

type Point = { x: number; y: number }

// The construction drawing behind forms2014: twenty quadrilateral outlines with their
// bounding box, center cross, circumscribed circle and the parallel chords that become
// bands, marked with small circles where they cut the edges.
const sketch = (p: p5) => {
	let seed: number
	let bandFill: number | null = null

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

		p.stroke(0, 80)
		// The original left the last band fill active, so each outline after the first is tinted
		if (bandFill === null) p.noFill()
		else p.fill(bandFill, 20)
		p.beginShape()
		for (const aux of points) p.vertex(x + aux.x, y + aux.y)
		p.endShape(p.CLOSE)
		p.noFill()
		for (const aux of points) p.vertex(x + aux.x, y + aux.y)
		p.endShape(p.CLOSE)
		p.rect(x - w / 2, y - h / 2, w, h)
		const ct = 10
		p.line(x - ct, y - ct, x + ct, y + ct)
		p.line(x + ct, y - ct, x - ct, y + ct)
		p.ellipse(x, y, dig, dig)

		// Bands: chords of the shape along parallel lines 4 px apart
		const step = 4
		const cl = p.floor(dig / step)
		const ang = p.random(p.TWO_PI)
		const des = ang + p.PI / 2
		const rad = dig / 2
		let chords = 0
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
				if (hit) {
					linea.push(hit)
					p.ellipse(hit.x, hit.y, 4, 4)
				}
			}
			if (linea.length === 2) {
				chords++
				p.line(linea[0].x, linea[0].y, linea[1].x, linea[1].y)
			}
		}
		if (chords > 1) bandFill = (chords - 1) % 2 === 0 ? 0 : 255
	}

	const generate = (): void => {
		p.randomSeed(seed)
		bandFill = null
		const unit = p.min(p.width / BASE_W, p.height / BASE_H)
		const width = p.width / unit
		const height = p.height / unit
		p.background(255)
		p.push()
		p.scale(unit)
		for (let i = 0; i < 20; i++) {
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
		algorithmName: "forms2014/forms1",
	})
}

new p5(sketch)
