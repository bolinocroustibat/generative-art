import p5 from "p5"
import {
	applyProcessingFilter,
	createProcessingFilter,
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import postSource from "./post.frag?raw"

type Rgb = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let post: p5.Shader

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		post = createProcessingFilter(p, postSource)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		const time = p.millis() * 0.001

		// The original picks these before seeding, so every render differs
		const des = p.random(1000)
		const det = p.random(0.001)

		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background("#FBECE7")

		p.noiseDetail(2)
		p.noStroke()
		const black: Rgb = [0, 0, 0]
		const white: Rgb = [255, 255, 255]
		const red: Rgb = [255, 0, 0]
		const cc = p.floor(p.random(80, 300))
		for (let i = 0; i < cc; i++) {
			const xx = p.random(p.width)
			let yy = p.map(i, 0, cc, 0, p.height * 1.6)
			const ms = p.cos(time * p.random(1)) * p.random(0.1)
			let ss = p.width * p.random(0.6)
			const fs = p.random(0.8, 1.4)
			yy -= p.map(ss, 0, p.width * 0.6, 0.1, 4)
			ss =
				(p.noise(det + xx * des, det + yy * des) + (0.1 + ms)) * p.width * 0.5

			rcol() // the original sets an unused fill here
			arc2(xx, yy, ss, 0, getColor(p.random(rgbColors.length)), 255, 240)

			arc2(xx, yy, ss, ss * 0.2, rcol(), 60, 0)
			arc2(xx, yy, ss, ss * 1.2, black, 20, 0)
			arc2(xx, yy, ss, ss * 1.6, black, 20, 0)

			arc2(xx - ss * 0.1, yy + ss * 0.05, ss * 0.1, 0, red, 0, 20)
			arc2(xx + ss * 0.1, yy + ss * 0.05, ss * 0.1, 0, red, 0, 20)

			ellipse(
				xx - ss * 0.1 * fs,
				yy,
				ss * 0.02 * fs,
				ss * 0.03 * fs,
				black,
				220,
			)
			ellipse(
				xx + ss * 0.1 * fs,
				yy,
				ss * 0.02 * fs,
				ss * 0.03 * fs,
				black,
				220,
			)
			const mouthY = yy + ss * p.random(0.01, 0.03) * fs
			const mouthH = ss * 0.03 * p.random(0.4, 1.8) * fs
			ellipse(xx, mouthY, ss * 0.04, mouthH, black, 220)

			ellipse(xx, yy, ss * 0.1, ss * 0.1, white, 40)
			arc2(xx, yy, ss * 0.1, ss * 0.4, white, 40, 0)
		}

		applyProcessingFilter(p, post)
	}

	const ellipse = (
		x: number,
		y: number,
		w: number,
		h: number,
		col: Rgb,
		alpha: number,
	): void => {
		ctx.fillStyle = rgba(col, alpha)
		ctx.beginPath()
		ctx.ellipse(x, y, Math.abs(w) * 0.5, Math.abs(h) * 0.5, 0, 0, p.TWO_PI)
		ctx.fill()
	}

	// Full ring between diameters s1 (alpha alp1) and s2 (alpha alp2), with a linear fade
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: Rgb,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = Math.abs(s1) * 0.5
		const r2 = Math.abs(s2) * 0.5
		if (r1 === r2) return
		const inner = Math.min(r1, r2)
		const outer = Math.max(r1, r2)
		const gradient = ctx.createRadialGradient(x, y, inner, x, y, outer)
		gradient.addColorStop(0, rgba(col, r1 < r2 ? alp1 : alp2))
		gradient.addColorStop(1, rgba(col, r1 < r2 ? alp2 : alp1))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, outer, 0, p.TWO_PI)
		if (inner > 0) ctx.arc(x, y, inner, p.TWO_PI, 0, true)
		ctx.fill()
	}

	const rgba = (col: Rgb, alpha: number): string => {
		return `rgba(${col[0]},${col[1]},${col[2]},${alpha / 255})`
	}

	const rcol = (): Rgb => {
		return rgbColors[p.floor(p.random(rgbColors.length))]
	}

	const getColor = (value: number): Rgb => {
		const n = rgbColors.length
		const v = Math.abs(value) % n
		const c1 = rgbColors[p.floor(v % n)]
		const c2 = rgbColors[p.floor((v + 1) % n)]
		const t = v % 1
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "caritas",
	})
}

new p5(sketch)
