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
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)
		// The Processing sketch was 960 px wide
		const unit = p.width / 960

		ctx.lineWidth = 1
		ctx.lineCap = "round"
		for (let j = 0; j < 6; j++) {
			// Two walkers joined by a line, sweeping the canvas
			let x1 = p.random(p.width)
			let y1 = p.random(p.height)
			let x2 = p.random(p.width)
			let y2 = p.random(p.height)
			const det1 = p.random(0.04) / unit
			const des1 = p.random(1000)
			const det2 = p.random(0.04) / unit
			const des2 = p.random(1000)

			x1 = p.lerp(x1, x2, 0.2)
			x2 = p.lerp(x2, x1, 0.2)
			y1 = p.lerp(y1, y2, 0.2)
			y2 = p.lerp(y2, y1, 0.2)

			const amp1 = p.random(10)
			const amp2 = p.random(10)

			const ic = p.random(rgbColors.length)
			const dc =
				(p.random(0.2) * p.random(1) * p.random(1) * p.random(1)) / unit

			p.noiseDetail(1)
			const vel = 0.71
			const lar = 10000 * unit

			for (let i = 0; i < lar; i++) {
				ctx.strokeStyle = rgb(getColor(ic + dc * i))
				ctx.beginPath()
				ctx.moveTo(x1, y1)
				ctx.lineTo(x2, y2)
				ctx.stroke()

				const ang1 =
					p.noise(des1 + x1 * det1, des1 + y1 * det1) * p.TWO_PI * amp1
				const ang2 =
					p.noise(des2 + x2 * det2, des2 + y2 * det2) * p.TWO_PI * amp2

				x1 += Math.cos(ang1) * vel
				y1 += Math.sin(ang1) * vel
				x2 += Math.cos(ang2) * vel
				y2 += Math.sin(ang2) * vel
			}
		}

		applyProcessingFilter(p, post)
	}

	const rgb = (c: Rgb): string => `rgb(${c[0]},${c[1]},${c[2]})`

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
		algorithmName: "magik",
	})
}

new p5(sketch)
