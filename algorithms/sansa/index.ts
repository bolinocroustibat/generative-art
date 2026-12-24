import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	createProgressive,
	getColorAt,
	noiseLinePath,
	type Rgb,
	rgba,
	SPACE,
	toRgb,
} from "../../helpers/sansa.ts"

const sketch = (p: p5) => {
	let seed: number
	let palette: Rgb[] = []
	// Rays are drawn on a CPU-backed buffer, copied to the canvas every frame
	let ctx: CanvasRenderingContext2D
	let screen: CanvasRenderingContext2D
	const start = createProgressive(p, () => ctx)
	const drawRays = p.draw
	p.draw = (): void => {
		drawRays()
		screen.resetTransform()
		screen.drawImage(ctx.canvas, 0, 0)
		screen.canvas.dataset.done = ctx.canvas.dataset.done
	}

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		screen = p.drawingContext as CanvasRenderingContext2D
		const buffer = document.createElement("canvas")
		buffer.width = screen.canvas.width
		buffer.height = screen.canvas.height
		ctx = buffer.getContext("2d", {
			willReadFrequently: true,
		}) as CanvasRenderingContext2D
		palette = toRgb(p, await getColorPalette())
		seed = p.floor(p.random(99999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		ctx.resetTransform()
		ctx.globalCompositeOperation = "source-over"
		ctx.fillStyle = "rgb(0,1,2)"
		ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
		screen.canvas.dataset.done = "false"
		start(paint)
	}

	function* paint(): Generator<void> {
		const ic = p.random(100)
		const dc = p.random(0.08, 0.1) * 1.4
		const det = p.random(0.8, 0.1) * 0.02
		const alp = 0.5
		const center = (x: number, y: number): [number, number] => [
			x + SPACE * 0.5,
			y + SPACE * 0.5,
		]

		// Rings grow cubically from the center; each ray is drawn plain, then added
		const div = p.floor(p.random(0.8, 1) * 12)
		for (let j = 0; j < div; j++) {
			const r1 = (j / div) ** 3 * SPACE * 0.75
			const r2 = ((j + 1) / div) ** 3 * SPACE * 0.75
			const sub = p.floor(r2 * Math.PI * 14)
			for (let i = 0; i < sub; i++) {
				const a1 = p.map(i, 0, sub, 0, p.TWO_PI)
				const col = getColorAt(
					palette,
					p.noise(ic + dc * j + Math.cos((i * p.TWO_PI) / sub + j * 0.2)) *
						palette.length *
						2,
					1.8,
				)
				const x1 = Math.cos(a1) * r1
				const y1 = Math.sin(a1) * r1
				const x2 = Math.cos(a1) * r2
				const y2 = Math.sin(a1) * r2
				noiseLinePath(ctx, x1, y1, x2, y2, {
					det,
					seed,
					offset: 0.01,
					turns: 4,
					step: 0.1,
					project: center,
				})
				ctx.lineWidth = 1
				ctx.globalCompositeOperation = "source-over"
				ctx.strokeStyle = rgba(col, 40 * alp)
				ctx.stroke()
				ctx.globalCompositeOperation = "lighter"
				ctx.strokeStyle = rgba(col, 180 * alp)
				ctx.stroke()
				if (i % 10 === 0) yield
			}
		}
		ctx.globalCompositeOperation = "source-over"
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(99999))
			generate()
		},
		algorithmName: "sansa",
	})
}

new p5(sketch)
