import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 920 x 920
const DESIGN_SIZE = 920

type RGB = [number, number, number]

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

	// Palette lerp without p5.Color objects: tens of thousands of vertices per image
	const getColor = (v: number): RGB => {
		const value = Math.abs(v) % palette.length
		const c1 = palette[Math.floor(value) % palette.length]
		const c2 = palette[Math.floor(value + 1) % palette.length]
		const t = value % 1
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)
		p.push()
		// Processing coordinates: top-left origin
		p.translate(-p.width / 2, -p.height / 2)
		const unit = p.min(p.width, p.height) / DESIGN_SIZE
		p.scale(unit)
		const width = p.width / unit
		const height = p.height / unit

		p.noStroke()
		p.beginShape(p.TRIANGLES)
		for (let i = 0; i < 20; i++) {
			const x = p.random(width)
			const y = p.random(height)
			const s = p.random(0.1, 0.8) * DESIGN_SIZE * p.random(0.1, 1)
			// The original picks a fill here that cir() overrides; keep the draw for the same sequence
			p.random(colors.length)
			cir(x, y, s)
		}
		p.endShape()
		p.pop()
	}

	type Vertex = [number, number]

	const quad = (
		a: Vertex,
		b: Vertex,
		c: Vertex,
		d: Vertex,
		fills: [number, number, number, number][],
	): void => {
		const corners = [a, b, c, a, c, d]
		const order = [0, 1, 2, 0, 2, 3]
		for (let k = 0; k < 6; k++) {
			const f = fills[order[k]]
			p.fill(f[0], f[1], f[2], f[3])
			p.vertex(corners[k][0], corners[k][1], 0)
		}
	}

	// A disc of 32 rings x 32 sectors; each ring turns a little more, so the sectors twist into a spiral
	const cir = (x: number, y: number, s: number): void => {
		const div = 32
		const sub = 32
		const da = p.TWO_PI / sub
		const da2 = (p.TWO_PI / sub) * p.random(0.2)
		const dc = (p.floor(p.random(1, 10)) * colors.length) / sub
		const dc2 = p.random(colors.length) * p.random(0.4)
		for (let j = 0; j < div; j++) {
			const des1 = da2 * j
			const des2 = da2 * (j + 1)
			for (let i = 0; i < sub; i++) {
				const a1 = da * i
				const a2 = da * (i + 1)
				const d1 = p.map(j, 0, div, 0, s)
				const d2 = p.map(j + 1, 0, div, 0, s)

				const v1: Vertex = [
					x + p.cos(a1 + des1) * d1,
					y + p.sin(a1 + des1) * d1,
				]
				const v2: Vertex = [
					x + p.cos(a1 + des2) * d2,
					y + p.sin(a1 + des2) * d2,
				]
				const v3: Vertex = [
					x + p.cos(a2 + des2) * d2,
					y + p.sin(a2 + des2) * d2,
				]
				const v4: Vertex = [
					x + p.cos(a2 + des1) * d1,
					y + p.sin(a2 + des1) * d1,
				]

				const [r, g, b] = getColor(dc * i + dc2 * j)
				quad(v1, v2, v3, v4, [
					[r, g, b, 255],
					[r, g, b, 255],
					[r, g, b, 255],
					[r, g, b, 255],
				])
				// A shadow that darkens toward the sector's trailing edge
				quad(v1, v2, v3, v4, [
					[0, 0, 0, 0],
					[0, 0, 0, 0],
					[0, 0, 0, 16],
					[0, 0, 0, 30],
				])
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "spiral_twist",
	})
}

new p5(sketch)
