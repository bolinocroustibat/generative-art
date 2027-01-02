import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of hori01: the same horizontal stripes over a plain ground. Each stripe drifts up
// and down in a slow swing of its own, so stripes pass over and under their neighbours. At time 0
// it is the still's picture; it loops.

// Largest swing of a stripe, as a share of the canvas height
const SWING = 0.035

type Stripe = {
	y: number
	h: number
	fill: string
	amp: number
	offset: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ready = false
	let ground = ""
	let stripes: Stripe[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const css = (c: p5.Color): string =>
		`rgb(${p.red(c)}, ${p.green(c)}, ${p.blue(c)})`

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		ground = css(rcol())

		stripes = []
		const cc = p.floor(p.random(200))
		for (let i = 0; i < cc; i++) {
			const h = p.height * p.random(1) * p.random(0.1)
			const y = p.random(p.height)
			const col = p.lerpColor(
				rcol(),
				getColor(),
				p.random(1) * p.random(0.2, 1),
			)
			stripes.push({ y, h, fill: css(col), amp: 0, offset: 0 })
		}

		// Motion only, after all of the still's random calls
		for (const s of stripes) {
			s.amp = p.height * SWING * p.random(0.3, 1) * (p.random(1) < 0.5 ? -1 : 1)
			s.offset = p.random(p.TWO_PI)
		}
		ready = true
	}

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const getColor = (): p5.Color => {
		const v = p.random(colors.length) % colors.length
		const c1 = p.color(colors[p.floor(v) % colors.length])
		const c2 = p.color(colors[p.floor(v + 1) % colors.length])
		return p.lerpColor(c1, c2, v % 1)
	}

	p.draw = (): void => {
		if (!ready) return
		const phase = loopPhase(p)
		ctx.fillStyle = ground
		ctx.fillRect(0, 0, p.width, p.height)
		for (const s of stripes) {
			const dy = s.amp * (Math.sin(phase + s.offset) - Math.sin(s.offset))
			ctx.fillStyle = s.fill
			ctx.fillRect(0, s.y + dy, p.width, s.h)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "hori01_motion",
	})
}

new p5(sketch)
