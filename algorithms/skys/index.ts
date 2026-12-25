import p5 from "p5"
import brushUrl from "../../data/images/brush/brush.png?url"
import { createBrushTinter } from "../../helpers/brush2020.ts"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import blurSource from "./blur.frag?raw"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SPACE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let brush: p5.Image
	let brushElement: HTMLImageElement
	let blur: p5.Shader
	let mask: p5.Graphics | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		brush = await p.loadImage(brushUrl)
		brushElement = new Image()
		brushElement.src = brushUrl
		await brushElement.decode()
		blur = p.createFilterShader(blurSource)
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (value: number): p5.Color => {
		const n = colors.length
		const v = Math.abs(value) % n
		const c1 = p.color(colors[Math.floor(v) % n])
		const c2 = p.color(colors[Math.floor(v + 1) % n])
		return p.lerpColor(c1, c2, (v % 1) ** 0.6)
	}

	// Random colored blots: each channel sets how much that channel gets blurred
	const createMask = (): p5.Graphics => {
		const g = p.createGraphics(p.width, p.height)
		g.pixelDensity(1)
		g.background(20)
		const ctx = g.drawingContext as CanvasRenderingContext2D
		const tinter = createBrushTinter([brushElement], 256)
		const s = p.max(p.width, p.height) / SPACE
		ctx.save()
		ctx.translate((p.width - SPACE * s) / 2, (p.height - SPACE * s) / 2)
		ctx.scale(s, s)
		for (let i = 0; i < 100; i++) {
			const xx = Math.random() * SPACE
			const yy = Math.random() * SPACE
			const ss = SPACE * Math.random() * 0.8 * Math.random()
			const img = tinter(
				0,
				Math.random() * 255,
				Math.random() * 255,
				Math.random() * 255,
			)
			ctx.globalAlpha = Math.random()
			ctx.drawImage(img, xx - ss / 2, yy - ss / 2, ss, ss)
		}
		ctx.restore()
		return g
	}

	const generate = (): void => {
		// The blur mask changes on every run, even with the same seed
		mask?.remove()
		mask = createMask()

		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(getRandomColor(p, colors))
		p.push()
		p.scale(p.max(p.width, p.height) / SPACE)
		p.translate(-SPACE / 2, -SPACE / 2)
		const gl = p.drawingContext as WebGL2RenderingContext
		gl.disable(gl.DEPTH_TEST)
		p.noStroke()
		p.imageMode(p.CENTER)

		// Horizontal cloud bands, denser and flatter toward the top
		const ic = p.random(colors.length)
		const ac = p.random(0.2, 1.2)
		for (let i = 0; i < 1000; i++) {
			const xx = p.random(SPACE)
			const val = p.random(1) * p.random(1)
			const yy = SPACE * val
			const ww = SPACE * p.random(0.7, 1.4)
			const hh = SPACE * p.random(0.1, 0.5) * p.random(0.2 + val)
			const c = getColor(i * ac + ic)
			p.tint(p.red(c), p.green(c), p.blue(c), p.random(180))
			p.image(brush, xx, yy, ww, hh)
		}
		p.noTint()
		gl.enable(gl.DEPTH_TEST)
		p.pop()

		// Growing blur passes, horizontal then vertical
		blur.setUniform("mask", mask)
		const it = p.random(100)
		const dt = p.random(0.01)
		for (let i = 0; i < 8; i++) {
			blur.setUniform("time", it + i * dt)
			const blurAmp = 0.0001 + i * 0.0006
			blur.setUniform("direction", [blurAmp, 0])
			p.filter(blur)
			blur.setUniform("direction", [0, blurAmp * p.random(0.5, 1)])
			p.filter(blur)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "skys",
	})
}

new p5(sketch)
