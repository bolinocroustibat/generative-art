import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 50

type Rgb = [number, number, number]
type Point = { x: number; y: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let job: Generator<void, void, unknown> | null = null

	// Processing sketch was 960 px wide
	let unit = 1
	let desAng = 0
	let detAng = 0
	let desDes = 0
	let detDes = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const hexes = await getColorPalette()
		colors = hexes.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	p.draw = (): void => {
		if (!job) return
		const start = performance.now()
		while (performance.now() - start < FRAME_BUDGET) {
			if (job.next().done) {
				job = null
				p.noLoop()
				ctx.canvas.dataset.done = "true"
				return
			}
		}
	}

	const css = (c: Rgb, a = 255): string =>
		`rgba(${c[0]},${c[1]},${c[2]},${p.constrain(a, 0, 255) / 255})`

	const rcol = (): Rgb => colors[p.floor(p.random(colors.length))]

	const getColor = (value: number): Rgb => {
		const v = Math.abs(value) % 1
		const ind1 = Math.floor(v * colors.length)
		const ind2 = (ind1 + 1) % colors.length
		const c1 = colors[ind1]
		const c2 = colors[ind2]
		const t = (v * colors.length) % 1
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	// Displaces a point along a simplex noise flow
	const desform = (x: number, y: number): Point => {
		const ang =
			simplexNoise(desAng + x * detAng, desAng + y * detAng) * p.TWO_PI * 8
		const des =
			simplexNoise(desDes + x * detDes, desDes + y * detDes) * 120 * unit
		return { x: x + Math.cos(ang) * des, y: y + Math.sin(ang) * des }
	}

	// Deformed disc drawn as a triangle fan, edges barely stroked
	const circle = (x: number, y: number, s: number): void => {
		const r = s * 0.5
		const cc = p.floor(p.max(8, r * p.PI))
		const da = p.TWO_PI / cc
		const c = desform(x, y)
		const rim: Point[] = []
		for (let i = 0; i <= cc; i++) {
			rim.push(desform(x + Math.cos(da * i) * r, y + Math.sin(da * i) * r))
		}
		ctx.fillStyle = "rgba(0,0,0,0.941)"
		ctx.beginPath()
		ctx.moveTo(rim[0].x, rim[0].y)
		for (const v of rim) ctx.lineTo(v.x, v.y)
		ctx.closePath()
		ctx.fill()
		ctx.strokeStyle = "rgba(255,255,255,0.0157)"
		ctx.lineWidth = 1
		ctx.beginPath()
		for (let i = 1; i < rim.length; i++) {
			ctx.moveTo(c.x, c.y)
			ctx.lineTo(rim[i].x, rim[i].y)
			ctx.lineTo(rim[i - 1].x, rim[i - 1].y)
		}
		ctx.stroke()
	}

	// Deformed ring made of quads
	const aro = (x: number, y: number, s1: number, s2: number): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const cc = p.floor(p.max(8, p.max(r1, r2) * p.PI * p.random(0.8, 2)))
		const da = p.TWO_PI / cc
		const rnd = p.random(1) < 0.7
		const ic = p.random(1)
		const dc = p.floor(p.random(1, 6)) / cc
		// A hairline of the same color hides the seams between quads
		ctx.lineWidth = 0.5
		for (let i = 0; i <= cc; i++) {
			const a = da * i
			const p1 = desform(x + Math.cos(a) * r1, y + Math.sin(a) * r1)
			const p2 = desform(x + Math.cos(a + da) * r1, y + Math.sin(a + da) * r1)
			const p3 = desform(x + Math.cos(a + da) * r2, y + Math.sin(a + da) * r2)
			const p4 = desform(x + Math.cos(a) * r2, y + Math.sin(a) * r2)
			let col = rcol()
			if (rnd) col = getColor(ic + dc * i)
			if (i > 0) {
				const style = css(col)
				ctx.fillStyle = style
				ctx.strokeStyle = style
				ctx.beginPath()
				ctx.moveTo(p1.x, p1.y)
				ctx.lineTo(p2.x, p2.y)
				ctx.lineTo(p3.x, p3.y)
				ctx.lineTo(p4.x, p4.y)
				ctx.closePath()
				ctx.fill()
				ctx.stroke()
			}
		}
	}

	function* render(): Generator<void, void, unknown> {
		const size = p.min(p.width, p.height)
		for (let i = 0; i < 150; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = size * p.random(1) * p.random(1) * p.random(0.5, 1)

			circle(x, y, s)
			// stroke(rcol(), 20) in the original, then noStroke()
			rcol()
			const amp = p.random(0.01, 0.2) * p.random(0.25, 1)
			for (let j = 0; j < 30; j++) {
				const s1 = p.random(1 - amp)
				const s2 = s1 + p.random(amp)
				aro(x, y, s * s1, s * s2)
			}
			yield
		}
	}

	const generate = (): void => {
		// Like the original, the background is picked before the seed is set
		const back = rcol()

		p.randomSeed(seed)
		p.noiseSeed(seed)
		ctx.globalCompositeOperation = "source-over"
		ctx.fillStyle = css(back)
		ctx.fillRect(0, 0, p.width, p.height)

		unit = p.min(p.width, p.height) / 960
		desAng = p.random(1000)
		detAng = (p.random(0.002, 0.01) * 0.2) / unit
		desDes = p.random(1000)
		detDes = (p.random(0.002, 0.01) * 0.2) / unit

		job = render()
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "poda",
	})
}

new p5(sketch)
