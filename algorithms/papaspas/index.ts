import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled and centered on the canvas
const SPACE = 960

// A few target-like dots, each tied to the center by a line
const sketch = (p: p5) => {
	let seed: number
	let colors: string[]

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)

		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		p.background(230)
		p.push()
		p.scale(p.min(p.width, p.height) / SPACE)
		p.translate(-SPACE / 2, -SPACE / 2)
		p.noStroke()

		const points: { x: number; y: number }[] = []
		for (let i = 0; i < 10; i++) {
			const xx = p.random(SPACE)
			const yy = p.random(SPACE)
			let ss = p.random(20, 70)
			points.push({ x: xx, y: yy })
			p.fill(getRandomColor(p, colors))
			p.circle(xx, yy, ss)
			ss *= p.random(0.5, 0.9)
			p.fill(getRandomColor(p, colors))
			p.circle(xx, yy, ss)
			ss *= 0.1
			p.fill(getRandomColor(p, colors))
			p.circle(xx, yy, ss)
		}

		const cx = SPACE * 0.5
		const cy = SPACE * 0.5
		p.stroke(getRandomColor(p, colors))
		p.strokeWeight(1)
		for (const pt of points) {
			p.line(pt.x, pt.y, cx, cy)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "papaspas",
	})
}

new p5(sketch)
