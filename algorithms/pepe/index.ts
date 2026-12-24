import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
	triangulate,
} from "../../helpers/index.ts"

type Point = { x: number; y: number; z: number }

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SPACE = 960

const sketch = (p: p5) => {
	let seed: number

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.blendMode(p.BLEND)
		p.background(0)
		p.blendMode(p.ADD)

		const k = p.max(p.width, p.height) / SPACE
		p.push()
		p.translate(-SPACE * k * 0.5, -SPACE * k * 0.5)
		p.scale(k)

		// A few wide anchors, then dense clouds of points around the first ten
		const points: Point[] = []
		for (let i = 0; i < 50; i++) {
			const x = SPACE * p.random(-1, 2)
			const y = SPACE * p.random(-1, 2)
			const s = SPACE * p.random(0.1)
			points.push({ x, y, z: s })
		}
		for (let i = 0; i < 10; i++) {
			for (let j = 0; j < 400; j++) {
				const pt = points[i]
				const ang = p.random(p.TWO_PI)
				const dis = pt.z * p.random(p.random(1), p.random(1, p.random(30)))
				points.push({
					x: pt.x + Math.cos(ang) * dis,
					y: pt.y + Math.sin(ang) * dis,
					z: pt.z * 0.05,
				})
			}
		}

		const tris = triangulate(points)
		p.stroke(255, 4)
		p.strokeWeight(1 / k)
		p.beginShape(p.TRIANGLES)
		for (const [a, b, c] of tris) {
			const val = p.floor(p.random(3))
			p.fill(255, val === 0 ? p.random(80) : 0)
			p.vertex(points[a].x, points[a].y)
			p.fill(255, val === 1 ? p.random(80) : 0)
			p.vertex(points[b].x, points[b].y)
			p.fill(255, val === 2 ? p.random(120) : 0)
			p.vertex(points[c].x, points[c].y)
		}
		p.endShape()

		// A sparse scattering of solid pink triangles
		p.noStroke()
		p.fill(255, 60, 140)
		p.beginShape(p.TRIANGLES)
		for (const [a, b, c] of tris) {
			if (p.random(1) > 0.03) continue
			p.random(3)
			p.vertex(points[a].x, points[a].y)
			p.vertex(points[b].x, points[b].y)
			p.vertex(points[c].x, points[c].y)
		}
		p.endShape()
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "pepe",
	})
}

new p5(sketch)
