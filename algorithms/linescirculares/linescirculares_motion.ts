import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of linescirculares: the same thousand faint bezier ellipses around the center.
// Each one swings about the center, the small ones further than the large ones, with a lag that
// grows with size, so the cloud twists and untwists like a slow nebula. At time 0 it is the
// still's picture; it loops.

// Drawn in a 600 x 600 space
const BASE = 600

type Ellipse = {
	path: Path2D
	stroke: string
	fill: string
	weight: number
	amp: number
	lag: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ellipses: Ellipse[] = []
	let unit = 1
	let turn = 1
	let ready = false

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (alpha: number): string => {
		const c = p.color(colors[p.floor(p.random(colors.length))])
		return `rgba(${p.red(c)}, ${p.green(c)}, ${p.blue(c)}, ${alpha / 255})`
	}

	const build = (): void => {
		p.randomSeed(seed)
		unit = p.min(p.width, p.height) / BASE
		ellipses = []
		for (let i = 0; i < 1000; i++) {
			const stroke = rcol(20)
			// A zero line width would be ignored by the canvas
			const weight = Math.max(p.random(2), 0.01)
			const fill = rcol(6)
			const r1 = p.randomGaussian() * 100
			const r2 = p.randomGaussian() * 30
			const ang = p.random(p.TWO_PI)

			const widthTwoThirds = (r1 * 4) / 3
			const dx1 = Math.sin(ang) * r2
			const dy1 = Math.cos(ang) * r2
			const dx2 = Math.cos(ang) * widthTwoThirds
			const dy2 = Math.sin(ang) * widthTwoThirds

			const topCenterX = -dx1
			const topCenterY = dy1
			const bottomCenterX = dx1
			const bottomCenterY = -dy1

			const path = new Path2D()
			path.moveTo(bottomCenterX, bottomCenterY)
			path.bezierCurveTo(
				bottomCenterX + dx2,
				bottomCenterY + dy2,
				topCenterX + dx2,
				topCenterY + dy2,
				topCenterX,
				topCenterY,
			)
			path.bezierCurveTo(
				topCenterX - dx2,
				topCenterY - dy2,
				bottomCenterX - dx2,
				bottomCenterY - dy2,
				bottomCenterX,
				bottomCenterY,
			)
			const size = Math.max(Math.abs(r1), Math.abs(r2))
			// Small ellipses swing up to about 0.5 rad, large ones less
			const amp = 0.12 + 0.4 * (60 / (60 + size))
			ellipses.push({ path, stroke, fill, weight, amp, lag: size / 90 })
		}
		// Motion only, after all of the still's random calls
		turn = p.random(1) < 0.5 ? -1 : 1
		ready = true
	}

	p.draw = (): void => {
		if (!ready) return
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const phase = loopPhase(p)
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.fillStyle = "rgb(2,2,2)"
		ctx.fillRect(0, 0, p.width, p.height)
		const cx = p.width / 2
		const cy = p.height / 2
		for (const e of ellipses) {
			const a = turn * e.amp * (Math.sin(phase - e.lag) - Math.sin(-e.lag))
			const c = Math.cos(a) * unit
			const s = Math.sin(a) * unit
			ctx.setTransform(c, s, -s, c, cx, cy)
			ctx.fillStyle = e.fill
			ctx.strokeStyle = e.stroke
			ctx.lineWidth = e.weight
			ctx.fill(e.path)
			ctx.stroke(e.path)
		}
		ctx.setTransform(1, 0, 0, 1, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "linescirculares/linescirculares_motion",
	})
}

new p5(sketch)
