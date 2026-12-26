import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	triangulatePoints,
} from "../../helpers/index.ts"

type Rect = { x: number; y: number; w: number; h: number }
type Vec = [number, number, number]

// Drawn in a 960 x 960 space, scaled to the canvas
const SPACE = 960
const ZOOM = 2.2

const sketch = (p: p5) => {
	let seed: number
	// Palette: the two ends of the floor's gradient
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		seed = p.floor(p.random(999999))
		colors = await getColorPalette()
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		generate()
	}

	const lerp3 = (a: Vec, b: Vec, t: number): Vec => [
		a[0] + (b[0] - a[0]) * t,
		a[1] + (b[1] - a[1]) * t,
		a[2] + (b[2] - a[2]) * t,
	]

	// A grid of dots across a wall quad
	const windows = (
		p1: Vec,
		p2: Vec,
		p3: Vec,
		p4: Vec,
		sub1: number,
		sub2: number,
	): void => {
		for (let j = 0; j < sub2; j++) {
			const m1 = (j + 0.5) / sub2
			const a1 = lerp3(p1, p2, m1)
			const a2 = lerp3(p4, p3, m1)
			for (let i = 0; i < sub1; i++) {
				const pt = lerp3(a1, a2, (i + 0.5) / sub1)
				p.vertex(pt[0], pt[1], pt[2])
			}
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(0)

		const unit = p.min(p.width, p.height) / SPACE
		p.ortho(
			-p.width / 2,
			p.width / 2,
			-p.height / 2,
			p.height / 2,
			-10000,
			10000,
		)
		p.ambientLight(120)
		p.directionalLight(10, 20, 30, 0, -0.5, -1)
		p.directionalLight(180, 160, 160, -0.8, 0.5, -1)

		p.push()
		p.scale(unit)
		p.rotateX(p.PI * 0.25 + p.random(-0.3, 0.2))
		p.rotateZ(p.PI * (0.25 + p.random(0.5)))
		p.scale(ZOOM)

		// Quad-tree split of the square, biased to the oldest cells
		const rects: Rect[] = [
			{ x: -SPACE * 0.5, y: -SPACE * 0.5, w: SPACE, h: SPACE },
		]
		for (let i = 0; i < 100; i++) {
			const r = rects[p.floor(p.random(rects.length * 0.5))]
			const mw = r.w * 0.5
			const mh = r.h * 0.5
			rects.push({ x: r.x, y: r.y, w: mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y, w: r.w - mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y + mh, w: r.w - mw, h: r.h - mh })
			rects.push({ x: r.x, y: r.y + mh, w: mw, h: r.h - mh })
			rects.splice(rects.indexOf(r), 1)
		}

		const centers = rects.map((r) => ({
			x: r.x + r.w * 0.5,
			y: r.y + r.h * 0.5,
		}))
		const triangles = triangulatePoints(centers)

		// Stroke widths follow the zoom
		const weight = (w: number): number => w * ZOOM * unit

		// Wireframe prisms over some triangles, with dots on two walls
		const edges: Vec[] = []
		const dots: Vec[][] = []
		for (const [a, b, c] of triangles) {
			if (p.random(1) < 0.4) continue
			const h = p.random(200) * p.random(1)
			const top: Vec[] = [
				[a.x, a.y, h],
				[b.x, b.y, h],
				[c.x, c.y, h],
			]
			const bottom: Vec[] = [
				[a.x, a.y, 0],
				[b.x, b.y, 0],
				[c.x, c.y, 0],
			]
			for (let k = 0; k < 3; k++) {
				const n = (k + 1) % 3
				edges.push(top[k], top[n], bottom[k], bottom[n], top[k], bottom[k])
			}
			dots.push([top[0], top[1], bottom[1], bottom[0]])
			dots.push([top[2], top[1], bottom[1], bottom[2]])
		}

		// Fills first, then lines and dots on top
		p.stroke(0, 20)
		p.strokeWeight(weight(0.6))
		// Floor in a gradient between the first two colors
		const pink = p.color(colors[0])
		const light = p.color(colors[1 % colors.length])
		p.beginShape(p.TRIANGLES)
		for (const [a, b, c] of triangles) {
			if (p.random(1) < 0.2) continue
			p.normal(0, 0, 1)
			p.fill(p.lerpColor(pink, light, p.random(1)))
			p.vertex(a.x, a.y, 0)
			p.fill(p.lerpColor(pink, light, p.random(1)))
			p.vertex(b.x, b.y, 0)
			p.vertex(c.x, c.y, 0)
		}
		p.endShape()

		p.noFill()
		p.beginShape(p.LINES)
		for (const v of edges) p.vertex(v[0], v[1], v[2])
		p.endShape()

		p.beginShape(p.POINTS)
		for (const [q1, q2, q3, q4] of dots) windows(q1, q2, q3, q4, 20, 20)
		p.endShape()
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "ciscis",
	})
}

new p5(sketch)
