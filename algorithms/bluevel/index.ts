import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(99999))
		generate()
	}

	const getColor = (v: number): p5.Color => {
		const value = Math.abs(v) % colors.length
		const c1 = p.color(colors[Math.trunc(value) % colors.length])
		const c2 = p.color(colors[Math.trunc(value + 1) % colors.length])
		return p.lerpColor(c1, c2, (value % 1) ** 0.9)
	}

	// A ribbon centered on (x, y) whose two edges wander through noise
	const cucu = (
		x: number,
		y: number,
		s: number,
		cc: number,
		det: number,
	): void => {
		const ic = p.random(colors.length)
		const dc = p.random(0.001)
		p.noStroke()
		p.beginShape(p.QUAD_STRIP)
		for (let i = 0; i < cc; i++) {
			const x1 = x + simplexNoise(i * det, 0, seed) * 0.5 * s
			const y1 = y + simplexNoise(0, i * det, seed) * 0.5 * s
			const x2 = x + simplexNoise(i * det, 100, seed) * 0.5 * s
			const y2 = y + simplexNoise(100, i * det, seed) * 0.5 * s
			const col = getColor(ic + dc * i)
			col.setAlpha(150)
			p.fill(col)
			p.vertex(x1, y1)
			p.vertex(x2, y2)
		}
		p.endShape()
	}

	const generate = (): void => {
		p.background(255)
		p.noiseSeed(seed)
		p.randomSeed(seed)

		const det = p.random(0.0006, 0.001) * 0.6
		cucu(0, 0, p.width * 3, 2000, det)
		cucu(0, 0, p.width, 20000, det)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(99999))
			generate()
		},
		algorithmName: "bluevel",
	})
}

new p5(sketch)
