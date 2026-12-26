import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 920 x 920 space
const DESIGN_SIZE = 920

type RGB = [number, number, number]
type Vertex = [number, number]

type Disc = {
	x: number
	y: number
	geometry: p5.Geometry
	// The disc's colours repeat every 2π / symmetry, so that is all it turns in one loop
	symmetry: number
	direction: number
}

// Moving version of spiral_twist: the same twisted discs each spin on their centre, clockwise or
// counterclockwise, turning in one loop by the angle after which their colours repeat (a full turn
// at most). At time 0 it is the still's picture; it loops seamlessly.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let palette: RGB[] = []
	let discs: Disc[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		palette = colors.map((hex) => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		build()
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

	const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b))

	const build = (): void => {
		for (const disc of discs) p.freeGeometry(disc.geometry)
		discs = []
		p.randomSeed(seed)
		p.noiseSeed(seed)

		const unit = p.min(p.width, p.height) / DESIGN_SIZE
		const width = p.width / unit
		const height = p.height / unit

		for (let i = 0; i < 20; i++) {
			const x = p.random(width)
			const y = p.random(height)
			const s = p.random(0.1, 0.8) * DESIGN_SIZE * p.random(0.1, 1)
			// A fill the still draws and never uses; kept for the same sequence
			p.random(colors.length)
			let steps = 1
			const geometry = p.buildGeometry(() => {
				p.noStroke()
				p.beginShape(p.TRIANGLES)
				steps = cir(s)
				p.endShape()
			})
			discs.push({ x, y, geometry, symmetry: gcd(steps, 32), direction: 1 })
		}

		// Motion only, after every draw of the still
		for (const disc of discs) {
			disc.direction = p.random(1) < 0.5 ? -1 : 1
		}
	}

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

	// A disc of 32 rings x 32 sectors around the origin; each ring turns a little more, so the
	// sectors twist into a spiral. Returns how many palette steps the colour moves per 32 sectors.
	const cir = (s: number): number => {
		const div = 32
		const sub = 32
		const da = p.TWO_PI / sub
		const da2 = (p.TWO_PI / sub) * p.random(0.2)
		const steps = p.floor(p.random(1, 10))
		const dc = (steps * colors.length) / sub
		const dc2 = p.random(colors.length) * p.random(0.4)
		for (let j = 0; j < div; j++) {
			const des1 = da2 * j
			const des2 = da2 * (j + 1)
			for (let i = 0; i < sub; i++) {
				const a1 = da * i
				const a2 = da * (i + 1)
				const d1 = p.map(j, 0, div, 0, s)
				const d2 = p.map(j + 1, 0, div, 0, s)

				const v1: Vertex = [p.cos(a1 + des1) * d1, p.sin(a1 + des1) * d1]
				const v2: Vertex = [p.cos(a1 + des2) * d2, p.sin(a1 + des2) * d2]
				const v3: Vertex = [p.cos(a2 + des2) * d2, p.sin(a2 + des2) * d2]
				const v4: Vertex = [p.cos(a2 + des1) * d1, p.sin(a2 + des1) * d1]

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
		return steps
	}

	p.draw = (): void => {
		if (discs.length === 0) return

		const loop = loopPhase(p)
		p.background(0)
		p.push()
		// Top-left origin
		p.translate(-p.width / 2, -p.height / 2)
		p.scale(p.min(p.width, p.height) / DESIGN_SIZE)
		p.noStroke()
		for (const disc of discs) {
			p.push()
			p.translate(disc.x, disc.y)
			p.rotate((disc.direction * loop) / disc.symmetry)
			p.model(disc.geometry)
			p.pop()
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "spiral_twist/spiral_twist_motion",
	})
}

new p5(sketch)
