import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let layer: p5.Graphics | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const toRgb = (hex: string): Rgb => {
		const c = p.color(hex)
		return [p.red(c), p.green(c), p.blue(c)]
	}

	const rcol = (): Rgb => toRgb(colors[p.floor(p.random(colors.length))])

	const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
		a[0] + (b[0] - a[0]) * t,
		a[1] + (b[1] - a[1]) * t,
		a[2] + (b[2] - a[2]) * t,
	]

	// Discs need per-vertex colors: everything is drawn on a WebGL layer
	const getLayer = (): p5.Graphics => {
		if (!layer || layer.width !== p.width || layer.height !== p.height) {
			layer?.remove()
			layer = p.createGraphics(p.width, p.height, p.WEBGL)
			layer.pixelDensity(2)
		}
		return layer
	}

	const generate = (): void => {
		// The original picked the background before seeding
		p.randomSeed(seed ^ 0x2f1d)
		const back = rcol()

		p.randomSeed(seed)
		p.noiseSeed(seed)

		const g = getLayer()
		const gl = g.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)
		g.push()
		g.translate(-p.width / 2, -p.height / 2)
		g.background(back[0], back[1], back[2])

		// The Processing sketch was 960 x 960
		const span = p.min(p.width, p.height)
		const unit = span / 960

		g.noStroke()
		// 1200 planets on a 960 x 960 canvas, same density on any aspect ratio
		const planets = p.round((1200 * p.width * p.height) / (span * span))
		const det1 = p.random(0.01) / unit
		const des1 = p.random(1000)

		const c1 = rcol()
		const c2 = rcol()
		const c3 = rcol()

		p.noiseDetail(1, 0.5)
		for (let i = 0; i < planets; i++) {
			if (i === p.floor(planets / 2)) {
				const cc = p.floor(p.random(100))
				const ss = span / cc
				const line = rcol()
				g.stroke(line[0], line[1], line[2])
				g.strokeWeight(unit)
				const far = p.max(p.width, p.height)
				for (let j = 1; cc > 0 && j * ss < far; j++) {
					if (j * ss < p.width) g.line(j * ss, 0, j * ss, p.height)
					if (j * ss < p.height) g.line(0, j * ss, p.width, j * ss)
				}
				g.noStroke()
			}

			let x = p.random(p.width + 20 * unit)
			let y = p.random(p.height + 20 * unit)
			x -= x % (5 * unit)
			y -= y % (5 * unit)
			const s = p.noise(des1 + x * det1, des1 + y * det1) ** 2.2 * 820
			const r = s * 0.5 * unit
			// Segment count follows the original pixel size, capped: the gradient is the same
			const cc = p.floor(p.min(96, p.max(8, s * p.PI)))
			const da = p.TAU / cc
			const fog = p.map(i, 0, planets, 0, 1)
			const col1 = mix(back, c1, fog)
			const col2 = mix(back, c2, fog)
			const col3 = mix(back, c3, fog)

			const alp = p.map(i, 0, planets, 0, 255)
			g.beginShape(p.TRIANGLES)
			for (let j = 0; j < cc; j++) {
				const ang1 = da * j
				const ang2 = da * j + da
				const e1 = mix(col2, col3, p.abs(p.map(j, 0, cc, 0, 2) - 1))
				const e2 = mix(col2, col3, p.abs(p.map(j + 1, 0, cc, 0, 2) - 1))
				g.fill(col1[0], col1[1], col1[2], alp * 0.8)
				g.vertex(x, y)
				g.fill(e1[0], e1[1], e1[2], alp)
				g.vertex(x + Math.cos(ang1) * r, y + Math.sin(ang1) * r)
				g.fill(e2[0], e2[1], e2[2], alp)
				g.vertex(x + Math.cos(ang2) * r, y + Math.sin(ang2) * r)
			}
			g.endShape()
		}
		g.pop()

		p.clear()
		p.image(g, 0, 0, p.width, p.height)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "pera",
	})
}

new p5(sketch)
