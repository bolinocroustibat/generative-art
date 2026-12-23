import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

const CIRCLES = 150
const RINGS_PER_CIRCLE = 30
// Time spent drawing circles per frame, in milliseconds
const FRAME_BUDGET = 50

const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []
	// Drawing goes to a CPU-backed layer, copied to the canvas after each frame
	let ctx: CanvasRenderingContext2D
	let screen: CanvasRenderingContext2D
	// Processing sketch was 960 px wide
	let unit = 1
	let span = 960
	let cursor = 0
	let desAng = 0
	let detAng = 0
	let desDes = 0
	let detDes = 0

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
		span = p.min(p.width, p.height)
		unit = span / 960
		const [br, bg, bb] = rcol()
		ctx.fillStyle = `rgb(${br},${bg},${bb})`
		ctx.fillRect(0, 0, p.width, p.height)

		desAng = p.random(1000)
		detAng = (p.random(0.002, 0.01) * 0.1) / unit
		desDes = p.random(1000)
		detDes = (p.random(0.002, 0.01) * 0.1) / unit

		cursor = 0
		screen.canvas.dataset.done = "false"
		p.loop()
	}

	// Circles are drawn over several frames; the random state carries over
	p.draw = (): void => {
		if (cursor >= CIRCLES) {
			if (p.isLooping()) {
				p.noLoop()
				screen.canvas.dataset.done = "true"
			}
			return
		}
		const start = performance.now()
		while (cursor < CIRCLES && performance.now() - start < FRAME_BUDGET) {
			drawCircle()
			cursor++
		}
		screen.drawImage(ctx.canvas, 0, 0, p.width, p.height)
	}

	const drawCircle = (): void => {
		const x = p.random(p.width)
		const y = p.random(p.height)
		const s = span * p.random(1) * p.random(1) * p.random(0.5, 1)

		circle(x, y, s)
		// stroke(rcol(), 20) is set then cleared by noStroke() in the original
		rcol()
		const amp = p.random(0.04, 0.2) * p.random(0.25, 1)
		for (let j = 0; j < RINGS_PER_CIRCLE; j++) {
			const s1 = p.random(1 - amp)
			const s2 = s1 + p.random(amp)
			aro(x, y, s * s1, s * s2)
		}
	}

	const desform = (x: number, y: number): [number, number] => {
		const ang =
			simplexNoise(desAng + x * detAng, desAng + y * detAng) * p.TWO_PI * 2
		const des =
			simplexNoise(desDes + x * detDes, desDes + y * detDes) * 80 * unit
		return [x + Math.cos(ang) * des, y + Math.sin(ang) * des]
	}

	// Deformed disc as a fan of triangles: black fill, faint white edges
	const circle = (x: number, y: number, s: number): void => {
		const r = s * 0.5
		const cc = Math.floor(Math.max(8, (r * Math.PI) / unit))
		const da = p.TWO_PI / cc
		const [cx, cy] = desform(x, y)
		const outline: [number, number][] = []
		for (let i = 0; i <= cc; i++) {
			outline.push(desform(x + Math.cos(da * i) * r, y + Math.sin(da * i) * r))
		}
		ctx.fillStyle = `rgba(0,0,0,${240 / 255})`
		ctx.beginPath()
		for (let i = 1; i <= cc; i++) {
			const [x1, y1] = outline[i]
			const [x2, y2] = outline[i - 1]
			ctx.moveTo(x1, y1)
			ctx.lineTo(x2, y2)
			ctx.lineTo(cx, cy)
			ctx.closePath()
		}
		ctx.fill("nonzero")
		ctx.strokeStyle = `rgba(255,255,255,${4 / 255})`
		ctx.lineWidth = unit
		ctx.stroke()
	}

	// Ring of deformed quads, each with a random color or a slice of the palette
	const aro = (x: number, y: number, s1: number, s2: number): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const cc = Math.floor(
			Math.max(8, ((Math.max(r1, r2) * Math.PI) / unit) * p.random(0.8, 2)),
		)
		const da = p.TWO_PI / cc

		const rnd = p.random(1) < 0.7

		const ic = p.random(1)
		const dc = p.floor(p.random(1, 3)) / cc

		// Ring corners are shared by neighbor quads, so each is deformed once
		const inner: [number, number][] = []
		const outer: [number, number][] = []
		for (let i = 0; i <= cc + 1; i++) {
			const cos = Math.cos(da * i)
			const sin = Math.sin(da * i)
			inner.push(desform(x + cos * r1, y + sin * r1))
			outer.push(desform(x + cos * r2, y + sin * r2))
		}

		// Quads that share a color go into one path; colors from the palette blend
		// are rounded to 1/64 of the step between two palette colors
		const paths = new Map<string, number[]>()
		for (let i = 0; i <= cc; i++) {
			let rgb = rcol()
			if (rnd)
				rgb = getColor(
					Math.round((ic + dc * i) * 64 * rgbColors.length) /
						(64 * rgbColors.length),
				)
			if (i === 0) continue
			const key = `rgb(${rgb[0] | 0},${rgb[1] | 0},${rgb[2] | 0})`
			let quads = paths.get(key)
			if (!quads) {
				quads = []
				paths.set(key, quads)
			}
			quads.push(i)
		}
		for (const [style, quads] of paths) {
			ctx.fillStyle = style
			ctx.beginPath()
			for (const i of quads) {
				ctx.moveTo(inner[i][0], inner[i][1])
				ctx.lineTo(inner[i + 1][0], inner[i + 1][1])
				ctx.lineTo(outer[i + 1][0], outer[i + 1][1])
				ctx.lineTo(outer[i][0], outer[i][1])
				ctx.closePath()
			}
			ctx.fill()
		}
	}

	const rcol = (): Rgb => {
		return rgbColors[p.floor(p.random(rgbColors.length))]
	}

	// Position in [0, 1) mapped across the whole palette
	const getColor = (value: number): Rgb => {
		const n = rgbColors.length
		const v = Math.abs(value) % 1
		const c1 = rgbColors[Math.floor(v * n)]
		const c2 = rgbColors[(Math.floor(v * n) + 1) % n]
		const t = (v * n) % 1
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
		algorithmName: "dapo",
	})
}

new p5(sketch)
