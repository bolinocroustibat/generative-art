import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
	triangulatePoints,
} from "../../helpers/index.ts"
import {
	gradientColor,
	paletteToRgb,
	type Rgb,
} from "../../helpers/paletteGradient.ts"

// Drawn in a 960 x 960 space, scaled to the canvas height
const SPACE = 960

type Disc = { x: number; y: number; z: number }
type Vec3 = { x: number; y: number; z: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[]

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)

		colors = paletteToRgb(p, await getColorPalette())
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): Rgb => colors[p.floor(p.random(colors.length))]

	const lerp3 = (a: Vec3, b: Vec3, t: number): [number, number, number] => [
		a.x + (b.x - a.x) * t,
		a.y + (b.y - a.y) * t,
		a.z + (b.z - a.z) * t,
	]

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const time = (Date.now() % 10000000) * 0.0001

		p.resetMatrix()
		p.blendMode(p.BLEND)
		p.background(0)
		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)
		p.blendMode(p.ADD)
		p.scale(p.height / SPACE)
		p.translate(0, 0, -200)

		// Non-overlapping discs placed by noise; z holds the radius
		const points: Disc[] = []
		const det = p.random(0.0016)
		for (let i = 0; i < 120000; i++) {
			const x = simplexNoise(i * det, time * det, i) * SPACE * 0.8
			const y = simplexNoise(time * det, i, i * det) * SPACE * 0.8
			const s = p.random(500) * p.random(0.5, 1)
			let add = true
			for (const o of points) {
				if (Math.hypot(o.x - x, o.y - y) < (o.z + s) * 0.6) {
					add = false
					break
				}
			}
			if (add) points.push({ x, y, z: s })
		}

		// Each disc becomes a stack of shrinking translucent discs rising toward the viewer
		p.noStroke()
		const lifted: Vec3[] = []
		for (const o of points) {
			const s = o.z * 1.2
			const cc = Math.trunc(s / 5)
			const dd = s / cc
			const c1 = rcol()
			const c2 = rcol()
			for (let j = 0; j < cc; j++) {
				const amp = ((cc - j) / cc) ** 2
				const c = j % 2 === 0 ? c1 : c2
				p.push()
				p.translate(0, 0, j * dd)
				p.fill(c[0], c[1], c[2], 20)
				p.ellipse(o.x, o.y, s * amp, s * amp)
				p.pop()
			}
			lifted.push({ x: o.x, y: o.y, z: s })
		}

		const tris = triangulatePoints(lifted)
		const detCol = p.random(0.0005, 0.002)
		p.beginShape(p.TRIANGLES)
		for (const [a, b, c] of tris) {
			if (p.random(1) > 0.6) continue
			const cx = (a.x + b.x + c.x) / 3
			const cy = (a.y + b.y + c.y) / 3
			const edge = rcol()
			p.stroke(edge[0], edge[1], edge[2])
			const col = gradientColor(
				colors,
				p.noise(cx * detCol, cy * detCol) * 10,
				0.6,
			)
			p.fill(col[0], col[1], col[2], 140)
			p.vertex(a.x, a.y, a.z)
			p.fill(col[0], col[1], col[2], p.random(180, 255))
			p.vertex(b.x, b.y, b.z)
			p.fill(0, p.random(180, 255))
			p.vertex(c.x, c.y, c.z)
		}
		p.endShape()

		// Gradient bands sweeping each triangle from two of its edges toward the third corner
		const sub = 24
		p.noStroke()
		p.beginShape(p.QUADS)
		for (const [a, b, c] of tris) {
			let col = rcol()
			for (let j = 0; j < sub; j++) {
				const v1 = j / sub
				const v2 = (j + 1) / sub
				p.fill(col[0], col[1], col[2], 0)
				p.vertex(...lerp3(a, c, v1))
				p.vertex(...lerp3(b, c, v1))
				p.fill(col[0], col[1], col[2], 60)
				p.vertex(...lerp3(b, c, v2))
				p.vertex(...lerp3(a, c, v2))
			}
			col = rcol()
			for (let j = 0; j < sub; j++) {
				const v1 = j / sub
				const v2 = (j + 1) / sub
				p.fill(col[0], col[1], col[2], 20)
				p.vertex(...lerp3(a, b, v1))
				p.vertex(...lerp3(c, b, v1))
				p.fill(col[0], col[1], col[2], 0)
				p.vertex(...lerp3(c, b, v2))
				p.vertex(...lerp3(a, b, v2))
			}
		}
		p.endShape()
		p.blendMode(p.BLEND)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		customHandlers: {
			c: () => {
				p.blendMode(p.BLEND)
				p.background(0)
			},
		},
		algorithmName: "papalon",
	})
}

new p5(sketch)
