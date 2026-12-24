import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgb: [number, number, number][] = []
	let ctx: CanvasRenderingContext2D
	// The Processing sketch was 960 x 960
	let unit = 1
	let gri = 20
	let gy = 0
	let det1 = 0
	let des1 = 0
	let det2 = 0
	let des2 = 0
	let det3 = 0
	let des3 = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.canvas.dataset.done = "false"
		colors = await getColorPalette()
		rgb = colors.map((hex) => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	// About 250 000 short lines: draw them a band of rows per frame
	p.draw = (): void => {
		if (rgb.length === 0) return
		const step = gri * 0.1
		const end = gy + step * 20
		ctx.save()
		ctx.lineWidth = unit
		for (; gy < end && gy < p.height + gri; gy += step) {
			for (let gx = -gri; gx < p.width + gri; gx += step) {
				const xx = gx + gri * 0.5
				const yy = gy + gri * 0.5
				const an = p.noise(des1 + xx * det1, des1 + yy * det1) * p.TAU * 2
				const dd = p.noise(des2 + xx * det2, des2 + yy * det2) * gri
				const x1 = p.constrain(xx, 0, p.width)
				const y1 = p.constrain(yy, 0, p.height)
				const x2 = p.constrain(xx + p.cos(an) * dd, 0, p.width)
				const y2 = p.constrain(yy + p.sin(an) * dd, 0, p.height)
				const v = p.noise(des3 + xx * det3, des3 + yy * det3) * rgb.length * 20
				const alpha = p.random(120) * p.random(0.2, 1)
				ctx.strokeStyle = getColor(v, alpha)
				ctx.beginPath()
				ctx.moveTo(x1, y1)
				ctx.lineTo(x2, y2)
				ctx.stroke()
			}
		}
		ctx.restore()
		if (gy >= p.height + gri) {
			p.noLoop()
			// Marks the canvas so captures can wait for the complete image
			ctx.canvas.dataset.done = "true"
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width, p.height) / 960

		p.background(getRandomColor(p, colors))
		p.stroke(0, 8)
		p.fill(getRandomColor(p, colors))
		p.rect(0, 0, p.width, p.height)

		gri = 20 * unit
		det1 = p.random(0.01) / unit
		des1 = p.random(1000)
		det2 = p.random(0.01) / unit
		des2 = p.random(1000)
		det3 = p.random(det1) * p.random(0.1)
		des3 = p.random(1000)

		gy = -gri
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	// Same as getColor() in the original, as a CSS string
	const getColor = (value: number, alpha: number): string => {
		const n = rgb.length
		const v = Math.abs(value) % n
		const a = rgb[Math.floor(v) % n]
		const b = rgb[Math.floor(v + 1) % n]
		const t = v % 1
		const r = a[0] + (b[0] - a[0]) * t
		const g = a[1] + (b[1] - a[1]) * t
		const bl = a[2] + (b[2] - a[2]) * t
		return `rgba(${r},${g},${bl},${alpha / 255})`
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "pelines",
	})
}

new p5(sketch)
