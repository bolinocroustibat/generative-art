import p5 from "p5"
import {
	applyProcessingFilter,
	createProcessingFilter,
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import postSource from "./post.frag?raw"

// Moving version of temor: the same six layers of gradient bars under wide noise-driven ribbons,
// with the same blur and vignette pass. Each bar trembles slowly back and forth along its own
// axis, on its own rhythm, slipping under and out from the ribbons above it. At time 0 it is the
// still's picture; it loops.

type Rgb = [number, number, number]

type Bar = {
	x: number
	y: number
	// Unit vector along the bar
	ca: number
	sa: number
	// Shapes drawn around the origin, with their fills
	body: Path2D
	bodyFill: CanvasGradient
	dot: Path2D
	dotFill: string
	ring: Path2D | null
	ringFill: CanvasGradient | null
	// Slide along the axis: reach in pixels, turns per loop, phase
	reach: number
	turns: number
	phase: number
}

// A ribbon drawn once, cropped to its bounding box
type Ribbon = { canvas: HTMLCanvasElement; x: number; y: number }

type Layer = { bars: Bar[]; ribbon: Ribbon | null }

const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let post: p5.Shader
	let layers: Layer[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(1)
		p.frameRate(30)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		post = createProcessingFilter(p, postSource)
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		layers = []
		p.randomSeed(seed)
		p.noiseSeed(seed)

		// Every size is relative to the canvas, drawn in a 960 px space
		const size = p.max(p.width, p.height)
		const scale = size / 960
		const white: Rgb = [255, 255, 255]
		const built: Layer[] = []

		for (let j = 0; j < 6; j++) {
			const bars: Bar[] = []
			for (let i = 0; i < 100; i++) {
				const x = p.random(p.width)
				const y = p.random(p.height)
				const s = size * p.random(0.04) * p.random(1) * p.random(1)
				const a = p.random(p.TAU)
				const d = s * p.random(2, p.random(30))
				const ca = Math.cos(a)
				const sa = Math.sin(a)
				const px = Math.cos(a + p.HALF_PI) * s * 0.1
				const py = Math.sin(a + p.HALF_PI) * s * 0.1

				// Thin bar fading from one color to another along its length
				const c1 = rcol()
				const c2 = rcol()
				const bodyFill = ctx.createLinearGradient(
					-ca * d,
					-sa * d,
					ca * d,
					sa * d,
				)
				bodyFill.addColorStop(0, rgba(c1, 255))
				bodyFill.addColorStop(1, rgba(c2, 255))
				const body = new Path2D()
				body.moveTo(-ca * d - px, -sa * d - py)
				body.lineTo(-ca * d + px, -sa * d + py)
				body.lineTo(ca * d + px, sa * d + py)
				body.lineTo(ca * d - px, sa * d - py)
				body.closePath()

				const dotFill = rgba(rcol(), 255)
				const dot = new Path2D()
				dot.arc(0, 0, s * 0.5, 0, p.TAU)

				// Glow between diameters s and 2s, fading out
				let ring: Path2D | null = null
				let ringFill: CanvasGradient | null = null
				const inner = Math.abs(s) * 0.5
				const outer = Math.abs(s)
				if (inner !== outer) {
					ringFill = ctx.createRadialGradient(0, 0, inner, 0, 0, outer)
					ringFill.addColorStop(0, rgba(white, 20))
					ringFill.addColorStop(1, rgba(white, 0))
					ring = new Path2D()
					ring.arc(0, 0, outer, 0, p.TAU)
					if (inner > 0) ring.arc(0, 0, inner, p.TAU, 0, true)
				}

				bars.push({
					x,
					y,
					ca,
					sa,
					body,
					bodyFill,
					dot,
					dotFill,
					ring,
					ringFill,
					reach: d,
					turns: 1,
					phase: 0,
				})
			}

			let x1 = p.random(p.width)
			let y1 = p.random(p.height)
			let x2 = p.random(p.width)
			let y2 = p.random(p.height)
			const det1 = p.random(0.01) / scale
			const des1 = p.random(1000)
			const det2 = p.random(0.01) / scale
			const des2 = p.random(1000)

			const amp1 = p.random(10)
			const amp2 = p.random(10)

			const ic = p.random(rgbColors.length)
			const dc = (p.random(0.02) * p.random(1) * p.random(1)) / scale

			p.noiseDetail(1)

			const vel = 0.71
			const lar = 10000 * scale

			// Walk the two ends first, to size the ribbon's canvas
			const xs1 = new Float32Array(Math.ceil(lar) + 1)
			const ys1 = new Float32Array(Math.ceil(lar) + 1)
			const xs2 = new Float32Array(Math.ceil(lar) + 1)
			const ys2 = new Float32Array(Math.ceil(lar) + 1)
			let minX = Infinity
			let minY = Infinity
			let maxX = -Infinity
			let maxY = -Infinity
			let count = 0
			for (let i = 0; i < lar; i++) {
				xs1[count] = x1
				ys1[count] = y1
				xs2[count] = x2
				ys2[count] = y2
				count++
				minX = Math.min(minX, x1, x2)
				minY = Math.min(minY, y1, y2)
				maxX = Math.max(maxX, x1, x2)
				maxY = Math.max(maxY, y1, y2)

				const ang1 = p.noise(des1 + x1 * det1, des1 + y1 * det1) * p.TAU * amp1
				const ang2 = p.noise(des2 + x2 * det2, des2 + y2 * det2) * p.TAU * amp2

				x1 += Math.cos(ang1) * vel
				y1 += Math.sin(ang1) * vel
				x2 += Math.cos(ang2) * vel
				y2 += Math.sin(ang2) * vel
			}

			// Only the part on the canvas, with a pixel of margin for antialiasing
			const left = Math.max(0, Math.floor(minX) - 2)
			const top = Math.max(0, Math.floor(minY) - 2)
			const right = Math.min(p.width, Math.ceil(maxX) + 2)
			const bottom = Math.min(p.height, Math.ceil(maxY) + 2)
			let ribbon: Ribbon | null = null
			if (count > 0 && right > left && bottom > top) {
				const canvas = document.createElement("canvas")
				canvas.width = right - left
				canvas.height = bottom - top
				const rctx = canvas.getContext("2d") as CanvasRenderingContext2D
				rctx.translate(-left, -top)
				rctx.lineWidth = 1
				for (let i = 0; i < count; i++) {
					rctx.strokeStyle = rgba(getColor(ic + dc * i), 255)
					rctx.beginPath()
					rctx.moveTo(xs1[i], ys1[i])
					rctx.lineTo(xs2[i], ys2[i])
					rctx.stroke()
				}
				ribbon = { canvas, x: left, y: top }
			}
			built.push({ bars, ribbon })
		}

		// Motion only, after every random call of the still
		for (const layer of built) {
			for (const bar of layer.bars) {
				bar.reach = Math.max(2, bar.reach * p.random(0.08, 0.25))
				bar.turns = p.random(1) < 0.7 ? 1 : 2
				bar.phase = p.random(p.TAU)
			}
		}
		layers = built
	}

	p.draw = (): void => {
		if (layers.length === 0) return
		const loop = loopPhase(p)
		ctx.save()
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.fillStyle = "#000"
		ctx.fillRect(0, 0, p.width, p.height)
		for (const layer of layers) {
			for (const bar of layer.bars) {
				const slide =
					(Math.sin(loop * bar.turns + bar.phase) - Math.sin(bar.phase)) *
					bar.reach
				ctx.setTransform(
					1,
					0,
					0,
					1,
					bar.x + bar.ca * slide,
					bar.y + bar.sa * slide,
				)
				ctx.fillStyle = bar.bodyFill
				ctx.fill(bar.body)
				ctx.fillStyle = bar.dotFill
				ctx.fill(bar.dot)
				if (bar.ring && bar.ringFill) {
					ctx.fillStyle = bar.ringFill
					ctx.fill(bar.ring)
				}
			}
			if (layer.ribbon) {
				ctx.setTransform(1, 0, 0, 1, 0, 0)
				ctx.drawImage(layer.ribbon.canvas, layer.ribbon.x, layer.ribbon.y)
			}
		}
		ctx.restore()
		applyProcessingFilter(p, post)
	}

	const rgba = (col: Rgb, alpha: number): string => {
		return `rgba(${col[0]},${col[1]},${col[2]},${alpha / 255})`
	}

	const rcol = (): Rgb => {
		return rgbColors[p.floor(p.random(rgbColors.length))]
	}

	const getColor = (value: number): Rgb => {
		const n = rgbColors.length
		const v = Math.abs(value) % n
		const c1 = rgbColors[p.floor(v % n)]
		const c2 = rgbColors[p.floor((v + 1) % n)]
		const t = v % 1
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "temor_motion",
	})
}

new p5(sketch)
