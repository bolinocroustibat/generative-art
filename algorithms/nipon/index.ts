import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 x 960; the short side of the canvas is 960 units
const REF_SHORT = 960

type Point = { x: number; y: number }

// Three fans of rays (red, blue and green by default) clipped by a grid of subdivided cells, darkest wins
const sketch = (p: p5) => {
	let seed: number
	// Palette: background, then the three fans
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		colors = await getColorPalette()
		generate()
	}

	const rectPoints = (x: number, y: number, w: number, h: number): Point[] => {
		const b = 1
		return [
			{ x: x + b, y: y + b },
			{ x: x + w - b, y: y + b },
			{ x: x + w - b, y: y + h - b },
			{ x: x + b, y: y + h - b },
		]
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const unit = p.min(p.width, p.height) / REF_SHORT
		const W = p.width / unit
		const H = p.height / unit

		p.push()
		p.blendMode(p.BLEND)
		p.background(colors[0])
		p.scale(unit)
		p.blendMode(p.DARKEST)

		type Cell = { x: number; y: number; w: number; h: number }
		const bb = 16
		const rects: Cell[] = [{ x: bb, y: bb, w: W - bb * 2, h: H - bb * 2 }]
		const cc = p.floor(p.random(1000) * p.random(1) * p.random(1))
		for (let i = 0; i < cc; i++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			const sub = p.floor(p.random(2, 5))
			const hor = p.random(1) < 0.5
			const ss = hor ? r.w / sub : r.h / sub
			if (ss > 5) {
				for (let j = 0; j < sub; j++) {
					if (hor) rects.push({ x: r.x + ss * j, y: r.y, w: ss, h: r.h })
					else rects.push({ x: r.x, y: r.y + ss * j, w: r.w, h: ss })
				}
				rects.splice(ind, 1)
			}
		}
		const cells = rects.map((r) => rectPoints(r.x, r.y, r.w, r.h))

		const fills = [1, 2, 3].map((i) => colors[i % colors.length])
		for (let j = 0; j < 3; j++) {
			const diag = p.dist(0, 0, W, H) * 0.91
			const sub = p.floor(p.random(16, p.random(16, 80)))
			const amp = p.random(0.2, 0.7)
			const ang = p.random(p.TWO_PI)
			const da = p.TWO_PI / sub
			const xx = W * p.random(0.1, 0.9)
			const yy = H * p.random(0.1, 0.9)
			p.fill(fills[j])
			p.noStroke()
			for (let i = 0; i < sub; i++) {
				const a1 = ang + da * i
				const a2 = a1 + da * amp
				const tri: Point[] = [
					{ x: xx, y: yy },
					{ x: xx + p.cos(a1) * diag, y: yy + p.sin(a1) * diag },
					{ x: xx + p.cos(a2) * diag, y: yy + p.sin(a2) * diag },
				]
				for (const cell of cells) {
					const poly = intersection(cell, tri)
					if (poly.length < 3) continue
					orderPoly(poly)
					p.beginShape()
					for (const v of poly) p.vertex(v.x, v.y)
					p.endShape(p.CLOSE)
				}
			}
		}
		p.blendMode(p.BLEND)
		p.pop()
	}

	// Sorts the vertices of a convex polygon around its center
	const orderPoly = (pts: Point[]): void => {
		let cx = 0
		let cy = 0
		for (const v of pts) {
			cx += v.x
			cy += v.y
		}
		cx /= pts.length
		cy /= pts.length
		pts.sort(
			(a, b) => Math.atan2(cy - a.y, cx - a.x) - Math.atan2(cy - b.y, cx - b.x),
		)
	}

	const getIntersection = (p1: Point[], p2: Point[]): Point[] => {
		const aux: Point[] = []
		for (let j = 0; j < p1.length; j++) {
			const a = p1[j]
			const b = p1[(j + 1) % p1.length]
			for (let i = 0; i < p2.length; i++) {
				const c = p2[i]
				const d = p2[(i + 1) % p2.length]
				const pt = linesIntersection(a.x, a.y, b.x, b.y, c.x, c.y, d.x, d.y)
				if (pt) aux.push(pt)
			}
		}
		return aux
	}

	const intersection = (p1: Point[], p2: Point[]): Point[] => {
		const aux: Point[] = []
		for (const v of p1) if (pointIn(p2, v.x, v.y)) aux.push({ ...v })
		for (const v of p2) if (pointIn(p1, v.x, v.y)) aux.push({ ...v })
		return aux.concat(getIntersection(p1, p2))
	}

	const pointIn = (points: Point[], px: number, py: number): boolean => {
		let x1 = points[0].x
		let x2 = x1
		let y1 = points[0].y
		let y2 = y1
		for (const v of points) {
			x1 = Math.min(x1, v.x)
			y1 = Math.min(y1, v.y)
			x2 = Math.max(x2, v.x)
			y2 = Math.max(y2, v.y)
		}
		if (px > x1 && px < x2 && py > y1 && py < y2) {
			const xx: number[] = []
			for (let i = 0; i < points.length; i++) {
				const a = points[i]
				const b = points[(i + 1) % points.length]
				const inter = linesIntersection(x1, py, x2, py, a.x, a.y, b.x, b.y)
				if (inter) xx.push(inter.x)
			}
			xx.sort((a, b) => a - b)
			for (let i = 0; i < xx.length - 1; i += 2) {
				if (px > xx[i] && px < xx[i + 1]) return true
			}
		}
		return false
	}

	const linesIntersection = (
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		x3: number,
		y3: number,
		x4: number,
		y4: number,
	): Point | null => {
		const dx1 = x2 - x1
		const dy1 = y2 - y1
		const dx2 = x4 - x3
		const dy2 = y4 - y3
		const v1 = dx1 * y1 - dy1 * x1
		const v2 = dx2 * y3 - dy2 * x3
		if (
			dx1 * y3 - dy1 * x3 < v1 !== dx1 * y4 - dy1 * x4 < v1 &&
			dx2 * y1 - dy2 * x1 < v2 !== dx2 * y2 - dy2 * x2 < v2
		) {
			const det = 1 / (dx1 * dy2 - dy1 * dx2)
			return {
				x: -(dx1 * v2 - v1 * dx2) * det,
				y: -(dy1 * v2 - v1 * dy2) * det,
			}
		}
		return null
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nipon",
	})
}

new p5(sketch)
