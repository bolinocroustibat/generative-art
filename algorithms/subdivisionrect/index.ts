import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Point = [number, number]
type Rgb = [number, number, number]

// A quad split again and again into four around a random inner point, added up in ADD mode
const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		const colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.blendMode(p.BLEND)
		p.background(0)

		const bb = 4 * (p.min(p.width, p.height) / 960)
		const quads: Point[][] = [
			[
				[bb, bb],
				[p.width - bb, bb],
				[p.width - bb, p.height - bb],
				[bb, p.height - bb],
			],
		]

		const des = p.random(0.4) * p.random(0.5, 1)
		const cc = p.floor(p.random(100, 5000))
		for (let i = 0; i < cc; i++) {
			const ind = p.floor(p.random(quads.length * p.random(1)))
			const q = quads[ind]
			const [x, y] = randQuad(q, des)

			// Corners and edge midpoints, in order around the quad
			const ring: Point[] = []
			for (let j = 0; j < 4; j++) {
				const a = q[j]
				const b = q[(j + 1) % 4]
				ring.push(a, [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5])
			}
			for (let j = 0; j < 4; j++) {
				const points: Point[] = [[x, y]]
				for (let k = 1; k < 4; k++) points.push(ring[(k + j * 2) % 8])
				quads.push(points)
			}
			quads.splice(ind, 1)
		}

		p.blendMode(p.ADD)
		p.stroke(0)
		for (const q of quads) {
			const [r, g, b] = getColor(p.random(rgbColors.length))
			p.fill(r, g, b, p.random(100, 200))
			// Drawn twice, as in the original
			showQuad(q)
			showQuad(q)
		}
		p.blendMode(p.BLEND)
	}

	const showQuad = (q: Point[]): void => {
		p.beginShape()
		for (const [x, y] of q) p.vertex(x, y)
		p.endShape(p.CLOSE)
	}

	// A random point inside the quad, kept des away from its edges
	const randQuad = (q: Point[], des: number): Point => {
		const [a, b, c, d] = q
		const s = p.random(des, 1 - des)
		const e: Point = [a[0] * s + b[0] * (1 - s), a[1] * s + b[1] * (1 - s)]
		const f: Point = [c[0] * s + d[0] * (1 - s), c[1] * s + d[1] * (1 - s)]
		const t = p.random(des, 1 - des)
		return [e[0] * t + f[0] * (1 - t), e[1] * t + f[1] * (1 - t)]
	}

	// Palette color at a fractional position, blending neighbors
	const getColor = (value: number): Rgb => {
		const n = rgbColors.length
		const v = value % n
		const c1 = rgbColors[Math.floor(v) % n]
		const c2 = rgbColors[Math.floor(v + 1) % n]
		const t = v % 1
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "subdivisionrect",
	})
}

new p5(sketch)
