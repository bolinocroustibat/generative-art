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

// Distance from the eye to the drawing plane, for a 60 degree field of view
const EYE = SPACE * 0.5 * Math.sqrt(3)

const sketch = (p: p5) => {
	let seed: number
	let palette: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	const start = createProgressive(p, () => ctx)

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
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
		start(paint)
	}

	function* paint(): Generator<void> {
		const ic = p.random(100)
		const dc = p.random(0.08, 0.1) * 0.4
		const det = p.random(0.8, 0.1) * p.random(0.03, 0.04) * 0.3

		// The disc is tilted slightly and seen in perspective
		const rot = p.random(0.4)
		const ax = p.random(rot)
		const ay = p.random(rot)
		const az = p.random(rot)
		const [cx, sx] = [Math.cos(ax), Math.sin(ax)]
		const [cy, sy] = [Math.cos(ay), Math.sin(ay)]
		const [cz, sz] = [Math.cos(az), Math.sin(az)]
		const project = (x: number, y: number): [number, number] => {
			const x1 = x * cz - y * sz
			const y1 = x * sz + y * cz
			const x2 = x1 * cy
			const z2 = -x1 * sy
			const y3 = y1 * cx - z2 * sx
			const z3 = y1 * sx + z2 * cx
			const f = EYE / (EYE - z3)
			return [SPACE * 0.5 + x2 * f, SPACE * 0.5 + y3 * f]
		}

		const div = p.floor(p.random(0.8, 1) * 15)
		for (let j = 0; j < div; j++) {
			const r1 = p.map(j, 0, div, 0, SPACE * 0.72)
			const r2 = p.map(j + 1, 0, div, 0, SPACE * 0.72)
			const sub = p.floor(p.random(0.6, 1) * 2000)
			for (let i = 0; i < sub; i++) {
				const a1 = p.map(i, 0, sub, 0, p.TWO_PI)
				ctx.globalCompositeOperation = "lighter"
				ctx.lineWidth = 1
				ctx.strokeStyle = rgba(
					getColorAt(palette, p.noise(ic + dc * j) * palette.length * 2, 3.8),
					16,
				)
				noiseLinePath(
					ctx,
					Math.cos(a1) * r1,
					Math.sin(a1) * r1,
					Math.cos(a1) * r2,
					Math.sin(a1) * r2,
					{ det, seed, offset: 0.001, turns: 24, step: 1.2, project },
				)
				ctx.stroke()
				if (i % 40 === 0) yield
			}
		}
		ctx.globalCompositeOperation = "source-over"
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(99999))
			generate()
		},
		algorithmName: "sansiedad",
	})
}

new p5(sketch)
