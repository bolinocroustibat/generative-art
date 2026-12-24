import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	triangulatePoints,
} from "../../helpers/index.ts"

type Point = { x: number; y: number }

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

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const getColor = (value?: number): p5.Color => {
		let v = Math.abs(value ?? p.random(colors.length)) % colors.length
		const c1 = p.color(colors[p.floor(v % colors.length)])
		const c2 = p.color(colors[p.floor((v + 1) % colors.length)])
		v = (v % 1) ** 2
		return p.lerpColor(c1, c2, v)
	}

	const withAlpha = (c: p5.Color, a: number): p5.Color => {
		const out = p.color(c)
		out.setAlpha(a)
		return out
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		// Drawn in a space 960 units across the shorter side, scaled to the canvas
		const unit = p.min(p.width, p.height) / 960
		const w = p.width / unit
		const h = p.height / unit
		p.resetMatrix()
		p.scale(unit)
		p.background(250)

		p.strokeWeight(1)
		for (let i = 0; i < 2000; i++) {
			p.stroke(withAlpha(getColor(), p.random(p.random(255))))
			let d = p.random(w)
			p.line(d, 0, d, h)
			d = p.random(h)
			p.line(0, d, w, d)
		}

		const points: Point[] = []
		const des = p.random(10000)
		const det = p.random(10000)
		const bb = 20
		const cc = p.floor(p.random(6000, 12000) * 0.2)
		for (let i = 0; i < cc; i++) {
			const x = p.random(bb, w - bb)
			const y = p.random(bb, h - bb)
			let add = true
			for (const q of points) {
				if (
					p.dist(q.x, q.y, x, y) <
					p.noise(des + x * det, des + y * det) ** 4 * 50
				) {
					add = false
					break
				}
			}
			if (add) points.push({ x, y })
		}

		for (let i = 0; i < 800; i++) {
			let x = p.random(bb * 2, w - bb * 2)
			let y = p.random(bb * 2, h - bb * 2)
			if (p.random(1) < 0.5) x -= x % 10
			if (p.random(1) < 0.5) y -= y % 10
			points.push(
				{ x, y },
				{ x: x + 10, y },
				{ x: x + 10, y: y + 10 },
				{ x, y: y + 10 },
			)
		}

		for (let i = 0; i < points.length; i++) {
			const p1 = points[i]
			for (let j = i + 1; j < points.length; j++) {
				const p2 = points[j]
				if (p.dist(p1.x, p1.y, p2.x, p2.y) < 0.5) points.splice(j, 1)
			}
		}

		const triangles = triangulatePoints(points)
		const desCol = p.random(10000)
		const detCol = p.random(0.003, 0.008)
		p.stroke(0, 20)
		for (const [a, b, c] of triangles) {
			const cx = (a.x + b.x + c.x) / 3
			const cy = (a.y + b.y + c.y) / 3
			const amount = (p.random(255) * p.random(1)) / 255
			p.fill(
				p.lerpColor(
					rcol(),
					getColor(p.noise(desCol + cx * detCol, desCol + cy * detCol) * 20),
					p.constrain(amount, 0, 1),
				),
			)
			p.triangle(a.x, a.y, b.x, b.y, c.x, c.y)
		}

		const desLar = p.random(10000)
		const detLar = p.random(0.005, 0.01)
		p.fill(0)
		for (const q of points) {
			const dis = p.dist(q.x, q.y, w / 2, h / 2) * 0.003
			const ang = p.atan2(q.y - h / 2, q.x - w / 2)
			const lar = 1 + p.noise(desLar + q.x * detLar, desLar + q.y + detLar) * 8
			p.stroke(rcol())
			p.line(
				q.x,
				q.y,
				q.x + p.cos(ang) * dis * lar,
				q.y + p.sin(ang) * dis * lar,
			)
			p.noStroke()
			p.ellipse(q.x, q.y, 1.2, 1.2)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "trups",
	})
}

new p5(sketch)
