import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 50
// Color steps of the dust
const DUST_LEVELS = 256

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let defx = 0.1
	let defy = 0.1
	let job: Generator<void, void, void> | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	// The dust and the blobs take a while: draw them over several frames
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

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		ctx.canvas.dataset.done = "false"
		job = paint()
		p.loop()
	}

	function* paint(): Generator<void, void, void> {
		p.background(rgb(rcol()))

		defx = p.random(0.08, 0.12) * p.random(2)
		defy = p.random(0.08, 0.12)

		const cc = p.floor(p.random(60, 80) * 1.4)
		const ss = p.width / cc
		const rows = p.ceil(p.height / ss)

		// Wavy grid; the original closes each line back on itself, so it is stroked twice
		ctx.lineWidth = 1
		ctx.strokeStyle = "rgba(255,255,255,0.196)"
		for (let i = 0; i <= cc; i++) {
			line(ss * i, 0, ss * i, p.height)
			line(ss * i, 0, ss * i, p.height)
		}
		for (let i = 0; i <= rows; i++) {
			line(0, ss * i, p.width, ss * i)
			line(0, ss * i, p.width, ss * i)
		}
		yield

		for (let j = 0; j <= rows; j++) {
			for (let i = 0; i <= cc; i++) {
				if (p.random(1) < 0.1) continue
				ctx.fillStyle = rgb(rcol())
				circle((i + 0.5) * ss, (j + 0.5) * ss, ss * 0.38, false)
			}
			yield
		}

		// Two crossed gradient veils
		const top = rgba(rcol(), p.random(40, 60) * 0.4)
		const bottom = rgba(rcol(), p.random(40, 60) * 0.4)
		const vertical = ctx.createLinearGradient(0, 0, 0, p.height)
		vertical.addColorStop(0, top)
		vertical.addColorStop(1, bottom)
		ctx.fillStyle = vertical
		ctx.fillRect(0, 0, p.width, p.height)
		const left = rgba(rcol(), p.random(40, 60) * 0.4)
		const right = rgba(rcol(), p.random(40, 60) * 0.4)
		const horizontal = ctx.createLinearGradient(0, 0, p.width, 0)
		horizontal.addColorStop(0, left)
		horizontal.addColorStop(1, right)
		ctx.fillStyle = horizontal
		ctx.fillRect(0, 0, p.width, p.height)

		// Dust
		const desc = p.random(1000)
		const detc = p.random(0.01)
		const dust = 100000 * ((p.width * p.height) / (960 * 960))
		// Specks (at most 2 px wide) are drawn as squares, batched by color
		const specks = new Map<number, number[]>()
		for (let i = 0; i < dust; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const r = p.noise(desc + x * detc, desc + x * detc)
			const level = Math.round(
				p.noise(desc + x * detc, desc + y * detc) * DUST_LEVELS,
			)
			let list = specks.get(level)
			if (!list) {
				list = []
				specks.set(level, list)
			}
			list.push(x - r, y - r, r * 2)
		}
		for (const [level, list] of specks) {
			ctx.fillStyle = rgb(getColor(level / DUST_LEVELS))
			for (let k = 0; k < list.length; k += 3) {
				ctx.fillRect(list[k], list[k + 1], list[k + 2], list[k + 2])
			}
		}
		yield

		// Concentric blobs on grid nodes
		ctx.strokeStyle = "rgba(255,255,255,0.039)"
		const des = p.random(1000)
		const det = p.random(0.01)
		for (let i = 0; i < 100; i++) {
			const x = p.floor(p.random(cc + 1)) * ss
			const y = p.floor(p.random(rows + 1)) * ss
			const s =
				ss *
				p.random(0.6, 0.6) *
				2 *
				p.floor(1 + p.pow(p.noise(des + x * det, des + y * det), 1.2) * 6)
			for (let j = 1; j > 0; j -= 0.03) {
				ctx.fillStyle = rgb(
					getColor(p.noise(desc + x * detc, desc + y * detc) + j * 0.2),
				)
				circle(x, y, s * j, true)
			}
			yield
		}
	}

	// Closed polygon of radius s, pushed by desform
	const circle = (x: number, y: number, s: number, stroke: boolean): void => {
		const r = s
		const seg = p.floor(p.max(8, s * p.PI))
		const da = p.TWO_PI / seg
		ctx.beginPath()
		for (let j = 0; j < seg; j++) {
			const [dx, dy] = desform(x + p.cos(da * j) * r, y + p.sin(da * j) * r)
			if (j === 0) ctx.moveTo(dx, dy)
			else ctx.lineTo(dx, dy)
		}
		ctx.closePath()
		ctx.fill()
		if (stroke) ctx.stroke()
	}

	// Every point of a straight line moves along that line, so only the ends matter
	const line = (x1: number, y1: number, x2: number, y2: number): void => {
		const [ax, ay] = desform(x1, y1)
		const [bx, by] = desform(x2, y2)
		ctx.beginPath()
		ctx.moveTo(ax, ay)
		ctx.lineTo(bx, by)
		ctx.stroke()
	}

	const desform = (x: number, y: number): [number, number] => {
		return [x + Math.cos(x * defx) * 4, y + Math.sin(y * defy) * 4]
	}

	const rgb = (c: Rgb): string => `rgb(${c[0]},${c[1]},${c[2]})`

	const rgba = (c: Rgb, alpha: number): string =>
		`rgba(${c[0]},${c[1]},${c[2]},${alpha / 255})`

	const rcol = (): Rgb => {
		return rgbColors[p.floor(p.random(rgbColors.length))]
	}

	// Position in [0, 1) across the whole palette
	const getColor = (value: number): Rgb => {
		const n = rgbColors.length
		const v = Math.abs(value) % 1
		const c1 = rgbColors[p.floor(v * n)]
		const c2 = rgbColors[(p.floor(v * n) + 1) % n]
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
		algorithmName: "machititas",
	})
}

new p5(sketch)
