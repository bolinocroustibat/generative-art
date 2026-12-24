import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled and centered on the canvas.
// Hundreds of thousands of one pixel dots are drawn straight on the 2D context, over
// several frames.
const SPACE = 960
const FRAME_BUDGET = 40

type Rgb = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let rgb: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let job: Generator<void, void, void> | null = null
	// Last stroke color, which later shapes keep using
	let strokeColor = "rgba(0, 0, 0, 1)"

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const colors = await getColorPalette()
		rgb = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): Rgb => rgb[Math.floor(p.random(rgb.length))]
	const css = (c: Rgb, alpha: number): string =>
		`rgba(${c[0]}, ${c[1]}, ${c[2]}, ${alpha / 255})`

	const generate = (): void => {
		job = build()
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	p.draw = (): void => {
		if (!job) return
		const start = performance.now()
		const k = p.min(p.width, p.height) / SPACE
		p.push()
		p.translate((p.width - SPACE * k) / 2, (p.height - SPACE * k) / 2)
		p.scale(k)
		while (performance.now() - start < FRAME_BUDGET) {
			if (job.next().done) {
				job = null
				p.noLoop()
				ctx.canvas.dataset.done = "true"
				break
			}
		}
		p.pop()
	}

	// A disc with a drop shadow, filled with speckles that spill past its edge.
	// The blend mode it picks stays on for what comes next.
	function* circle(
		x: number,
		y: number,
		s: number,
	): Generator<void, void, void> {
		const r = s * 0.5
		ctx.fillStyle = "rgba(0, 0, 0, 0.235)"
		ctx.beginPath()
		ctx.ellipse(x + 2, y + 2, r, r, 0, 0, Math.PI * 2)
		ctx.fill()
		ctx.fillStyle = css(rcol(), 255)
		ctx.beginPath()
		ctx.ellipse(x, y, r, r, 0, 0, Math.PI * 2)
		ctx.fill()
		const cc = Math.floor(r * r * Math.PI * p.random(1, 5))
		ctx.globalCompositeOperation = p.random(1) < 0.5 ? "lighter" : "source-over"
		const speckle = (distance: () => number): void => {
			const ang = p.random(p.TWO_PI)
			const dis = distance()
			strokeColor = css(rcol(), 80)
			ctx.fillStyle = strokeColor
			ctx.fillRect(
				x + Math.cos(ang) * dis * r - 0.5,
				y + Math.sin(ang) * dis * r - 0.5,
				1,
				1,
			)
		}
		const inside = (): number => p.random(p.random(0.5, 0.98))
		const outside = (): number => p.random(1, p.random(1, 1.4))
		for (let j = 0; j < cc; j++) {
			speckle(inside)
			if (j % 20000 === 19999) yield
		}
		for (let j = 0; j < cc * 0.4; j++) {
			speckle(outside)
			if (j % 20000 === 19999) yield
		}
		yield
	}

	function* build(): Generator<void, void, void> {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		strokeColor = "rgba(0, 0, 0, 1)"
		ctx.globalCompositeOperation = "source-over"
		p.push()
		p.resetMatrix()
		p.background(240)
		p.pop()

		// Quadtree of squares
		const rects: { x: number; y: number; z: number }[] = [
			{ x: 0, y: 0, z: SPACE },
		]
		const sub = Math.floor(p.random(20, 80))
		for (let i = 0; i < sub; i++) {
			const ind = Math.floor(p.random(rects.length))
			const r = rects[ind]
			const ms = r.z * 0.5
			rects.push({ x: r.x, y: r.y, z: ms })
			rects.push({ x: r.x + ms, y: r.y, z: ms })
			rects.push({ x: r.x + ms, y: r.y + ms, z: ms })
			rects.push({ x: r.x, y: r.y + ms, z: ms })
			rects.splice(ind, 1)
		}

		// Each square is outlined with the last speckle color, then gets two discs
		ctx.lineWidth = 1
		for (const r of rects) {
			ctx.fillStyle = css(rcol(), 255)
			ctx.fillRect(r.x, r.y, r.z, r.z)
			ctx.strokeStyle = strokeColor
			ctx.strokeRect(r.x, r.y, r.z, r.z)
			yield* circle(r.x + r.z * 0.5, r.y + r.z * 0.5, r.z)
			yield* circle(r.x + r.z * 0.5, r.y + r.z * 0.5, r.z * 0.2)
		}
		ctx.globalCompositeOperation = "source-over"
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "espodi",
	})
}

new p5(sketch)
