import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
	triangulate,
} from "../../helpers/index.ts"

type Vec = { x: number; y: number }

type Triangle = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let points: Vec[] = []
	let tris: Triangle[] = []
	let index = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const setDone = (done: boolean): void => {
		const canvas = p.drawingContext.canvas
		if (canvas instanceof HTMLCanvasElement) {
			canvas.dataset.done = done ? "true" : "false"
		}
	}

	const generate = (): void => {
		setDone(false)
		p.randomSeed(seed)

		const unit = p.min(p.width, p.height) / 960
		const bb = 200 * unit
		const cc = p.floor(p.random(80, 1200 * p.random(1)) * p.random(1))
		points = []
		for (let i = 0; i < cc; i++) {
			points.push({
				x: p.random(-bb, p.width + bb),
				y: p.random(-bb, p.height + bb),
			})
		}

		tris = triangulate(points)
		index = 0

		p.background(250)

		// The original reseeds after placing the points
		p.randomSeed(seed)
		p.random(1) // amp1 and amp2 only shape the commented-out drawings
		p.random(0.06, 0.1)
		p.random(0.25)
		p.loop()
	}

	// The stippling takes millions of points, so it is spread over frames
	p.draw = (): void => {
		const context = p.drawingContext
		if (!(context instanceof CanvasRenderingContext2D)) return
		const start = performance.now()
		while (index < tris.length && performance.now() - start < 30) {
			stipple(context, tris[index])
			index++
		}
		if (index >= tris.length) {
			p.noLoop()
			setDone(true)
		}
	}

	const stipple = (context: CanvasRenderingContext2D, t: Triangle): void => {
		const p1 = points[t[0]]
		const p2 = points[t[1]]
		const p3 = points[t[2]]

		const d1 = p.dist(p1.x, p1.y, p2.x, p2.y)
		const d2 = p.dist(p2.x, p2.y, p3.x, p3.y)
		const d3 = p.dist(p3.x, p3.y, p1.x, p1.y)
		const area =
			p.sqrt(
				(d1 + d2 + d3) * (-d1 + d2 + d3) * (d1 - d2 + d3) * (d1 + d2 - d3),
			) / 4

		// 1 px points, denser near the first vertex
		const col = rcol()
		context.fillStyle = `rgba(${p.red(col)}, ${p.green(col)}, ${p.blue(col)}, ${90 / 255})`
		for (let j = 0; j < area * 1.1; j++) {
			const r1 = p.random(1) * p.random(1)
			const r2 = p.random(1)
			const s1 = Math.sqrt(r1)
			const x = p1.x * (1 - s1) + p2.x * (1 - r2) * s1 + p3.x * r2 * s1
			const y = p1.y * (1 - s1) + p2.y * (1 - r2) * s1 + p3.y * r2 * s1
			context.fillRect(x - 0.5, y - 0.5, 1, 1)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "puntis",
	})
}

new p5(sketch)
