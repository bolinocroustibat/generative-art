import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to the canvas
const SPACE = 960
// Ribbons drawn per frame
const RIBBONS_PER_FRAME = 2
const RIBBONS = 40

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ribbon = 0
	let desAng = 0
	let smoothing = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const setDone = (value: string): void => {
		const gl = p.drawingContext as WebGLRenderingContext
		const canvas = gl.canvas
		if (canvas instanceof HTMLCanvasElement) canvas.dataset.done = value
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.background("#E4E6E4")
		p.random(1000)
		p.random(0.1)
		desAng = p.random(p.TWO_PI)
		smoothing = p.random(1) * p.random(1)
		ribbon = 0
		setDone("false")
		p.loop()
	}

	p.draw = (): void => {
		if (colors.length === 0 || ribbon >= RIBBONS) return
		const scale = p.min(p.width, p.height) / SPACE
		p.push()
		p.scale(scale)
		p.translate(-SPACE / 2, -SPACE / 2)
		p.strokeWeight(1)
		for (let k = 0; k < RIBBONS_PER_FRAME && ribbon < RIBBONS; k++) {
			drawRibbon()
			ribbon++
		}
		p.pop()
		if (ribbon >= RIBBONS) {
			setDone("true")
			p.noLoop()
		}
	}

	// Two noise-steered walkers joined by a line at every step, their trails drawn in white and black
	const drawRibbon = (): void => {
		let x1 = p.random(SPACE)
		let y1 = p.random(SPACE)
		let x2 = p.random(SPACE)
		let y2 = p.random(SPACE)
		const det1 = p.random(0.2) * p.random(1) * p.random(1)
		const des1 = p.random(1000)
		const det2 = p.random(0.2) * p.random(1) * p.random(1)
		const des2 = p.random(1000)

		const sx1 = p.lerp(x1, x2, smoothing)
		const sx2 = p.lerp(x2, sx1, smoothing)
		const sy1 = p.lerp(y1, y2, smoothing)
		const sy2 = p.lerp(y2, sy1, smoothing)
		x1 = sx1
		x2 = sx2
		y1 = sy1
		y2 = sy2

		const amp = p.random(1)
		const amp1 = p.random(10) * amp
		const amp2 = p.random(10) * amp

		const ic1 = p.random(colors.length)
		const dc1 =
			p.random(0.002) * p.random(0.1, 1) * p.random(0.1, 1) * p.random(0.1, 1)
		const ic2 = p.random(colors.length)
		const dc2 =
			p.random(0.002) * p.random(0.1, 1) * p.random(0.1, 1) * p.random(0.1, 1)

		const vel = 0.071 * p.random(0.8, 2)
		const lar = p.random(1000, 10000) * p.random(1) * p.random(1)

		const black = p.color(0)
		const white = p.color(255, 20)
		const shadow = p.color(0, 30)

		p.noFill()
		p.beginShape(p.LINES)
		for (let i = 0; i < lar; i++) {
			const shade = Math.cos(i * Math.PI * 0.1) * 0.08 + 0.08
			p.stroke(
				p.lerpColor(
					getInterpolatedColor(p, colors, ic1 + dc1 * i),
					black,
					shade,
				),
			)
			p.vertex(x1, y1)
			p.stroke(
				p.lerpColor(
					getInterpolatedColor(p, colors, ic2 + dc2 * i),
					black,
					shade,
				),
			)
			p.vertex(x2, y2)

			const ang1 =
				desAng +
				simplexNoise(des1 + x1 * det1, des1 + y1 * det1) * p.TWO_PI * amp1
			const ang2 =
				desAng +
				simplexNoise(des2 + x2 * det2, des2 + y2 * det2) * p.TWO_PI * amp2
			const ax1 = x1
			const ay1 = y1
			const ax2 = x2
			const ay2 = y2
			x1 += Math.cos(ang1) * vel
			y1 += Math.sin(ang1) * vel
			x2 += Math.cos(ang2) * vel
			y2 += Math.sin(ang2) * vel

			if (i < lar - 2) {
				p.stroke(white)
				p.vertex(ax1, ay1)
				p.vertex(x1, y1)
				p.stroke(shadow)
				p.vertex(ax2, ay2)
				p.vertex(x2, y2)
			}
		}
		p.endShape()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "magik5",
	})
}

new p5(sketch)
