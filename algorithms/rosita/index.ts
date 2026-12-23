import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Brush = { image: HTMLCanvasElement; size: number }

// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 30

const sketch = (p: p5) => {
	let seed: number
	let unit = 1
	let work: Generator<void> | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	// The strokes are drawn over several frames; the random state carries over
	p.draw = (): void => {
		if (!work) return
		const start = performance.now()
		while (performance.now() - start < FRAME_BUDGET) {
			if (work.next().done) {
				work = null
				p.noLoop()
				;(p.drawingContext as CanvasRenderingContext2D).canvas.dataset.done =
					"true"
				return
			}
		}
	}

	const generate = (): void => {
		;(p.drawingContext as CanvasRenderingContext2D).canvas.dataset.done =
			"false"
		work = render()
		p.loop()
	}

	// 1024 short brush strokes in pinks and reds, stamped with a speckled round brush
	function* render(): Generator<void> {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		// The original was 960 x 960
		unit = p.min(p.width, p.height) / 960
		p.background(240)

		const ctx = p.drawingContext as CanvasRenderingContext2D
		for (let j = 0; j < 32; j++) {
			for (let i = 0; i < 32; i++) {
				const brush = createBrush(rcol())
				let a = p.random(p.TWO_PI)
				let x = p.random(p.width)
				let y = p.random(p.height)
				const v = p.random(1, 20) * unit
				for (let k = 0; k < 4; k++) {
					a += p.random(-0.4, 0.4)
					const ax = x
					const ay = y
					x += Math.cos(a) * v
					y += Math.sin(a) * v
					drawLine(ctx, brush, ax, ay, x, y)
				}
				yield
			}
		}
	}

	// tint(colorFill, 120) on every stamp along the segment
	const drawLine = (
		ctx: CanvasRenderingContext2D,
		brush: Brush,
		x1: number,
		y1: number,
		x2: number,
		y2: number,
	): void => {
		const ang = Math.atan2(y2 - y1, x2 - x1)
		const dis = Math.hypot(x2 - x1, y2 - y1)
		const half = brush.size / 2
		ctx.save()
		ctx.globalAlpha = 120 / 255
		const step = 0.5 * unit
		for (let i = 0; i <= dis; i += step) {
			const x = x1 + Math.cos(ang) * i
			const y = y1 + Math.sin(ang) * i
			ctx.drawImage(brush.image, x - half, y - half, brush.size, brush.size)
		}
		ctx.restore()
	}

	// A disc of light speckles, already multiplied by the stroke color
	const createBrush = (col: p5.Color): Brush => {
		const ss = p.floor(p.random(38, 80))
		const res = Math.max(1, Math.ceil(unit * 2))
		const px = ss * res
		const speckles = document.createElement("canvas")
		speckles.width = px
		speckles.height = px
		const sctx = speckles.getContext("2d")
		if (!sctx) throw new Error("No 2D context")
		sctx.scale(res, res)
		sctx.fillStyle = "rgba(255,255,255,0.004)"
		disc(sctx, ss / 2, ss / 2, ss * 0.45)
		const cc = Math.max(20, ss * 3)
		for (let i = 0; i < cc; i++) {
			const g = p.random(220, 255)
			sctx.fillStyle = `rgb(${g},${g},${g})`
			const ang = p.random(p.TWO_PI)
			const dis = p.random(25)
			const s = p.map(dis, 0, ss * 0.5, ss * 0.08, 0) * p.random(-1, 1)
			disc(
				sctx,
				ss / 2 + Math.cos(ang) * dis,
				ss / 2 + Math.sin(ang) * dis,
				Math.abs(s) / 2,
			)
		}

		const image = document.createElement("canvas")
		image.width = px
		image.height = px
		const ictx = image.getContext("2d")
		if (!ictx) throw new Error("No 2D context")
		ictx.filter = `blur(${0.5 * res}px)`
		ictx.drawImage(speckles, 0, 0)
		ictx.filter = "none"
		ictx.globalCompositeOperation = "multiply"
		ictx.fillStyle = `rgb(${p.red(col)},${p.green(col)},${p.blue(col)})`
		ictx.fillRect(0, 0, px, px)
		ictx.globalCompositeOperation = "destination-in"
		ictx.filter = `blur(${0.5 * res}px)`
		ictx.drawImage(speckles, 0, 0)
		return { image, size: ss * unit }
	}

	const disc = (
		ctx: CanvasRenderingContext2D,
		x: number,
		y: number,
		r: number,
	): void => {
		if (r <= 0) return
		ctx.beginPath()
		ctx.arc(x, y, r, 0, Math.PI * 2)
		ctx.fill()
	}

	// Reds and pinks in HSB, nudged slightly toward a random color
	const rcol = (): p5.Color => {
		p.push()
		p.colorMode(p.HSB, 360, 256, 256)
		const h = (p.random(30) + 355) % 360
		const s = p.random(100, 256)
		const b = p.random(200, 256)
		let col = p.color(h, s, b)
		col = p.lerpColor(
			col,
			p.color(p.random(360), p.random(256), p.random(256)),
			p.random(0.1),
		)
		p.pop()
		return p.color(p.red(col), p.green(col), p.blue(col))
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "rosita",
	})
}

new p5(sketch)
