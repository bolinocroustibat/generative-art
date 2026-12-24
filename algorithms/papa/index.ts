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

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[]

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)

		colors = paletteToRgb(p, await getColorPalette())
		seed = p.floor(p.random(999999))
	}

	// Redrawn every frame: the clock slowly drifts the noise that places the points
	p.draw = (): void => {
		if (!colors) return
		generate()
	}

	const generate = (): void => {
		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)

		p.randomSeed(seed)
		p.noiseSeed(seed)
		const time = (Date.now() % 10000000) * 0.0001

		p.background(250)
		p.scale(p.height / SPACE)
		p.translate(0, 0, -200)

		// Non-overlapping discs placed by noise; z holds the radius
		const points: Disc[] = []
		const det = p.random(0.0016)
		for (let i = 0; i < 10000; i++) {
			const x = simplexNoise(i * det, time * det, i) * SPACE * 0.8
			const y = simplexNoise(time * det, i, i * det) * SPACE * 0.8
			const s = p.random(500) * p.random(1)
			let add = true
			for (const o of points) {
				if (Math.hypot(o.x - x, o.y - y) < (o.z + s) * 0.5) {
					add = false
					break
				}
			}
			if (add) points.push({ x, y, z: s })
		}

		// Each point rises toward the viewer by its size
		const lifted = points.map((o) => ({ x: o.x, y: o.y, z: o.z * 2.6 }))
		const tris = triangulatePoints(lifted)
		const detCol = p.random(0.0005, 0.002)
		p.stroke(0, 20)
		p.beginShape(p.TRIANGLES)
		for (const [a, b, c] of tris) {
			const cx = (a.x + b.x + c.x) / 3
			const cy = (a.y + b.y + c.y) / 3
			const col = gradientColor(
				colors,
				p.noise(cx * detCol, cy * detCol) * 10,
				0.6,
			)
			p.fill(col[0], col[1], col[2], 40)
			p.vertex(a.x, a.y, a.z)
			p.fill(col[0], col[1], col[2])
			p.vertex(b.x, b.y, b.z)
			p.fill(0)
			p.vertex(c.x, c.y, c.z)
		}
		p.endShape()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
		},
		algorithmName: "papa",
	})
}

new p5(sketch)
