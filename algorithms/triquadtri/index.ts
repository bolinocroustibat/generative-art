import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Point = { x: number; y: number }
type Poly = Point[]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let polys: Poly[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// WEBGL interpolates the per-vertex fills the original uses
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const lerpPoint = (a: Point, b: Point, t: number): Point => ({
		x: a.x + (b.x - a.x) * t,
		y: a.y + (b.y - a.y) * t,
	})

	// Replaces polys[index] with its subdivision, appended at the end
	const sub = (index: number): void => {
		const vertexs = polys[index]
		if (vertexs.length === 4) {
			const cen: Point = { x: 0, y: 0 }
			for (const v of vertexs) {
				cen.x += v.x / 4
				cen.y += v.y / 4
			}
			const rnd = p.floor(p.random(3))
			if (rnd === 0) {
				for (let i = 0; i < 4; i++) {
					const p1 = vertexs[i % 4]
					const p2 = vertexs[(i + 1) % 4]
					const p3 = vertexs[(i + 2) % 4]
					polys.push([lerpPoint(p1, p2, 0.5), p2, lerpPoint(p3, p2, 0.5), cen])
				}
			} else if (rnd === 1) {
				for (let i = 0; i < 4; i++) {
					polys.push([vertexs[i % 4], vertexs[(i + 1) % 4], cen])
				}
			} else {
				for (let i = 0; i < 4; i++) {
					const p1 = vertexs[i % 4]
					const p2 = vertexs[(i + 1) % 4]
					const p3 = vertexs[(i + 2) % 4]
					polys.push([lerpPoint(p1, p2, 0.5), lerpPoint(p3, p2, 0.5), p2])
				}
				const inner: Poly = []
				for (let i = 0; i < 4; i++) {
					inner.push(lerpPoint(vertexs[i % 4], vertexs[(i + 1) % 4], 0.5))
				}
				polys.push(inner)
			}
			polys.splice(index, 1)
		} else if (vertexs.length === 3) {
			const [p1, p2, p3] = vertexs
			const ce = lerpPoint(p1, p2, 0.5)
			const m1 = lerpPoint(p3, p1, 0.5)
			const m2 = lerpPoint(p3, p2, 0.5)
			polys.push([m1, ce, m2, p3])
			polys.push([ce, p1, m1])
			polys.push([ce, p2, m2])
			polys.splice(index, 1)
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(0)

		polys = [
			[
				{ x: 0, y: 0 },
				{ x: p.width, y: 0 },
				{ x: p.width, y: p.height },
				{ x: 0, y: p.height },
			],
		]

		const minr = p.random(1)
		const cc = p.floor(p.random(10000 * p.random(1)))
		for (let i = 0; i < cc; i++) {
			const ind = p.floor(p.random(polys.length * p.random(minr, 1)))
			sub(ind)
		}

		const black = p.color(0)
		const white = p.color(255)
		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		p.noStroke()
		// One batch of triangles: every polygon is convex, so a fan from its first vertex works
		p.beginShape(p.TRIANGLES)
		for (const poly of polys) {
			rcol() // the original sets a fill here that the per-vertex fills replace
			const col = rcol()
			const fills = poly.map((): p5.Color => {
				const com = p.random(1) < 0.5 ? black : white
				return p.lerpColor(col, com, p.random(0.2))
			})
			for (let i = 1; i < poly.length - 1; i++) {
				for (const k of [0, i, i + 1]) {
					p.fill(fills[k])
					p.vertex(poly[k].x, poly[k].y)
				}
			}
		}
		p.endShape()
		p.pop()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "triquadtri",
	})
}

new p5(sketch)
