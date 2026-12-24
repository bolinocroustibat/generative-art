import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Planet = { x: number; y: number; r: number }
type Point = { x: number; y: number }
type Segment = { p1: Point; p2: Point }

// WEBGL only for the per-vertex colors of the triangles; the drawing keeps
// Processing's top-left origin through a translation.
const sketch = (p: p5) => {
	let seed: number
	let palette: Rgb[] = []
	let colors: Rgb[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		const gl = p.drawingContext
		if (gl instanceof WebGL2RenderingContext) gl.disable(gl.DEPTH_TEST)
		const hexes = await getColorPalette()
		palette = hexes.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	// Processing's colorMode(HSB) has a hue range of 255: (hue + hr) % 360 is clamped to 255
	const rotateHue = (c: Rgb, hr: number): Rgb => {
		const r = c[0] / 255
		const g = c[1] / 255
		const b = c[2] / 255
		const max = Math.max(r, g, b)
		const min = Math.min(r, g, b)
		const delta = max - min
		let h = 0
		if (delta > 0) {
			if (max === r) h = ((g - b) / delta + 6) % 6
			else if (max === g) h = (b - r) / delta + 2
			else h = (r - g) / delta + 4
		}
		const s = max === 0 ? 0 : delta / max
		const hue = Math.min(((h / 6) * 255 + hr) % 360, 255) / 255
		const v = max
		const i = Math.floor(hue * 6)
		const f = hue * 6 - i
		const pp = v * (1 - s)
		const q = v * (1 - f * s)
		const t = v * (1 - (1 - f) * s)
		const rgb: [number, number, number][] = [
			[v, t, pp],
			[q, v, pp],
			[pp, v, t],
			[pp, q, v],
			[t, pp, v],
			[v, pp, q],
		]
		const [rr, gg, bb] = rgb[i % 6]
		return [rr * 255, gg * 255, bb * 255]
	}

	const rcol = (): Rgb => colors[p.floor(p.random(colors.length))]

	const intersect = (l1: Segment, l2: Segment): Point | null => {
		const { x: x1, y: y1 } = l1.p1
		const { x: x2, y: y2 } = l1.p2
		const { x: x3, y: y3 } = l2.p1
		const { x: x4, y: y4 } = l2.p2
		const a1 = y2 - y1
		const b1 = x1 - x2
		const c1 = a1 * x1 + b1 * y1
		const a2 = y4 - y3
		const b2 = x3 - x4
		const c2 = a2 * x3 + b2 * y3
		const det = a1 * b2 - a2 * b1
		if (det === 0) return null
		const x = (b2 * c1 - b1 * c2) / det
		const y = (a1 * c2 - a2 * c1) / det
		if (
			x > Math.min(x1, x2) &&
			x < Math.max(x1, x2) &&
			x > Math.min(x3, x4) &&
			x < Math.max(x3, x4) &&
			y > Math.min(y1, y2) &&
			y < Math.max(y1, y2) &&
			y > Math.min(y3, y4) &&
			y < Math.max(y3, y4)
		) {
			return { x, y }
		}
		return null
	}

	const generate = (): void => {
		// Like the original, the hue rotation is drawn before the seed is set
		const hr = p.random(360)
		colors = palette.map((c) => rotateHue(c, hr))

		p.randomSeed(seed)
		p.noiseSeed(seed)

		// The Processing sketch was 960 x 960 with a 40 px grid
		const size = p.min(p.width, p.height)
		const grid = size / 24

		p.resetMatrix()
		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		p.background(252)
		p.strokeWeight(1)

		p.stroke(0, 4)
		p.beginShape(p.LINES)
		for (let y = 0; y < p.height; y += grid) {
			p.vertex(0, y)
			p.vertex(p.width, y)
		}
		for (let x = 0; x < p.width; x += grid) {
			p.vertex(x, 0)
			p.vertex(x, p.height)
		}
		p.endShape()

		p.stroke(0, 30)
		for (let y = 0; y < p.height; y += grid) {
			for (let x = 0; x < p.width; x += grid) p.point(x + 0.5, y + 0.5)
		}

		const planets: Planet[] = []
		for (let i = 0; i < 10; i++) {
			let x = p.random(p.width)
			let y = p.random(p.height)
			x -= x % grid
			y -= y % grid
			const s = size * p.random(0.04, 0.7)
			let add = true
			for (const q of planets) {
				if (p.dist(x, y, q.x, q.y) < (s + q.r) * 0.5) {
					add = false
					break
				}
			}
			if (add) planets.push({ x, y, r: s })
		}

		// Rays from each planet
		const lines: Segment[] = []
		const diag = p.dist(0, 0, p.width, p.height)
		for (const pl of planets) {
			const cc = p.floor(p.random(3, 20))
			const da = p.TWO_PI / cc
			const a = p.random(p.TWO_PI)
			for (let j = 0; j < cc; j++) {
				lines.push({
					p1: { x: pl.x, y: pl.y },
					p2: {
						x: pl.x + Math.cos(a + da * j) * diag,
						y: pl.y + Math.sin(a + da * j) * diag,
					},
				})
			}
		}

		const inters: Point[] = []
		for (let j = 0; j < lines.length; j++) {
			for (let i = 0; i < lines.length; i++) {
				if (i === j) continue
				const hit = intersect(lines[j], lines[i])
				if (hit) inters.push(hit)
			}
		}

		// Translucent triangles between random crossings, one color per vertex
		if (inters.length > 0) {
			const pick = (): Point => inters[p.floor(p.random(inters.length))]
			p.noStroke()
			p.beginShape(p.TRIANGLES)
			for (let i = 0; i < inters.length * 0.5; i++) {
				const p1 = pick()
				const p2 = pick()
				const p3 = pick()
				for (const v of [p1, p2, p3]) {
					const c = rcol()
					p.fill(c[0], c[1], c[2], p.random(80) * p.random(1))
					p.vertex(v.x, v.y)
				}
			}
			p.endShape()

			p.noFill()
			p.stroke(0, 12)
			p.beginShape(p.LINES)
			for (let i = 0; i < inters.length; i++) {
				const p1 = pick()
				const p2 = pick()
				p.vertex(p1.x, p1.y)
				p.vertex(p2.x, p2.y)
			}
			p.endShape()
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "plasma008",
	})
}

new p5(sketch)
