import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
	type TriangleIndices,
	triangulate,
} from "../../helpers/index.ts"
import { paletteRgb, type Rgb, toRgb } from "../../helpers/rgbPalette.ts"

// Moving version of nabta: the same Delaunay mesh, whose corner colors flow as the noise
// coordinates of the color field follow a circle. At time 0 it is the still's picture; it loops.

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SIZE = 960
// Radius of the noise circle, in noise units
const FLOW = 0.15

type Point = { x: number; y: number; s: number }

const sketch = (p: p5) => {
	let seed: number
	let rgb: Rgb[] = []
	let points: Point[] = []
	let triangles: TriangleIndices[] = []
	let corner: Rgb[] = []
	let det = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		rgb = toRgb(p, await getColorPalette())
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		// Points packed toward the top left corner, snapped to power-of-two grids
		const detSize = p.random(0.008)
		points = []
		for (let i = 0; i < 10000; i++) {
			let x = p.random(SIZE) * p.random(1)
			let y = p.random(SIZE) * p.random(1)
			const s = p.noise(x * detSize, y * detSize) * 2
			const g = 2 ** Math.trunc(p.random(1, 5))
			x -= x % g
			y -= y % g
			let add = true
			for (const other of points) {
				if (p.dist(x, y, other.x - 10, other.y - 10) < 40 * s) {
					add = false
					break
				}
			}
			if (add) points.push({ x: x + 10, y: y + 10, s })
		}

		// Delaunay mesh with colors blended between its corners
		det = p.random(0.01)
		triangles = triangulate(points)
		corner = points.map((): Rgb => [0, 0, 0])
	}

	p.draw = (): void => {
		const phase = loopPhase(p)
		const dx = FLOW * Math.sin(phase)
		const dz = FLOW * (1 - Math.cos(phase))
		for (let i = 0; i < points.length; i++) {
			const v = points[i]
			corner[i] = paletteRgb(
				rgb,
				p.noise(v.x * det + dx, v.y * det, dz) * 6,
				0.4,
			)
		}

		p.background(0)
		p.resetMatrix()
		const unit = Math.max(p.width, p.height) / SIZE
		p.scale(unit)
		p.translate(-SIZE / 2, -SIZE / 2)
		p.noStroke()
		p.beginShape(p.TRIANGLES)
		for (const tri of triangles) {
			for (const i of tri) {
				const c = corner[i]
				p.fill(c[0], c[1], c[2])
				p.vertex(points[i].x, points[i].y)
			}
		}
		p.endShape()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "nabta_motion",
	})
}

new p5(sketch)
