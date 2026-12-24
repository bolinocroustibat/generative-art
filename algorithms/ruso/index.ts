import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
	triangulatePoints,
} from "../../helpers/index.ts"

// Drawn in a 720 x 720 space, fitted to the canvas
const SPACE = 720

type Point = { x: number; y: number }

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

	const rcol = (alpha = 255): p5.Color => {
		const c = getRandomColor(p, colors)
		c.setAlpha(alpha)
		return c
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background("#131C26")
		p.push()
		p.scale(p.min(p.width, p.height) / SPACE)
		p.translate(-SPACE / 2, -SPACE / 2)
		const gl = p.drawingContext as WebGL2RenderingContext
		gl.disable(gl.DEPTH_TEST)
		p.rectMode(p.CENTER)
		p.noStroke()
		const w = SPACE
		const h = SPACE

		for (let i = 0; i < 2; i++) {
			const v = p.random(1)
			const x = p.random(w)
			const y = h * p.lerp(0.5, 1, v)
			const side = 50 * v
			p.fill(rcol())
			p.rect(x, y, side, side)

			// A cloud of points mirrored above the square, triangulated with random colors
			const y2 = p.lerp(h - y, h * 0.5, v * 0.8)
			const size = 450 * v
			rcol()
			rcol()
			rcol()
			const points: Point[] = []
			for (let k = 0; k < 40; k++) {
				const ang = p.random(p.TWO_PI)
				const dis = p.random(p.random(p.random(1)), 1) * 0.5
				points.push({
					x: x + p.cos(ang) * size * dis,
					y: y2 + p.sin(ang) * size * dis,
				})
			}

			const tris = triangulatePoints(points)
			const centers: Point[] = []
			let last = p.color(0)
			p.beginShape(p.TRIANGLES)
			for (const tri of tris) {
				for (const vert of tri) {
					last = rcol(p.random(200))
					p.fill(last)
					p.vertex(vert.x, vert.y)
				}
				centers.push({
					x: (tri[0].x + tri[1].x + tri[2].x) / 3,
					y: (tri[0].y + tri[1].y + tri[2].y) / 3,
				})
			}
			p.endShape()

			// Each point links to a center found by a greedy walk from the origin
			p.fill(last)
			for (const pt of points) {
				let min = 1000
				let o: Point = { x: 0, y: 0 }
				for (const a of centers) {
					const dis = p.dist(pt.x, pt.y, o.x, o.y)
					if (dis < min) {
						o = a
						min = dis
					}
				}
				p.stroke(0, 50)
				p.line(pt.x, pt.y, o.x, o.y)
				p.noStroke()
				p.ellipse(o.x, o.y, 5, 5)
			}
		}
		gl.enable(gl.DEPTH_TEST)
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "ruso",
	})
}

new p5(sketch)
