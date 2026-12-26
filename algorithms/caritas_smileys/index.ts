import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// caritas (2015): simple faces (skin disc, shadowed eyes, a red smile) scattered
// over a gray ground. The original added one face per key press without clearing;
// the port clears and pre-runs FACES presses.
// The Processing sketch was 640 x 640 and built its colors in code
const BASE = 640
const FACES = 40

type Point = [number, number]

const sketch = (p: p5) => {
	let seed: number
	// Palette: background, eye shadows, eyes, mouths (skin tones stay random)
	let colors: string[] = []
	let w = BASE
	let h = BASE

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		colors = await getColorPalette()
		generate()
	}

	const color = (i: number): string => colors[i % colors.length]

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.min(p.width, p.height) / BASE
		w = p.width / unit
		h = p.height / unit
		p.colorMode(p.HSB, 360, 100, 100)
		p.push()
		p.scale(unit)
		p.background(color(0))
		for (let i = 0; i < FACES; i++) {
			// Person() picks an age it never uses
			p.random(0, p.random(60, p.random(80, 100)))
			face()
		}
		p.pop()
		p.colorMode(p.RGB, 255)
	}

	// Catmull-Rom spline through the points, like Processing's curveVertex
	// with the first and last points doubled
	const spline = (points: Point[]): void => {
		const pts = [points[0], ...points, points[points.length - 1]]
		p.beginShape()
		p.vertex(pts[1][0], pts[1][1])
		for (let i = 1; i < pts.length - 2; i++) {
			const [x0, y0] = pts[i - 1]
			const [x1, y1] = pts[i]
			const [x2, y2] = pts[i + 1]
			const [x3, y3] = pts[i + 2]
			p.bezierVertex(x1 + (x2 - x0) / 6, y1 + (y2 - y0) / 6)
			p.bezierVertex(x2 - (x3 - x1) / 6, y2 - (y3 - y1) / 6)
			p.bezierVertex(x2, y2)
		}
		p.endShape()
	}

	const face = (): void => {
		const x = (w / 2) * p.random(0, 2)
		const y = (h / 2) * p.random(0, 2)
		const headSize = p.random(10, 240)
		p.noStroke()
		p.fill(p.random(50), p.random(8, 40), p.random(80, 100))
		p.circle(x, y, headSize)
		const eyeSize = headSize * p.random(0.08, 0.18)
		const eyeHeight = headSize * p.random(-0.08, 0.08)
		const eyeSep = (headSize - eyeSize) * p.random(0.12, p.random(0.3, 0.5))
		const eyeShadows = eyeSize * p.random(1.05, 1.4)
		// The shadow color with an alpha of random(80) out of 255
		const shadow = color(1)
		const [r, g, b] = [1, 3, 5].map((i) =>
			Number.parseInt(shadow.slice(i, i + 2), 16),
		)
		p.fill(`rgba(${r}, ${g}, ${b}, ${p.random(80) / 255})`)
		p.circle(x - eyeSep, y + eyeHeight + eyeSize * 0.1, eyeShadows)
		p.circle(x + eyeSep, y + eyeHeight + eyeSize * 0.1, eyeShadows)
		p.fill(color(2))
		p.circle(x - eyeSep, y + eyeHeight, eyeSize)
		p.circle(x + eyeSep, y + eyeHeight, eyeSize)

		p.noFill()
		p.stroke(color(3))
		p.strokeWeight(headSize * p.random(0.04, 0.18))
		const amp = p.random(0.18, 0.32)
		spline([
			[x - headSize * 0.2, y + headSize * 0.25],
			[x - headSize * 0.07, y + headSize * amp],
			[x + headSize * 0.07, y + headSize * amp],
			[x + headSize * 0.2, y + headSize * 0.25],
		])
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "caritas_smileys",
	})
}

new p5(sketch)
