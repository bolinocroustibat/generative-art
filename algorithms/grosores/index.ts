import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import { createTiltProjection } from "../../helpers/tiltProjection.ts"

// Drawn in a 960 x 960 space, scaled to the canvas
const SIZE = 960
// Time spent drawing discs per frame, in milliseconds
const FRAME_BUDGET = 40

type Disc = { x: number; y: number; s: number }

const sketch = (p: p5) => {
	let seed: number
	let ctx: CanvasRenderingContext2D
	let discs: Disc[] = []
	let cursor = 0
	let project = createTiltProjection(0, 0, SIZE)

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(140)

		const detSize = p.random(0.02)
		const detAmp = p.random(0.03)
		const rx = p.random(-0.2, 0.2)
		const ry = p.random(-0.2, 0.2)
		project = createTiltProjection(rx, ry, SIZE)

		// Non-overlapping disc sizes from two noise fields
		discs = []
		for (let i = 0; i < 14000; i++) {
			const x = SIZE * p.random(-0.5, 1.5)
			const y = SIZE * p.random(-0.5, 1.5)
			let ns = simplexNoise(x * detSize, y * detSize) * 0.5 + 0.3
			// A negative base has no real power: such a disc is neither drawn nor blocking
			const neg = ns < 0
			ns = Math.abs(ns) ** 2.2 + 0.2
			ns *= p.noise(x * detAmp, y * detAmp) ** 0.5 * 940
			ns *= p.random(0.4, 1)
			if (neg) continue
			const s = ns
			let add = true
			for (const other of discs) {
				if (p.dist(x, y, other.x, other.y) < (s + other.s) * 0.5) {
					add = false
					break
				}
			}
			if (add) discs.push({ x, y, s })
		}
		cursor = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	const fillDisc = (x: number, y: number, d: number): void => {
		ctx.beginPath()
		ctx.arc(x, y, Math.abs(d) / 2, 0, Math.PI * 2)
		ctx.fill()
	}

	// Rays from the center to the rim, sprinkled with warm dots
	const rays = (s: number): void => {
		const r = s * 0.5
		const res = Math.trunc(r * Math.PI * 0.5)
		for (let k = 0; k < res; k++) {
			const a = p.random(p.TWO_PI)
			const x2 = Math.cos(a) * r
			const y2 = Math.sin(a) * r
			ctx.fillStyle = `rgba(255,255,255,${p.random(80) / 255})`
			const str2 = p.random(2)
			const ang = Math.atan2(-y2, -x2) + p.HALF_PI
			ctx.beginPath()
			ctx.moveTo(0, 0)
			ctx.lineTo(
				x2 + Math.cos(ang + p.PI) * str2,
				y2 + Math.sin(ang + p.PI) * str2,
			)
			ctx.lineTo(x2 + Math.cos(ang) * str2, y2 + Math.sin(ang) * str2)
			ctx.fill()
			for (let i = 0; i < 40; i++) {
				const v = p.random(1)
				const red = Math.round(255 * p.random(0.5, 1))
				const green = Math.round(230 * p.random(0.4, 1))
				ctx.fillStyle = `rgb(${red},${green},0)`
				let ss = v * 1.4 * p.random(0.5, 1)
				if (p.random(1) < 0.1) ss *= p.random(1)
				fillDisc(x2 * v, y2 * v, ss)
			}
		}
	}

	const drawDisc = (d: Disc): void => {
		let s = d.s * 0.8
		for (let j = 0; j < 10; j++) {
			const [px, py, f] = project(d.x - SIZE / 2, d.y - SIZE / 2, j * 5)
			ctx.save()
			ctx.translate(px, py)
			ctx.scale(f, f)
			ctx.fillStyle = "rgba(0,0,0,0.47)"
			fillDisc(3, 3, s + 2)
			const gray = Math.min(255, Math.trunc(p.random(2) * 255))
			ctx.fillStyle = `rgb(${gray},${gray},${gray})`
			fillDisc(0, 0, s)
			rays(s * 0.94)
			ctx.restore()
			s *= 0.95
		}
	}

	p.draw = (): void => {
		if (cursor >= discs.length) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		const unit = Math.min(p.width, p.height) / SIZE
		ctx.save()
		ctx.translate(p.width / 2, p.height / 2)
		ctx.scale(unit, unit)
		const start = performance.now()
		while (cursor < discs.length && performance.now() - start < FRAME_BUDGET) {
			drawDisc(discs[cursor])
			cursor++
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "grosores",
	})
}

new p5(sketch)
