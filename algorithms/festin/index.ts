import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	triangulate,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled and centered on the canvas.
const SPACE = 960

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

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(3)

		const k = p.min(p.width, p.height) / SPACE
		p.push()
		p.scale(k)
		p.translate(-SPACE / 2, -SPACE / 2)

		// Points snapped to a 40 x 5 grid
		const points: Point[] = []
		for (let i = 0; i < 120; i++) {
			let x = p.random(SPACE)
			let y = p.random(SPACE)
			x -= x % 40
			y -= y % 5
			let add = true
			for (const o of points) {
				if (p.dist(x, y, o.x, o.y) < 10) {
					add = false
					break
				}
			}
			if (add) points.push({ x, y })
		}
		const triangles = triangulate(points).map(([a, b, c]) => [
			points[a],
			points[b],
			points[c],
		])

		p.noStroke()
		for (const [a, b, c] of triangles) {
			const cx = (a.x + b.x + c.x) / 3
			const cy = (a.y + b.y + c.y) / 3
			p.fill(rcol())
			p.ellipse(cx, cy, 4, 4)
			p.fill(0)
			p.ellipse(cx, cy, 2, 2)
		}

		// Faint gray triangles with dark edges
		p.stroke(0, 40)
		for (const [a, b, c] of triangles) {
			p.fill(p.random(255), p.random(40))
			p.triangle(a.x, a.y, b.x, b.y, c.x, c.y)
		}

		// A few triangles fading to white at one corner
		p.noStroke()
		p.beginShape(p.TRIANGLES)
		for (const [a, b, c] of triangles) {
			if (p.random(1) > 0.12) continue
			const col = rcol()
			p.fill(col)
			p.vertex(a.x, a.y)
			p.vertex(b.x, b.y)
			p.fill(p.lerpColor(col, p.color(255), 0.5))
			p.vertex(c.x, c.y)
		}
		p.endShape()

		// Rare triangles echoed thirty times, alternating black and white
		p.beginShape(p.TRIANGLES)
		for (const [a, b, c] of triangles) {
			if (p.random(1) > 0.04) continue
			const dx = p.random(-8, 8) * 0.4
			const dy = p.random(-8, 8) * 0.4
			for (let j = 0; j < 30; j++) {
				p.fill(j % 2 === 0 ? 0 : 250)
				p.vertex(a.x + dx * j, a.y + dy * j)
				p.vertex(b.x + dx * j, b.y + dy * j)
				p.vertex(c.x + dx * j, c.y + dy * j)
			}
		}
		p.endShape()

		for (const pt of points) {
			p.fill(rcol())
			p.ellipse(pt.x, pt.y, 3, 3)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "festin",
	})
}

new p5(sketch)
