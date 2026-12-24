import p5 from "p5"
import {
	curvePoint,
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, fitted to the canvas
const SPACE = 960
const STEPS = 16

type Knot = { x: number; y: number; c: p5.Color }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (value: number): p5.Color => {
		const n = colors.length
		const v = Math.abs(value) % n
		const c1 = p.color(colors[Math.floor(v) % n])
		const c2 = p.color(colors[Math.floor(v + 1) % n])
		return p.lerpColor(c1, c2, (v % 1) ** 0.8)
	}

	// Filled Catmull-Rom curve through the inner knots, colors blended along it
	const curveShape = (k: Knot[]): void => {
		p.beginShape()
		for (let i = 1; i < k.length - 2; i++) {
			const [a, b, c, d] = [k[i - 1], k[i], k[i + 1], k[i + 2]]
			for (let s = 0; s <= STEPS; s++) {
				if (s === STEPS && i < k.length - 3) continue
				const t = s / STEPS
				p.fill(p.lerpColor(b.c, c.c, t))
				p.vertex(
					curvePoint(a.x, b.x, c.x, d.x, t),
					curvePoint(a.y, b.y, c.y, d.y, t),
				)
			}
		}
		p.endShape()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(210)
		p.push()
		p.scale(p.min(p.width, p.height) / SPACE)
		p.translate(-SPACE / 2, -SPACE / 2)
		const gl = p.drawingContext as WebGL2RenderingContext
		gl.disable(gl.DEPTH_TEST)
		p.noStroke()

		// Twenty stacked layers of curved gradient shards snapped to coarse grids
		const dc = 0.2
		for (let k = 0; k < 20; k++) {
			const x = SPACE * p.random(-0.3, 0.3)
			const y = SPACE * ((20 - k) * 0.1 - 0.6) * 0.7
			const amp = k * 0.0125
			const ic = p.random(colors.length)
			const cc = p.floor(p.random(7, 16))
			for (let j = 0; j < cc; j++) {
				getRandomColor(p, colors)
				const knots: Knot[] = []
				for (let i = 0; i < 5; i++) {
					let xx = x + p.random(0.2 + amp, 0.8 - amp) * SPACE
					let yy = y + p.random(0.2 + amp, 0.8 - amp) * SPACE
					const grid = p.random(1) < 0.5 ? (p.random(1) < 0.5 ? 20 : 60) : 30
					xx -= xx % grid
					yy -= yy % grid
					knots.push({
						x: xx,
						y: yy,
						c: getColor(ic + dc * i + p.random(2) * p.random(1)),
					})
				}
				curveShape(knots)
			}
		}
		gl.enable(gl.DEPTH_TEST)
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "saturnos",
	})
}

new p5(sketch)
