import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 x 960
const DESIGN_SIZE = 960

type RGB = [number, number, number]
type Tri = [number, number, number, number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let palette: RGB[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		palette = colors.map((hex) => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (v: number): RGB => {
		const value = v % palette.length
		const c1 = palette[Math.floor(value) % palette.length]
		const c2 = palette[Math.floor(value + 1) % palette.length]
		const t = value % 1
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	const triangleFrom = (x: number, y: number, s: number, a: number): Tri => {
		const da = p.TWO_PI / 3
		const r = s * 0.5
		return [
			x + p.cos(a) * r,
			y + p.sin(a) * r,
			x + p.cos(a + da) * r,
			y + p.sin(a + da) * r,
			x + p.cos(a + da * 2) * r,
			y + p.sin(a + da * 2) * r,
		]
	}

	// Puts first the vertex closest to the other two (the apex of the widest angle)
	const deorder = (t: Tri): Tri => {
		const [x1, y1, x2, y2, x3, y3] = t
		const d1 = p.dist(x1, y1, x2, y2) + p.dist(x1, y1, x3, y3)
		const d2 = p.dist(x2, y2, x1, y1) + p.dist(x2, y2, x3, y3)
		const d3 = p.dist(x3, y3, x1, y1) + p.dist(x3, y3, x2, y2)
		if (d2 <= d1 && d2 <= d3) return [x2, y2, x1, y1, x3, y3]
		if (d3 <= d1 && d3 <= d2) return [x3, y3, x2, y2, x1, y1]
		return t
	}

	// Fans the triangle from its apex into cc slices of the opposite side
	const subdivide = (tri: Tri, cc: number): Tri[] => {
		const [x1, y1, x2, y2, x3, y3] = deorder(tri)
		const aux: Tri[] = []
		for (let i = 0; i < cc; i++) {
			aux.push([
				x1,
				y1,
				p.map(i, 0, cc, x2, x3),
				p.map(i, 0, cc, y2, y3),
				p.map(i + 1, 0, cc, x2, x3),
				p.map(i + 1, 0, cc, y2, y3),
			])
		}
		return aux
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const det = p.random(0.002)

		p.background(250)
		p.push()
		const unit = p.min(p.width, p.height) / DESIGN_SIZE
		p.scale(unit)
		p.rotate(p.random(p.TWO_PI))
		const span = p.max(p.width, p.height) / unit

		const tris: Tri[] = [
			triangleFrom(0, DESIGN_SIZE * 0.1, span * p.random(3, 3.6), p.PI * 1.5),
		]
		const sub = p.floor(p.random(20000) * p.random(1))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(tris.length))
			const nt = subdivide(tris[ind], p.floor(p.random(2, 5)))
			// Swap-remove: the original's ArrayList.remove is too slow at this count
			tris[ind] = tris[tris.length - 1]
			tris.pop()
			tris.push(...nt)
		}

		// Each vertex takes its color from noise, so the slivers blend into soft fields
		const vertexColor = (x: number, y: number): void => {
			const [r, g, b] = getColor(
				p.noise(x * det, y * det, 0) * palette.length * 2,
			)
			p.fill(r, g, b)
			p.vertex(x, y, 0)
		}
		p.noStroke()
		p.beginShape(p.TRIANGLES)
		for (const [x1, y1, x2, y2, x3, y3] of tris) {
			vertexColor(x1, y1)
			vertexColor(x2, y2)
			vertexColor(x3, y3)
		}
		p.endShape()
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "trissub",
	})
}

new p5(sketch)
