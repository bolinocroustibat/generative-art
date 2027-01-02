import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of esferitas: the same cloud of two-colored spheres. The line between the two
// colors of each sphere slides up and down like a moon's terminator, each sphere with its own
// amplitude and timing. At time 0 it is the still's picture; it loops.

// Drawn in a 600 x 800 space, scaled to fit the canvas
const BASE_W = 600
const BASE_H = 800

type Sphere = {
	x: number
	y: number
	t: number
	a: number
	c1: string
	c2: string
	cross: string
	crosses: number
	swing: number
	offset: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ready = false
	let unit = 1
	let spheres: Sphere[] = []
	let backdrop: HTMLCanvasElement

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width / BASE_W, p.height / BASE_H)
		const w = p.width / unit
		const h = p.height / unit

		// The background and its diagonal hatching never move: drawn once
		backdrop = document.createElement("canvas")
		backdrop.width = p.width
		backdrop.height = p.height
		const bctx = backdrop.getContext("2d")
		if (!bctx) return
		bctx.fillStyle = rcol()
		bctx.fillRect(0, 0, p.width, p.height)
		bctx.setTransform(unit, 0, 0, unit, 0, 0)
		bctx.strokeStyle = "rgba(255, 255, 255, 0.0627)"
		bctx.lineWidth = 1
		bctx.lineCap = "round"
		const des = p.floor(p.random(2, 8))
		bctx.beginPath()
		for (let i = -des; i < w + h; i += des) {
			bctx.moveTo(-2, i)
			bctx.lineTo(i, -2)
		}
		bctx.stroke()

		spheres = []
		for (let i = 0; i < 500; i++) {
			const x = w * 0.5 + w * 0.5 * p.random(-1, 1) * p.random(1)
			const y = h * 0.5 + h * 0.5 * p.random(-1, 1) * p.random(1)
			const t = p.random(20, 100) * p.random(1) * p.random(1)
			const a = p.random(p.PI)
			const c1 = rcol()
			let c2 = rcol()
			while (colors.length > 1 && c1 === c2) c2 = rcol()
			const cross = rcol()
			const crosses = Math.trunc(p.random(-4, 6))
			spheres.push({ x, y, t, a, c1, c2, cross, crosses, swing: 0, offset: 0 })
		}
		// Motion only, after all of the still's random calls
		for (const s of spheres) {
			s.swing = p.random(0.3, 0.8)
			s.offset = p.random(p.TAU)
		}
		ready = true
	}

	p.draw = (): void => {
		if (!ready) return
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const phase = loopPhase(p)
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(backdrop, 0, 0)
		ctx.setTransform(unit, 0, 0, unit, 0, 0)
		ctx.lineCap = "round"
		const top = Math.PI * 1.5
		for (const s of spheres) {
			const { x, y, t } = s
			const r = t * 0.5
			// A soft shadow ring, five strokes of fading width
			ctx.strokeStyle = "rgba(0, 0, 0, 0.0157)"
			for (let j = 5; j >= 1; j--) {
				ctx.lineWidth = j
				ctx.beginPath()
				ctx.arc(x, y, r, 0, Math.PI * 2)
				ctx.stroke()
			}

			const a = Math.min(
				Math.PI,
				Math.max(
					0,
					s.a + s.swing * (Math.sin(phase + s.offset) - Math.sin(s.offset)),
				),
			)
			if (a < Math.PI) {
				ctx.fillStyle = s.c1
				ctx.beginPath()
				ctx.arc(x, y, r, top + a, top + Math.PI * 2 - a)
				ctx.closePath()
				ctx.fill()
			}
			if (a > 0) {
				ctx.fillStyle = s.c2
				ctx.beginPath()
				ctx.arc(x, y, r, top - a, top + a)
				ctx.closePath()
				ctx.fill()
			}

			if (s.crosses > 0) {
				const tt = t * 0.1
				const d = tt * 0.5
				ctx.strokeStyle = s.cross
				ctx.lineWidth = tt * 0.5
				ctx.beginPath()
				for (let k = 0; k < s.crosses; k++) {
					const cx = x + t * 0.65 + tt * k * 1.6
					const cy = y - t * 0.25
					ctx.moveTo(cx - d, cy - d)
					ctx.lineTo(cx + d, cy + d)
					ctx.moveTo(cx - d, cy + d)
					ctx.lineTo(cx + d, cy - d)
				}
				ctx.stroke()
			}
		}
		ctx.setTransform(1, 0, 0, 1, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "esferitas/esferitas_motion",
	})
}

new p5(sketch)
