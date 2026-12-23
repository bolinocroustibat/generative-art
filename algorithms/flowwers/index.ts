import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 40
// Fixed colors of the original: sky, mountain tint and rare accent leaves and halos
const SKY: Rgb = [0xed, 0xce, 0x5b]
const DUSK: Rgb = [0xf2, 0xa0, 0x21]
const ACCENTS: Rgb[] = [
	[0xfe, 0xd4, 0x2e],
	[0xff, 0x84, 0xd4],
	[0xff, 0xaf, 0xda],
	[0x51, 0xb9, 0xff],
	[0x2b, 0xff, 0x6a],
]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	// The Processing sketch was 960 x 960
	let unit = 1
	let job: Generator<void> | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// A CPU-backed context: hundreds of thousands of small paths raster faster in software
		const element = document.createElement("canvas")
		element.getContext("2d", { willReadFrequently: true })
		p.createCanvas(dimensions.width, dimensions.height, p.P2D, element)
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

	// The image is drawn over several frames; the random state carries over between them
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
		unit = p.min(p.width, p.height) / 960
		ctx.canvas.dataset.done = "false"
		job = paint()
		p.loop()
	}

	function* paint(): Generator<void> {
		ctx.fillStyle = rgba(SKY, 255)
		ctx.fillRect(0, 0, p.width, p.height)
		const veil = ctx.createLinearGradient(0, 0, 0, p.height)
		veil.addColorStop(0, "rgba(131,121,84,0)")
		veil.addColorStop(1, `rgba(131,121,84,${40 / 255})`)
		ctx.fillStyle = veil
		ctx.fillRect(0, 0, p.width, p.height)

		p.noiseSeed(seed)
		p.randomSeed(seed)

		const area = (p.width * p.height) / (960 * 960 * unit * unit)
		montains(16)
		grid(16)
		yield
		yield* hojas(
			p.round(p.floor(p.random(2000, 4000) * 20) * area),
			960 * unit * 0.02,
			0.4,
		)
		huds01(16)
		yield* ramas()
	}

	// Bands of noisy ridges from the sky color to orange
	const montains = (cc: number): void => {
		const ss = p.height / cc
		const det = p.random(0.01) / unit
		const des = p.random(1000)
		ctx.strokeStyle = rgba([255, 255, 255], 20)
		ctx.lineWidth = 1
		for (let j = 0; j < cc; j++) {
			const dy = (j - 0.5) * ss
			ctx.fillStyle = rgba(lerp(SKY, DUSK, p.map(j, 0, cc, 0, 1) ** 0.5), 240)
			ctx.beginPath()
			for (let i = 0; i < p.width; i += 2 * unit) {
				// Processing passes the band index, not its height, to the noise
				const amp = p.noise(des + i * det, des + j * det * unit)
				ctx.lineTo(i, dy + amp * ss)
			}
			ctx.lineTo(p.width, dy + ss * 2)
			ctx.lineTo(0, dy + ss * 2)
			ctx.closePath()
			ctx.fill()
			ctx.stroke()
		}
	}

	const grid = (cc: number): void => {
		const ss = p.min(p.width, p.height) / cc
		const det1 = p.random(0.01) / unit
		const des1 = p.random(1000)
		const cols = p.ceil(p.width / ss)
		const rows = p.ceil(p.height / ss)
		ctx.lineWidth = 1
		for (let j = 0; j <= rows; j++) {
			for (let i = 0; i <= cols; i++) {
				const xx = i * ss
				const yy = j * ss
				ctx.strokeStyle = rgba([255, 255, 255], 40)
				ctx.fillStyle = rgba(
					[255, 255, 255],
					p.noise(des1 + xx * det1, des1 + yy * det1) * 40,
				)
				rect(xx, yy, ss, ss, true)
				rect(xx - ss * 0.5, yy - ss * 0.5, ss * 0.12, ss * 0.12, true)
				ctx.fillStyle = rgba([0, 0, 0], 20)
				rect(xx, yy, ss * 0.1, ss * 0.1, false)
			}
		}
	}

	// Centered rectangle, like Processing's rectMode(CENTER)
	const rect = (
		x: number,
		y: number,
		w: number,
		h: number,
		stroked: boolean,
	): void => {
		ctx.fillRect(x - w / 2, y - h / 2, w, h)
		if (stroked) ctx.strokeRect(x - w / 2, y - h / 2, w, h)
	}

	function* ramas(): Generator<void> {
		const cc = 8
		const ss = p.min(p.width, p.height) / cc
		const det = p.random(0.01) / unit
		const des = p.random(1000)
		const cols = p.ceil(p.width / ss)
		const rows = p.ceil(p.height / ss)
		for (let j = 0; j <= rows; j++) {
			for (let i = 0; i <= cols; i++) {
				const lar = p.random(30, 70)
				if (p.random(1) < 0.8) rama(i * ss, j * ss, det, des, lar)
				yield
			}
		}
	}

	// A stem growing up, with curling side branches ending in leaves
	const rama = (
		ix: number,
		iy: number,
		det: number,
		des: number,
		size: number,
	): void => {
		const ic = p.random(rgbColors.length)
		const dc = p.random(0.08)
		const s = Math.floor(size)
		let x = ix
		let y = iy
		ctx.lineWidth = 2 * unit
		for (let k = 0; k < s; k++) {
			const ang =
				p.PI * (1.5 + (p.noise(des + x * det, des + y * det) * 0.2 - 0.1))
			const nx = x + Math.cos(ang) * unit
			const ny = y + Math.sin(ang) * unit
			ctx.strokeStyle = rgba(getColor(ic + k * dc), 255)
			line(x, y, nx, ny)
			x = nx
			y = ny
		}
		x = ix
		y = iy
		for (let k = 0; k < s; k++) {
			const noi =
				(p.noise(des + x * det, des + y * det) * 0.2 - 0.1) *
				Math.min(1, p.map(k, 0, s * 0.3, 0, 1))
			const ang = p.PI * (1.5 + noi)
			const nx = x + Math.cos(ang) * unit
			const ny = y + Math.sin(ang) * unit
			if (p.random(1) < 0.08 || k === s - 1) {
				let xx = x
				let yy = y
				const da = p.PI * p.random(0.2)
				const dir = p.random(1) < 0.5 ? -1 : 1
				let ang2 = 0
				ctx.lineWidth = unit
				for (let l = 0; l < s * 0.6; l++) {
					const smda = p.constrain(p.map(k, 0, s * 0.2, 0, 1) ** 1.2, 0, 1)
					const n = p.noise(des + xx * det, des + yy * det) * 2 - 1
					ang2 = ang + (da * dir + n * 0.3) * smda
					const nxx = xx + Math.cos(ang2) * unit
					const nyy = yy + Math.sin(ang2) * unit
					ctx.strokeStyle = rgba(getColor(ic + (k + l) * dc), 255)
					line(xx, yy, nxx, nyy)
					if (p.random(1) < 0.06) {
						if (p.random(1) < 0.3) {
							hoja(xx, yy, s * 0.09 * unit, ang2 + p.PI * 0.2, rcol())
						}
						if (p.random(1) < 0.3) {
							hoja(xx, yy, s * 0.09 * unit, ang2 + p.PI * 0.8, rcol())
						}
					}
					xx = nxx
					yy = nyy
				}
				hoja(xx, yy, s * 0.3 * unit, ang2 + p.PI * p.random(0.4, 0.6), rcol())
			}
			x = nx
			y = ny
		}
	}

	function* hojas(c: number, maxSize: number, amp: number): Generator<void> {
		const det1 = p.random(0.02) / unit
		const des1 = p.random(1000)
		const det2 = p.random(0.01) / unit
		const des2 = p.random(1000)
		const det3 = p.random(0.02) / unit
		const des3 = p.random(1000)
		const det4 = (p.random(0.02) * p.random(0.2, 1)) / unit
		const des4 = p.random(1000)

		for (let i = 0; i < c; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			if (p.noise(des4 + x * det4, des4 + y * det4) < amp) continue
			const s = maxSize * p.noise(des2 + x * det2, des2 + y * det2) ** 1.6
			const a = p.noise(des1 + x * det1, des1 + y * det1) * p.TAU * 4
			const uc =
				p.noise(des3 + x * det3, des3 + y * det3) ** 0.8 * 0.7 + p.random(0.3)
			let col = getColor(uc * rgbColors.length)
			if (p.random(1) < 0.006) col = ACCENTS[p.floor(p.random(ACCENTS.length))]
			hoja(x, y, s, a, col)
			if (i % 100 === 0) yield
		}
	}

	// A leaf in two halves, each made of thin quads between the rim and the midrib
	const hoja = (
		x: number,
		y: number,
		s: number,
		ang: number,
		col: Rgb,
	): void => {
		const w = s * 0.3
		const h = Math.floor(s / unit)
		ctx.save()
		ctx.translate(x, y)
		ctx.rotate(ang)
		ctx.scale(unit, unit)
		const pb = 0.8
		const px = 2.2
		const half = (base: Rgb, sign: number): void => {
			for (let i = 0; i < h; i++) {
				const dx1 = Math.sin((i / h) ** pb * p.PI) * (w / unit) * sign
				const dx2 = Math.sin(((i + 1) / h) ** pb * p.PI) * (w / unit) * sign
				const dy1 = (i / h) ** px * h
				const dy2 = ((i + 1) / h) ** px * h
				const other = getColor(p.random(rgbColors.length))
				ctx.fillStyle = rgba(
					lerp(base, other, p.random(0.6) * p.random(1)),
					255,
				)
				ctx.beginPath()
				ctx.moveTo(dx1, -i)
				ctx.lineTo(dx2, -i - 1)
				ctx.lineTo(0, -dy2)
				ctx.lineTo(0, -dy1)
				ctx.closePath()
				ctx.fill()
			}
		}
		half(col, 1)
		half(lerp(col, [0, 0, 0], 0.2), -1)
		ctx.restore()
	}

	// Glowing halos snapped to the grid
	const huds01 = (cc: number): void => {
		const ss = p.min(p.width, p.height) / cc
		for (let i = 0; i < 8; i++) {
			let x = p.random(p.width + ss)
			let y = p.random(p.height + ss)
			x -= x % ss
			y -= y % ss
			const s = ss * p.floor(p.random(1, 5))
			arc2(x, y, s * 0.6, s, ACCENTS[p.floor(p.random(ACCENTS.length))], 130, 0)
			ctx.fillStyle = "rgb(220,220,220)"
			ctx.beginPath()
			ctx.arc(x, y, s * 0.02, 0, p.TAU)
			ctx.fill()
		}
	}

	// Ring between diameters s1 and s2, fading from alpha alp1 to alp2
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: Rgb,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const gradient = ctx.createRadialGradient(x, y, r1, x, y, r2)
		gradient.addColorStop(0, rgba(col, alp1))
		gradient.addColorStop(1, rgba(col, alp2))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, r2, 0, p.TAU)
		ctx.arc(x, y, r1, p.TAU, 0, true)
		ctx.fill()
	}

	const line = (x1: number, y1: number, x2: number, y2: number): void => {
		ctx.beginPath()
		ctx.moveTo(x1, y1)
		ctx.lineTo(x2, y2)
		ctx.stroke()
	}

	const lerp = (a: Rgb, b: Rgb, t: number): Rgb => {
		return [
			a[0] + (b[0] - a[0]) * t,
			a[1] + (b[1] - a[1]) * t,
			a[2] + (b[2] - a[2]) * t,
		]
	}

	const rgba = (col: Rgb, alpha: number): string => {
		return `rgba(${col[0] | 0},${col[1] | 0},${col[2] | 0},${alpha / 255})`
	}

	const rcol = (): Rgb => {
		return rgbColors[p.floor(p.random(rgbColors.length))]
	}

	const getColor = (value: number): Rgb => {
		const n = rgbColors.length
		const v = Math.abs(value) % n
		return lerp(
			rgbColors[Math.floor(v) % n],
			rgbColors[Math.floor(v + 1) % n],
			v % 1,
		)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "flowwers",
	})
}

new p5(sketch)
