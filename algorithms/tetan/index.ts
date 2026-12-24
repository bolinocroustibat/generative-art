import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { makeFbm } from "../../helpers/tetan.ts"

const { fbm } = makeFbm({ amp: 0.48, xMul: 2, yMul: 1.4, ampMul: 0.52 })

// Time spent drawing discs per frame, in milliseconds
const FRAME_BUDGET = 60

type Disc = { x: number; y: number; s: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D
	let unit = 1
	let detAng = 0
	let attempts = 0
	let attempt = 0
	let discs: Disc[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const rgba = (hex: string, alpha: number): string => {
		const c = p.color(hex)
		return `rgba(${p.red(c)}, ${p.green(c)}, ${p.blue(c)}, ${alpha / 255})`
	}

	// Displaces a point along a fractal-noise angle and distance
	const dis = (x: number, y: number, maxDes: number): [number, number] => {
		const des = seed * 0.001
		const ang = fbm(des + x * detAng, des + y * detAng) * p.PI * 5
		const rad = fbm(des + x * detAng, des + y * detAng) * maxDes
		return [x + Math.cos(ang) * rad, y + Math.sin(ang) * rad]
	}

	const disc = (x: number, y: number, s: number): void => {
		const r = s * 0.5
		const step = p.floor(r * r * p.PI * 0.5)
		const da = p.TWO_PI / step
		ctx.beginPath()
		for (let i = 0; i < step; i++) {
			const [px, py] = dis(
				x + Math.cos(da * i) * r,
				y + Math.sin(da * i) * r,
				s * 0.4,
			)
			if (i === 0) ctx.moveTo(px, py)
			else ctx.lineTo(px, py)
		}
		ctx.closePath()
		ctx.fill()
	}

	const dust = (x: number, y: number, s: number): void => {
		const r = s * 0.5
		const count = p.floor(s * s * p.PI * 0.1)
		for (let i = 0; i < count; i++) {
			const ang = p.random(p.TWO_PI)
			const d = r * Math.sqrt(p.random(p.random(0.5), 1))
			const [px, py] = dis(
				x + Math.cos(ang) * d,
				y + Math.sin(ang) * d,
				s * 0.5,
			)
			ctx.fillRect(px - 0.5, py - 0.5, 1, 1)
		}
	}

	const place = (): void => {
		const w = p.width / unit
		const h = p.height / unit
		const xx = p.random(w)
		const yy = p.random(h)
		const ss = p.random(300, 520) * p.random(0.8, 1)
		for (const other of discs) {
			if (p.dist(xx, yy, other.x, other.y) < (ss + other.s) * 0.3) return
		}
		const c1 = rcol()
		let c2 = rcol()
		for (let guard = 0; c1 === c2 && guard < 50; guard++) c2 = rcol()
		ctx.fillStyle = rgba(c1, 250)
		disc(xx, yy, ss)
		ctx.fillStyle = rgba(c2, 40)
		dust(xx, yy, ss * 0.95)
		dust(xx, yy, ss * 0.95)
		const s1 = p.random(0.08, 0.25)
		const s2 = s1 * p.random(0.2, 0.9)
		dust(xx, yy, ss * s1)
		dust(xx, yy, ss * s2)
		discs.push({ x: xx, y: yy, s: ss })
	}

	p.draw = (): void => {
		if (attempt >= attempts) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		const start = performance.now()
		p.push()
		p.scale(unit)
		while (attempt < attempts && performance.now() - start < FRAME_BUDGET) {
			place()
			attempt++
		}
		p.pop()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		ctx.canvas.dataset.done = "false"
		// Drawn in a space where the short side of the canvas is 960 units
		unit = p.min(p.width, p.height) / 960
		p.background("#5A5B56")
		detAng = p.random(0.03, 0.04) * 0.06
		p.random()
		discs = []
		attempt = 0
		attempts = p.floor(
			(60 * (p.width * p.height)) / p.min(p.width, p.height) ** 2,
		)
		p.loop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "tetan",
	})
}

new p5(sketch)
