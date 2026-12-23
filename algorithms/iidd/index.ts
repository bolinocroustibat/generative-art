import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Vertex = [number, number, number]

// Cuboctahedron faces on the unit cube: 8 corner triangles, then 6 squares
const TRIANGLES: Vertex[][] = [
	[
		[-1, 0, -1],
		[0, -1, -1],
		[-1, -1, 0],
	],
	[
		[-1, 0, -1],
		[0, 1, -1],
		[-1, 1, 0],
	],
	[
		[1, 0, -1],
		[0, 1, -1],
		[1, 1, 0],
	],
	[
		[1, 0, -1],
		[0, -1, -1],
		[1, -1, 0],
	],
	[
		[-1, 0, 1],
		[0, -1, 1],
		[-1, -1, 0],
	],
	[
		[-1, 0, 1],
		[0, 1, 1],
		[-1, 1, 0],
	],
	[
		[1, 0, 1],
		[0, 1, 1],
		[1, 1, 0],
	],
	[
		[1, 0, 1],
		[0, -1, 1],
		[1, -1, 0],
	],
]

const SQUARES: Vertex[][] = [
	[
		[-1, 0, -1],
		[0, -1, -1],
		[1, 0, -1],
		[0, 1, -1],
	],
	[
		[-1, 0, 1],
		[0, -1, 1],
		[1, 0, 1],
		[0, 1, 1],
	],
	[
		[-1, -1, 0],
		[0, -1, -1],
		[1, -1, 0],
		[0, -1, 1],
	],
	[
		[-1, 1, 0],
		[0, 1, -1],
		[1, 1, 0],
		[0, 1, 1],
	],
	[
		[-1, -1, 0],
		[-1, 0, -1],
		[-1, 1, 0],
		[-1, 0, 1],
	],
	[
		[1, -1, 0],
		[1, 0, -1],
		[1, 1, 0],
		[1, 0, 1],
	],
]

// Animated like the original: the canvas is never cleared, so the solids leave trails
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ready = false

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.smooth()
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		p.background(204)
		ready = true
	}

	p.draw = (): void => {
		if (!ready) return
		generate()
	}

	const generate = (): void => {
		let time = p.millis() * 0.001
		time += p.cos(time) * 0.5
		p.randomSeed(seed)

		// Processing sketch was 960 px wide
		const unit = p.height / 960
		p.rotateZ(-p.HALF_PI * 0.5 + time)

		p.strokeWeight(1)
		p.stroke(0, 20)
		for (let i = 0; i < 100; i++) {
			p.push()
			p.rotateX(time * p.random(-1, 1))
			p.rotateY(time * p.random(-1, 1))
			p.rotateZ(time * p.random(-1, 1))
			p.translate(
				p.random(-p.width, p.width),
				p.random(-p.width, p.width),
				p.random(-p.width, p.width),
			)
			const min = p.random(40)
			const max = p.random(120)
			shape1(p.map(p.cos(time * p.random(0.6)), -1, 1, min, max) * unit)
			p.pop()
		}
	}

	const shape1 = (s: number): void => {
		const r = s * 0.5
		p.fill(rcol())
		for (const face of TRIANGLES) polygon(face, r)
		p.fill(rcol())
		for (const face of SQUARES) polygon(face, r)
	}

	const polygon = (face: Vertex[], r: number): void => {
		p.beginShape()
		for (const v of face) p.vertex(v[0] * r, v[1] * r, v[2] * r)
		p.endShape(p.CLOSE)
	}

	const rcol = (): p5.Color => {
		return p.color(colors[p.floor(p.random(colors.length))])
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
		},
		algorithmName: "iidd",
	})
}

new p5(sketch)
