import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// linesCirculares (2015): a thousand faint bezier ellipses of gaussian sizes and
// random tilts, all around the center of a black canvas
// The Processing sketch was 600 x 600
const BASE = 600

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

	const rcol = (alpha: number): string => {
		const c = p.color(colors[p.floor(p.random(colors.length))])
		return `rgba(${p.red(c)}, ${p.green(c)}, ${p.blue(c)}, ${alpha / 255})`
	}

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.min(p.width, p.height) / BASE
		p.background(2)
		p.push()
		p.translate(p.width / 2, p.height / 2)
		p.scale(unit)
		for (let i = 0; i < 1000; i++) {
			ctx.strokeStyle = rcol(20)
			// A zero line width would be ignored by the canvas
			ctx.lineWidth = Math.max(p.random(2), 0.01)
			ctx.fillStyle = rcol(6)
			const r1 = p.randomGaussian() * 100
			const r2 = p.randomGaussian() * 30
			const ang = p.random(p.TWO_PI)

			const widthTwoThirds = (r1 * 4) / 3
			const dx1 = p.sin(ang) * r2
			const dy1 = p.cos(ang) * r2
			const dx2 = p.cos(ang) * widthTwoThirds
			const dy2 = p.sin(ang) * widthTwoThirds

			const topCenterX = -dx1
			const topCenterY = dy1
			const bottomCenterX = dx1
			const bottomCenterY = -dy1

			ctx.beginPath()
			ctx.moveTo(bottomCenterX, bottomCenterY)
			ctx.bezierCurveTo(
				bottomCenterX + dx2,
				bottomCenterY + dy2,
				topCenterX + dx2,
				topCenterY + dy2,
				topCenterX,
				topCenterY,
			)
			ctx.bezierCurveTo(
				topCenterX - dx2,
				topCenterY - dy2,
				bottomCenterX - dx2,
				bottomCenterY - dy2,
				bottomCenterX,
				bottomCenterY,
			)
			ctx.fill()
			ctx.stroke()
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "linescirculares",
	})
}

new p5(sketch)
