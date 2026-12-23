import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []
	// Drawing goes to a CPU-backed layer, copied to the canvas at the end
	let ctx: CanvasRenderingContext2D
	let screen: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		screen = p.drawingContext as CanvasRenderingContext2D
		const layer = document.createElement("canvas")
		layer.width = screen.canvas.width
		layer.height = screen.canvas.height
		const layerContext = layer.getContext("2d", { willReadFrequently: true })
		if (!layerContext) throw new Error("2D context unavailable")
		ctx = layerContext
		ctx.setTransform(layer.width / p.width, 0, 0, layer.height / p.height, 0, 0)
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
		// Processing sketch was 960 px wide
		const span = p.min(p.width, p.height)
		const unit = span / 960
		ctx.fillStyle = rgba(rcol(), 255)
		ctx.fillRect(0, 0, p.width, p.height)

		const cc = p.floor(p.random(8, 45))
		const sep = span / cc
		const cols = p.ceil(p.width / sep)
		const rows = p.ceil(p.height / sep)

		let col = rcol()
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				if (p.random(1) * p.random(0.5, 1) < 0.02) col = rcol()
				const alt = rcol()
				ctx.fillStyle = rgba(lerp(col, alt, p.random(0.2)), 255)
				// Slight overlap hides antialiasing seams between cells
				ctx.fillRect(i * sep, j * sep, sep + 0.5, sep + 0.5)
			}
		}

		// Area-scaled count of specks
		const specks = p.round((300000 * p.width * p.height) / (span * span))
		for (let i = 0; i < specks; i++) {
			const xx = p.random(p.width)
			const yy = p.random(p.height)
			const ss = span * p.random(0.001)
			const c = lerp(rcol(), [255, 255, 255], p.random(1))
			ctx.fillStyle = rgba(c, p.random(255))
			ctx.beginPath()
			ctx.ellipse(xx, yy, ss / 2, ss / 2, 0, 0, p.TWO_PI)
			ctx.fill()
		}

		// Squares with a vertical blend between two colors
		const cd = p.floor(p.random(10, 40))
		for (let i = 0; i < cd; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = sep * p.floor(p.random(1, p.random(1, 12)))
			const top = rgba(rcol(), p.random(p.random(255), 255))
			const bottom = rgba(rcol(), p.random(p.random(255), 255))
			const gradient = ctx.createLinearGradient(0, y - s * 0.5, 0, y + s * 0.5)
			gradient.addColorStop(0, top)
			gradient.addColorStop(1, bottom)
			ctx.fillStyle = gradient
			ctx.fillRect(x - s * 0.5, y - s * 0.5, s, s)
		}

		// Random walks along the grid
		ctx.lineWidth = 2 * unit
		ctx.lineCap = "round"
		for (let i = 0; i < 10; i++) {
			let x = p.random(p.width)
			let y = p.random(p.height)
			x -= x % sep
			y -= y % sep
			let a = p.floor(p.random(4)) * p.HALF_PI
			let ax = x
			let ay = y
			const shade = p.random(1) < 0.5 ? 0 : 255
			ctx.strokeStyle = `rgba(${shade},${shade},${shade},${200 / 255})`
			for (let j = 0; j < 100; j++) {
				// Java's int() truncates toward zero
				a += Math.trunc(p.random(-2, 2)) * p.HALF_PI
				x += Math.cos(a) * sep
				y += Math.sin(a) * sep
				ctx.beginPath()
				ctx.moveTo(ax, ay)
				ctx.lineTo(x, y)
				ctx.stroke()
				ax = x
				ay = y
			}
		}

		for (let i = 0; i < 20; i++) {
			let x = p.random(p.width)
			let y = p.random(p.height)
			const s = sep * 0.4
			x -= x % sep
			x += sep * 0.5
			y -= y % sep
			y += sep * 0.5
			ctx.fillStyle = rgba(rcol(), 255)
			ctx.beginPath()
			ctx.ellipse(x, y, s / 2, s / 2, 0, 0, p.TWO_PI)
			ctx.fill()
		}

		// In the original, 1 / int(random(2, 8)) is an integer division that gives 0,
		// so these bars have no width or no height and never show; only the random calls remain
		for (let i = 0; i < 100; i++) {
			p.random(p.width)
			p.random(p.height)
			p.random(0.1)
			p.random(1)
			p.random(2, 8)
			rcol()
		}

		screen.drawImage(ctx.canvas, 0, 0, p.width, p.height)
	}

	const lerp = (c1: Rgb, c2: Rgb, t: number): Rgb => {
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	const rgba = (rgb: Rgb, alpha: number): string => {
		return `rgba(${rgb[0] | 0},${rgb[1] | 0},${rgb[2] | 0},${alpha / 255})`
	}

	const rcol = (): Rgb => {
		return rgbColors[p.floor(p.random(rgbColors.length))]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "darlyn",
	})
}

new p5(sketch)
