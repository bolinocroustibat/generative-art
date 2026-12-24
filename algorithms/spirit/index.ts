import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, fitted to the canvas
const SPACE = 960
const AMP_DEF = 18

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D
	let detDes = 0
	let desDes = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	// Simplex displacement, biased toward the top left
	const def = (x: number, y: number): [number, number] => {
		const xx =
			x +
			(simplexNoise(desDes + detDes * x, desDes + detDes * y, 999) * 2 - 1) *
				AMP_DEF
		const yy =
			y +
			(simplexNoise(desDes + detDes * xx, desDes + detDes * y, 111) * 2 - 1) *
				AMP_DEF
		return [xx, yy]
	}

	const strokeOf = (alpha: number): string => {
		const c = getRandomColor(p, colors)
		return `rgba(${p.red(c)},${p.green(c)},${p.blue(c)},${alpha / 255})`
	}

	// A fan of sine waves along a line, each rotated a little further around it
	const linee = (x1: number, y1: number, x2: number, y2: number): void => {
		const lar = p.dist(x1, y1, x2, y2)
		const ang = Math.atan2(y2 - y1, x2 - x1)
		const amp = lar * p.random(0.3, 0.8) * 0.4 * p.random(1, 3)
		const turns = p.floor(p.random(4, 14))
		const cc = p.floor(p.random(160, 200) * 1.5)
		const da = p.TWO_PI / cc
		const c = def(SPACE * 0.5, SPACE * 0.5)
		const cenX = c[0] - SPACE * 0.5
		const res = Math.floor(lar * 2)
		for (let k = 0; k < cc; k++) {
			const a = ang + p.HALF_PI + k * da
			const ca = Math.cos(a) * amp
			const sa = Math.sin(a) * amp
			ctx.beginPath()
			for (let j = 0; j <= res; j++) {
				const v = j / res
				const des = Math.sin(v * Math.PI) * Math.sin(v * turns * Math.PI)
				const d = def(
					x1 + (x2 - x1) * v + ca * des,
					y1 + (y2 - y1) * v + sa * des,
				)
				if (j === 0) ctx.moveTo(d[0] - cenX, d[1] - cenX)
				else ctx.lineTo(d[0] - cenX, d[1] - cenX)
			}
			ctx.stroke()
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)
		ctx.save()
		const s = p.min(p.width, p.height) / SPACE
		ctx.translate((p.width - SPACE * s) / 2, (p.height - SPACE * s) / 2)
		ctx.scale(s, s)
		ctx.globalCompositeOperation = "lighter"
		ctx.lineWidth = 1
		ctx.lineJoin = "round"

		p.random(0.0012, 0.002)
		p.random(10000)
		detDes = p.random(0.0006, 0.001) * 8
		desDes = p.random(10000)

		ctx.strokeStyle = strokeOf(40)
		linee(0, SPACE * 0.5, SPACE, SPACE * 0.5)
		ctx.strokeStyle = strokeOf(40)
		linee(SPACE * 0.5, 0, SPACE * 0.5, SPACE)
		ctx.strokeStyle = strokeOf(26)
		linee(0, 0, SPACE, SPACE)
		linee(0, SPACE, SPACE, 0)
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "spirit",
	})
}

new p5(sketch)
