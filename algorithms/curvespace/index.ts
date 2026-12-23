import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

type Attractor = {
	x: number
	y: number
	s: number
	p: number
}

const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let pointers: Attractor[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		ctx.globalCompositeOperation = "source-over"
		p.background("#1C1528")
		const unit = p.min(p.width, p.height) / 960
		const span = p.min(p.width, p.height)

		ctx.globalCompositeOperation = "lighter"

		// Grid of dots, cells are square on any canvas
		const cc = p.floor(p.random(30, 80))
		const s = p.width / cc
		const rows = p.max(1, p.round(p.height / s))
		const sy = p.height / rows
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cc; i++) {
				ctx.fillStyle = rcol(50)
				ctx.fillRect(
					(i + 0.5) * s - unit / 2,
					(j + 0.5) * sy - unit / 2,
					unit,
					unit,
				)
			}
		}

		pointers = []
		const c = p.floor(p.random(4, 10))
		for (let i = 0; i < c; i++) {
			const ss = span * p.random(0.8)
			const xx = p.random(ss * 0.5, p.width - ss * 0.5)
			const yy = p.random(ss * 0.5, p.height - ss * 0.5)
			const pp = p.random(1) < 0.5 ? p.random(1, 10) : 1 / p.random(1, 10)
			pointers.push({ x: xx, y: yy, s: ss, p: pp })
		}

		ctx.lineWidth = unit
		for (const pointer of pointers) {
			ctx.strokeStyle = rcol(20)
			ctx.beginPath()
			ctx.arc(pointer.x, pointer.y, pointer.s / 2, 0, p.TWO_PI)
			ctx.stroke()
		}

		// Original resolution: 3 vertices per pixel of a 960 px line
		const resX = p.ceil((p.width * 3) / unit)
		const resY = p.ceil((p.height * 3) / unit)

		for (let i = 1; i < cc; i++) {
			const xx = p.map(i, 0, cc, 0, p.width)
			ctx.strokeStyle = rcol(40)
			ctx.beginPath()
			for (let k = 0; k < resY; k++) {
				const yy = p.map(k, 0, resY, 0, p.height)
				const [x, y] = def(xx, yy)
				if (k === 0) ctx.moveTo(x, y)
				else ctx.lineTo(x, y)
			}
			ctx.stroke()
		}

		for (let i = 1; i < rows; i++) {
			const yy = p.map(i, 0, rows, 0, p.height)
			ctx.strokeStyle = rcol(40)
			ctx.beginPath()
			for (let k = 0; k < resX; k++) {
				const xx = p.map(k, 0, resX, 0, p.width)
				const [x, y] = def(xx, yy)
				if (k === 0) ctx.moveTo(x, y)
				else ctx.lineTo(x, y)
			}
			ctx.stroke()
		}

		ctx.globalCompositeOperation = "source-over"
	}

	// Pushes a point away from every attractor it falls into
	const def = (x: number, y: number): [number, number] => {
		let dx = 0
		let dy = 0
		for (const pointer of pointers) {
			const dis = Math.hypot(x - pointer.x, y - pointer.y)
			const r = pointer.s * 0.5
			if (dis < r) {
				const v = (1 - (dis / r) ** pointer.p) * r
				const ang = Math.atan2(pointer.y - y, pointer.x - x)
				dx += Math.cos(ang) * v
				dy += Math.sin(ang) * v
			}
		}
		return [x + dx, y + dy]
	}

	const rcol = (alpha: number): string => {
		const [r, g, b] = rgbColors[p.floor(p.random(rgbColors.length))]
		return `rgba(${r},${g},${b},${alpha / 255})`
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "curvespace",
	})
}

new p5(sketch)
