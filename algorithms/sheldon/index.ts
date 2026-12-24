import p5 from "p5"
import {
	type DelaunayPoint,
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	triangulatePoints,
} from "../../helpers/index.ts"

type Point3 = { x: number; y: number; z: number }

// Processing's P3D camera matches p5's default WEBGL camera, so the scene keeps the original's
// transforms with the 960 px original scaled to the short side of the canvas. WEBGL strokes do
// not scale with the scene, so stroke weights are scaled by hand.
type Point = DelaunayPoint
type Triangle = { a: Point; b: Point; c: Point }

const triangulate = (points: Point[]): Triangle[] =>
	triangulatePoints(points).map(([a, b, c]) => ({ a, b, c }))

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(255)

		const unit = p.min(p.width, p.height) / 960

		p.push()
		p.translate(0, p.height * 0.05, -100 * unit)
		p.rotateX(p.random(-0.1, 0.1))
		p.rotateY(p.random(-0.1, 0.1))
		p.rotateZ(p.random(-0.1, 0.1))
		p.scale(unit)

		const points: Point3[] = []
		const r = 960 * p.random(0.5, 0.7) * 0.7
		for (let i = 0; i < 200; i++) {
			const a1 = p.random(p.PI)
			const a2 = p.random(p.PI)
			const xx = p.cos(a1) * p.cos(a2) * r
			const yy = p.cos(a1) * p.sin(a2) * r
			const zz = p.sin(a1) * r

			let add = true
			for (const o of points) {
				if (p.dist(xx, yy, zz, o.x, o.y, o.z) < 30) {
					add = false
					break
				}
			}
			if (add) {
				points.push({ x: xx, y: yy, z: zz })
				p.stroke(withAlpha(rcol(), 240))
				p.strokeWeight(4 * p.random(0.2, 4) * unit)
				p.point(xx, yy, zz)

				p.push()
				p.translate(xx, yy, zz)
				p.noFill()
				p.strokeWeight(0.8 * unit)
				p.ellipse(0, 0, 12, 12)
				p.pop()
			}
		}
		p.strokeWeight(0.8 * unit)

		// The triangulation is 2D: it only uses x and y
		const depth = new Map<Point, number>()
		const flat: Point[] = points.map((q) => {
			const point = { x: q.x, y: q.y }
			depth.set(point, q.z)
			return point
		})
		const triangles = triangulate(flat)
		const z = (q: Point): number => depth.get(q) ?? 0

		p.stroke(0, 20)
		p.beginShape(p.TRIANGLES)
		for (const t of triangles) {
			for (const q of [t.a, t.b, t.c]) {
				const col = rcol()
				p.fill(withAlpha(col, p.random(30)))
				p.vertex(q.x, q.y)
			}
		}
		p.endShape()

		p.noStroke()
		p.beginShape(p.TRIANGLES)
		for (const t of triangles) {
			if (p.random(1) < 0.9) continue
			const col = rcol()
			p.fill(withAlpha(col, p.random(20) * p.random(1)))
			for (const q of [t.a, t.b, t.c]) {
				p.vertex(q.x, q.y, z(q) * 0.9)
			}
		}
		p.endShape()

		p.stroke(0, 4)
		for (const t of triangles) {
			for (const q of [t.a, t.b, t.c]) {
				p.line(q.x, q.y, z(q), q.x, q.y, 0)
			}
		}
		p.pop()
	}

	const withAlpha = (col: p5.Color, alpha: number): p5.Color => {
		const c = p.color(p.red(col), p.green(col), p.blue(col))
		c.setAlpha(alpha)
		return c
	}

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "sheldon",
	})
}

new p5(sketch)
