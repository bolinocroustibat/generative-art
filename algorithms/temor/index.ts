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
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let post: p5.Shader

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		post = createProcessingFilter(p, postSource)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)

		// The original is 6500 px wide: every size is relative to the canvas
		const size = p.max(p.width, p.height)
		const scale = size / 960
		const white: Rgb = [255, 255, 255]

		for (let j = 0; j < 6; j++) {
			for (let i = 0; i < 100; i++) {
				const x = p.random(p.width)
				const y = p.random(p.height)
				const s = size * p.random(0.04) * p.random(1) * p.random(1)
				const a = p.random(p.TAU)
				const d = s * p.random(2, p.random(30))
				const ca = Math.cos(a)
				const sa = Math.sin(a)
				const px = Math.cos(a + p.HALF_PI) * s * 0.1
				const py = Math.sin(a + p.HALF_PI) * s * 0.1

				// Thin bar fading from one color to another along its length
				const c1 = rcol()
				const c2 = rcol()
				const gradient = ctx.createLinearGradient(
					x - ca * d,
					y - sa * d,
					x + ca * d,
					y + sa * d,
				)
				gradient.addColorStop(0, rgba(c1, 255))
				gradient.addColorStop(1, rgba(c2, 255))
				ctx.fillStyle = gradient
				ctx.beginPath()
				ctx.moveTo(x - ca * d - px, y - sa * d - py)
				ctx.lineTo(x - ca * d + px, y - sa * d + py)
				ctx.lineTo(x + ca * d + px, y + sa * d + py)
				ctx.lineTo(x + ca * d - px, y + sa * d - py)
				ctx.closePath()
				ctx.fill()

				ctx.fillStyle = rgba(rcol(), 255)
				ctx.beginPath()
				ctx.arc(x, y, s * 0.5, 0, p.TAU)
				ctx.fill()
				arc2(x, y, s, s * 2, white, 20, 0)
			}

			let x1 = p.random(p.width)
			let y1 = p.random(p.height)
			let x2 = p.random(p.width)
			let y2 = p.random(p.height)
			const det1 = p.random(0.01) / scale
			const des1 = p.random(1000)
			const det2 = p.random(0.01) / scale
			const des2 = p.random(1000)

			const amp1 = p.random(10)
			const amp2 = p.random(10)

			const ic = p.random(rgbColors.length)
			const dc = (p.random(0.02) * p.random(1) * p.random(1)) / scale

			p.noiseDetail(1)

			const vel = 0.71
			const lar = 10000 * scale

			ctx.lineWidth = 1
			for (let i = 0; i < lar; i++) {
				ctx.strokeStyle = rgba(getColor(ic + dc * i), 255)
				ctx.beginPath()
				ctx.moveTo(x1, y1)
				ctx.lineTo(x2, y2)
				ctx.stroke()

				const ang1 = p.noise(des1 + x1 * det1, des1 + y1 * det1) * p.TAU * amp1
				const ang2 = p.noise(des2 + x2 * det2, des2 + y2 * det2) * p.TAU * amp2

				x1 += Math.cos(ang1) * vel
				y1 += Math.sin(ang1) * vel
				x2 += Math.cos(ang2) * vel
				y2 += Math.sin(ang2) * vel
			}
		}

		applyProcessingFilter(p, post)
	}

	// Ring between diameters s1 (alpha alp1) and s2 (alpha alp2), with a linear fade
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
		ctx.arc(x, y, outer, 0, p.TAU)
		if (inner > 0) ctx.arc(x, y, inner, p.TAU, 0, true)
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
		algorithmName: "temor",
	})
}

new p5(sketch)
