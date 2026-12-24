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

	const generate = (): void => {
		p.background(255)
		p.noiseSeed(seed)
		p.randomSeed(seed)

		const det = p.random(0.001) * 4.1
		const ic = p.random(colors.length)
		const dc = p.random(0.01)
		const size = p.width

		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		p.noStroke()
		// A ribbon whose two edges wander through noise
		p.beginShape(p.QUAD_STRIP)
		for (let i = 0; i < 10000; i++) {
			const x1 = (simplexNoise(i * det, 0, seed) * 0.5 + 0.5) * size
			const y1 = (simplexNoise(0, i * det, seed) * 0.5 + 0.5) * size
			const x2 = (simplexNoise(i * det, 100, seed) * 0.5 + 0.5) * size
			const y2 = (simplexNoise(100, i * det, seed) * 0.5 + 0.5) * size
			const col = getColor(ic + dc * i)
			col.setAlpha(120)
			p.fill(col)
			p.vertex(x1, y1)
			p.vertex(x2, y2)
		}
		p.endShape()
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(99999))
			generate()
		},
		algorithmName: "blue",
	})
}

new p5(sketch)
