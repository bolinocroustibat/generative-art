import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Point = { x: number; y: number }

const createCircle = (s: number): Point[] => {
	const r = s * 0.5
	const cc = 32
	const da = (Math.PI * 2) / cc
	const aux: Point[] = []
	for (let i = 0; i < cc; i++) {
		aux.push({ x: Math.cos(da * i) * r, y: Math.sin(da * i) * r })
	}
	return aux
}

const createRectangle = (
	x: number,
	y: number,
	w: number,
	h: number,
): Point[] => [
	{ x: x - w * 0.5, y: y - h * 0.5 },
	{ x: x + w * 0.5, y: y - h * 0.5 },
	{ x: x + w * 0.5, y: y + h * 0.5 },
	{ x: x - w * 0.5, y: y + h * 0.5 },
]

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

const pointIn = (points: Point[], px: number, py: number): boolean => {
	let x1 = points[0].x
	let x2 = x1
	let y1 = points[0].y
	let y2 = y1
	for (const pt of points) {
		x1 = Math.min(x1, pt.x)
		y1 = Math.min(y1, pt.y)
		x2 = Math.max(x2, pt.x)
		y2 = Math.max(y2, pt.y)
	}
	if (!(px > x1 && px < x2 && py > y1 && py < y2)) return false
	const xs: number[] = []
	for (let i = 0; i < points.length; i++) {
		const a = points[i]
		const b = points[(i + 1) % points.length]
		const inter = linesIntersection(x1, py, x2, py, a.x, a.y, b.x, b.y)
		if (inter) xs.push(inter.x)
	}
	xs.sort((a, b) => a - b)
	for (let i = 0; i < xs.length - 1; i += 2) {
		if (px > xs[i] && px < xs[i + 1]) return true
	}
	return false
}

// Sorts the points by angle around their centroid
const orderPoly = (pts: Point[]): void => {
	if (pts.length === 0) return
	let cx = 0
	let cy = 0
	for (const pt of pts) {
		cx += pt.x
		cy += pt.y
	}
	cx /= pts.length
	cy /= pts.length
	pts.sort(
		(a, b) => Math.atan2(cy - a.y, cx - a.x) - Math.atan2(cy - b.y, cx - b.x),
	)
}

const getIntersection = (p1: Point[], p2: Point[]): Point[] => {
	const aux: Point[] = []
	for (const pt of p1) if (pointIn(p2, pt.x, pt.y)) aux.push({ ...pt })
	for (const pt of p2) if (pointIn(p1, pt.x, pt.y)) aux.push({ ...pt })
	for (let j = 0; j < p1.length; j++) {
		const a = p1[j]
		const b = p1[(j + 1) % p1.length]
		for (let i = 0; i < p2.length; i++) {
			const c = p2[i]
			const d = p2[(i + 1) % p2.length]
			const inter = linesIntersection(a.x, a.y, b.x, b.y, c.x, c.y, d.x, d.y)
			if (inter) aux.push(inter)
		}
	}
	orderPoly(aux)
	return aux
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => {
		return p.color(colors[p.floor(p.random(colors.length))])
	}

	let count = 0

	// 1000 forms, drawn over several frames: the intersections are slow in JavaScript
	const generate = (): void => {
		p.randomSeed(seed)
		p.background(rcol())
		count = 0
		;(p.drawingContext as CanvasRenderingContext2D).canvas.dataset.done =
			"false"
		p.loop()
	}

	p.draw = (): void => {
		if (!colors.length) return
		const start = performance.now()
		while (count < 1000 && performance.now() - start < 40) {
			drawForm()
			count++
		}
		if (count >= 1000) {
			p.noLoop()
			;(p.drawingContext as CanvasRenderingContext2D).canvas.dataset.done =
				"true"
		}
	}

	const drawForm = (): void => {
		// The original is 960 x 960: sizes follow the short side
		const side = p.min(p.width, p.height)
		const xx = p.random(p.width)
		const yy = p.random(p.height)
		const ww = side * p.random(0.1, 0.3) * p.random(1)
		const hh = side * p.random(0.1, 0.5) * p.random(1)
		const ff = p.floor(p.random(2))
		const form = ff === 0 ? createCircle(ww) : createRectangle(0, 0, ww, hh)

		p.noStroke()
		p.push()
		p.translate(xx, yy)
		p.rotate(p.random(p.TWO_PI))
		p.fill(rcol())
		p.beginShape()
		for (const pt of form) p.vertex(pt.x, pt.y)
		p.endShape(p.CLOSE)
		const cw = p.floor(p.random(10, 100) * p.random(0.1, 1))
		const ch = p.floor(p.random(10, 100) * p.random(0.1, 1))
		const diag = p.dist(ww, hh, 0, 0)
		const dw = diag / cw
		const dh = diag / ch
		for (let j = 0; j < ch; j++) {
			for (let i = 0; i < cw; i++) {
				const rect = createRectangle(
					i * dw - diag * 0.5,
					j * dh - diag * 0.5,
					dw,
					dh,
				)
				const inter = getIntersection(form, rect)
				p.fill(rcol())
				if (inter.length < 3) continue
				p.beginShape()
				for (const pt of inter) p.vertex(pt.x, pt.y)
				p.endShape(p.CLOSE)
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "interseccirclesgrid",
	})
}

new p5(sketch)
