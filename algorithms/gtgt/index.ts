import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 px wide
const DESIGN_SIZE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)

		const unit = p.min(p.width, p.height) / DESIGN_SIZE
		const virtualWidth = p.width / unit
		const virtualHeight = p.height / unit

		const div = p.floor(p.random(2, 100))
		const ss = DESIGN_SIZE / div
		const cols = p.ceil(virtualWidth / ss)
		const rows = p.ceil(virtualHeight / ss)

		const det = p.random(0.1)
		const des = p.random(10000)

		p.push()
		p.scale(unit)
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				const xx = i * ss
				const yy = j * ss
				const c1 = rcol()
				let c2 = rcol()
				while (colors.length > 1 && c1 === c2) c2 = rcol()
				// Set on the context: p.fill(c1) is skipped when c1 equals the last p.fill, and the
				// square would then take the previous tile's gradient
				ctx.fillStyle = c1
				ctx.fillRect(xx, yy, ss + 0.5, ss + 0.5)

				const mid = p.lerpColor(p.color(c2), p.color(c1), 0.5)
				// Both triangles share the top edge in c2 and fade to the mix at the bottom
				const gradient = ctx.createLinearGradient(0, yy, 0, yy + ss + 0.5)
				gradient.addColorStop(0, c2)
				gradient.addColorStop(1, mid.toString())
				ctx.fillStyle = gradient
				ctx.beginPath()
				ctx.moveTo(xx, yy)
				ctx.lineTo(xx + ss + 0.5, yy)
				if (p.noise(des + xx * det, des + yy * det) < 0.5) {
					ctx.lineTo(xx, yy + ss + 0.5)
				} else {
					ctx.lineTo(xx + ss + 0.5, yy + ss)
				}
				ctx.closePath()
				ctx.fill()
			}
		}
		p.pop()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "gtgt",
	})
}

new p5(sketch)
