import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled and centered on the canvas, over several frames.
// Flowers of fine radial lines; each line picks normal, added or subtracted blending.
// Subtraction is approximated by multiplying with the inverted color.
const SPACE = 960
const FRAME_BUDGET = 40

type Rgb = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let rgb: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let job: Generator<void, void, void> | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const colors = await getColorPalette()
		rgb = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): Rgb => rgb[Math.floor(p.random(rgb.length))]
	const css = (c: Rgb, alpha: number): string =>
		`rgba(${c[0]}, ${c[1]}, ${c[2]}, ${alpha / 255})`

	const getColor = (): Rgb => {
		const v = p.random(rgb.length)
		const c1 = rgb[Math.floor(v) % rgb.length]
		const c2 = rgb[Math.floor(v + 1) % rgb.length]
		const t = (v % 1) ** 2
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	const disc = (x: number, y: number, d: number, style: string): void => {
		ctx.fillStyle = style
		ctx.beginPath()
		ctx.ellipse(x, y, d / 2, d / 2, 0, 0, Math.PI * 2)
		ctx.fill()
	}

	// A ring fading from alp1 at diameter s1 to alp2 at diameter s2
	const ring = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: Rgb,
		alp1: number,
		alp2: number,
	): void => {
		const gradient = ctx.createRadialGradient(x, y, s1 / 2, x, y, s2 / 2)
		gradient.addColorStop(0, css(col, alp1))
		gradient.addColorStop(1, css(col, alp2))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, s2 / 2, 0, Math.PI * 2)
		ctx.arc(x, y, s1 / 2, 0, Math.PI * 2, true)
		ctx.fill()
	}

	const generate = (): void => {
		job = build()
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	p.draw = (): void => {
		if (!job) return
		const start = performance.now()
		const k = p.min(p.width, p.height) / SPACE
		p.push()
		p.translate((p.width - SPACE * k) / 2, (p.height - SPACE * k) / 2)
		p.scale(k)
		while (performance.now() - start < FRAME_BUDGET) {
			if (job.next().done) {
				job = null
				p.noLoop()
				ctx.canvas.dataset.done = "true"
				break
			}
		}
		p.pop()
		ctx.globalCompositeOperation = "source-over"
	}

	function* build(): Generator<void, void, void> {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		ctx.globalCompositeOperation = "source-over"
		p.background(10)
		ctx.lineWidth = 1

		for (let i = 0; i < 60; i++) {
			const s =
				SPACE *
				p.random(0.18, 0.4) *
				p.random(0.9, 1) *
				p.random(0.2, 1) *
				6 *
				p.random(1) *
				p.random(1) *
				p.random(1)
			const b = s * 0.4
			let x = p.random(b, SPACE - b)
			let y = p.random(b, SPACE - b)
			x -= x % 10
			y -= y % 10
			rcol()
			p.random(1)
			const col = rcol()
			const str = rcol()
			const sub = Math.floor(
				p.PI * (s * 0.5) ** 2 * p.random(0.2) * p.random(0.6, 1),
			)
			const amp1 = s * p.random(0.1, 0.4)
			const amp2 = s * 0.5
			ctx.globalCompositeOperation = "source-over"
			disc(x, y, amp1 * 1.8, css(getColor(), 255))
			ring(x, y, amp1 * 1.2, amp1 * 1.8, rcol(), 0, 30)

			for (let j = 0; j <= sub; j++) {
				let mode: GlobalCompositeOperation = "source-over"
				let subtract = false
				if (p.random(1) < 0.5) subtract = true
				if (p.random(1) < 0.5) {
					mode = "lighter"
					subtract = false
				}
				if (subtract) mode = "multiply"
				ctx.globalCompositeOperation = mode
				const ss = p.random(0.5, 2)
				const a1 = p.random(p.PI)
				const a2 = p.random(p.TWO_PI)
				const alpha = p.random(10, 50) * p.random(1.2)
				const lineColor: Rgb = subtract
					? [255 - str[0], 255 - str[1], 255 - str[2]]
					: str
				ctx.strokeStyle = css(lineColor, alpha)
				const dx = Math.cos(a1) * Math.cos(a2)
				const dy = Math.sin(a1) * Math.cos(a2)
				ctx.beginPath()
				ctx.moveTo(x + dx * amp1, y + dy * amp1)
				ctx.lineTo(x + dx * amp2, y + dy * amp2)
				ctx.stroke()
				const t = p.random(1)
				const dot: Rgb = [col[0] * (1 - t), col[1] * (1 - t), col[2] * (1 - t)]
				const dotAlpha = p.random(255)
				disc(
					x + dx * amp2,
					y + dy * amp2,
					ss,
					css(
						subtract ? [255 - dot[0], 255 - dot[1], 255 - dot[2]] : dot,
						dotAlpha,
					),
				)
				if (j % 4000 === 3999) yield
			}

			ctx.globalCompositeOperation = "source-over"
			disc(x, y, amp1 * 0.26, "rgb(255, 255, 255)")
			disc(x, y, amp1 * 0.2, css(rcol(), 255))
			yield
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "flofloresb",
	})
}

new p5(sketch)
