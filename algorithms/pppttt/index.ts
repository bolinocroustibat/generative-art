import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	triangulatePoints,
} from "../../helpers/index.ts"

// Dots on horizontal lines joined by a Delaunay mesh with blended vertex colors,
// drawn in a 960 x 960 space scaled to cover the canvas.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		p.strokeCap(p.SQUARE)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const getColor = (v: number, pwr: number): p5.Color => {
		v = p.abs(v) % colors.length
		const c1 = p.color(colors[p.floor(v % colors.length)])
		const c2 = p.color(colors[p.floor((v + 1) % colors.length)])
		return p.lerpColor(c1, c2, p.pow(v % 1, pwr))
	}

	const withAlpha = (c: p5.Color, a: number): p5.Color => {
		const out = p.color(c)
		out.setAlpha(a)
		return out
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(2, 0, 9)

		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		p.scale(p.width / 960, p.height / 960)
		const W = 960
		const H = 960

		const sub = p.floor(p.random(3, 10))
		const dd = H / (sub + 1)

		p.stroke(255, 40)
		for (let j = 0; j < sub * 10; j++) {
			for (let i = 0; i < sub * 10; i++) {
				p.point(
					p.map(i + 0.5, 0, sub * 10, 0, W),
					p.map(j + 0.5, 0, sub * 10, 0, H),
				)
			}
		}

		const points: { x: number; y: number }[] = []
		for (let i = 0; i <= sub; i++) {
			p.stroke(255, 20)
			const yy = (i + 0.5) * dd
			p.line(0, yy, W, yy)

			p.noStroke()
			for (let j = 0; j < 20; j++) {
				let xx = p.random(20, W - 20)
				const ss = 2 * p.pow(2, p.floor(p.random(7)))
				xx -= xx % 10
				if (!points.some((q) => p.dist(q.x, q.y, xx, yy) < 0.5)) {
					points.push({ x: xx, y: yy })
				}
				p.fill(255, 40)
				p.ellipse(xx, yy, ss, ss)
				p.fill(withAlpha(p.color(rcol()), 220))
				p.ellipse(xx, yy, ss * 0.2, ss * 0.2)
			}
		}

		p.stroke(0, 40)
		const tris = triangulatePoints(points)
		p.beginShape(p.TRIANGLES)
		for (const [a, b, c] of tris) {
			const cx = (a.x + b.x + c.x) / 3
			const cy = (a.y + b.y + c.y) / 3
			const val = p.cos(cx * 0.01) + p.sin(cy * 0.2) * 0.2
			const col1 = getColor(val * 4 + p.random(0.2), 2)
			const col2 = getColor(val * 4, 2)
			p.fill(withAlpha(col1, p.random(200, 250)))
			p.vertex(a.x, a.y)
			p.fill(withAlpha(col2, p.random(200, 250)))
			p.vertex(b.x, b.y)
			p.fill(withAlpha(col2, p.random(200, 250)))
			p.vertex(c.x, c.y)
		}
		p.endShape()

		for (let i = 0; i < points.length; i++) {
			const q = points[p.floor(p.random(points.length))]
			p.fill(rcol())
			p.ellipse(q.x, q.y, 5, 5)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "pppttt",
	})
}

new p5(sketch)
