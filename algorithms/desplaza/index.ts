import p5 from "p5"
import {
	applyProcessingFilter,
	createProcessingFilter,
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import postSource from "./post.frag?raw"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let post: p5.Shader
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		post = createProcessingFilter(p, postSource)
		seed = p.floor(p.random(999999))
	}

	// The original redraws the grid every frame: the noise drifts with time
	p.draw = (): void => {
		if (colors.length === 0 || !post) return
		generate()
		applyProcessingFilter(p, post)
	}

	const generate = (): void => {
		const time = p.millis() * 0.001

		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(10)

		// The original was 720 x 720
		const span = p.min(p.width, p.height)
		const unit = span / 720

		const cc = p.floor(p.random(100) * p.random(1))
		const ss = span / p.max(cc, 1)
		const cols = p.ceil(p.width / ss)
		const rows = p.ceil(p.height / ss)
		const amp = p.random(p.random(0.8, 1), 1)
		p.noStroke()
		const ds = p.random(10000)
		const ts = (p.random(0.01) * p.random(1)) / unit
		const da = p.random(10000)
		const ta = (p.random(0.01) * p.random(1)) / unit
		const dw = p.random(10000)
		const tw = (p.random(0.01) * p.random(1)) / unit
		const dh = p.random(10000)
		const th = (p.random(0.01) * p.random(1)) / unit
		const dhc1 = p.random(10000)
		const thc1 = (p.random(0.01) * p.random(1)) / unit
		const dhc2 = p.random(10000)
		const thc2 = (p.random(0.01) * p.random(1)) / unit
		const angTime = time * p.random(1) * p.random(1)
		p.noiseDetail(2, 0.5)
		for (let j = 0; j < rows + 1; j++) {
			for (let i = 0; i < cols + 1; i++) {
				const xx = (i + 0.5) * ss
				const yy = (j + 0.5) * ss
				const ww = ss * (0.1 + p.noise(dw + xx * tw, dw + yy * tw)) ** 0.5 * 5
				const hh = ss * (0.1 + p.noise(dh + xx * th, dh + yy * th)) ** 0.5 * 1
				const ang = p.noise(da + xx * ta, da + yy * ta, angTime) * p.TAU * 4

				const c1 = getInterpolatedColor(
					p,
					colors,
					p.noise(dhc1 + xx * thc1, dhc1 + yy * thc1, angTime) *
						colors.length *
						10,
				)
				const c2 = getInterpolatedColor(
					p,
					colors,
					p.noise(dhc2 + xx * thc2, dhc2 + yy * thc2, angTime) *
						colors.length *
						10,
				)
				const n =
					1 - p.noise(ds + xx * ts, ds + yy * ts, time * p.random(1)) ** 2
				// The original picks a fill here that the gradient then replaces
				p.random(colors.length)
				const w = ww * amp * n * 0.5
				const h = hh * amp * n * 0.5

				// Rotated bar fading from c1 on its +x side to c2 on its -x side
				const ca = Math.cos(ang)
				const sa = Math.sin(ang)
				const gradient = ctx.createLinearGradient(
					xx + ca * w,
					yy + sa * w,
					xx - ca * w,
					yy - sa * w,
				)
				gradient.addColorStop(0, c1.toString("rgba"))
				gradient.addColorStop(1, c2.toString("rgba"))
				ctx.fillStyle = gradient
				ctx.beginPath()
				ctx.moveTo(xx + ca * w + sa * h, yy + sa * w - ca * h)
				ctx.lineTo(xx + ca * w - sa * h, yy + sa * w + ca * h)
				ctx.lineTo(xx - ca * w - sa * h, yy - sa * w + ca * h)
				ctx.lineTo(xx - ca * w + sa * h, yy - sa * w - ca * h)
				ctx.closePath()
				ctx.fill()
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
		},
		algorithmName: "desplaza",
	})
}

new p5(sketch)
