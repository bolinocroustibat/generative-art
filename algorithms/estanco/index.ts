import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Vec = { x: number; y: number }

// Time spent drawing koi trails per frame, in milliseconds
const FRAME_BUDGET = 50

// Fixed palettes of the pond: water tint, koi trails, and lily pads
const BACK = ["#070B0A", "#294F1A", "#3C5B12", "#484D0D", "#637620"]
const KOI = ["#E12E23", "#D3430B", "#EE8E08", "#C6C9CC", "#312E31"]
const NENUFAR = ["#1C4E2F", "#023515", "#02290E"]

const sketch = (p: p5) => {
	let seed: number
	let fun: Rgb[] = []
	let back: Rgb[] = []
	let koi: Rgb[] = []
	let nenufar: Rgb[] = []
	let ctx: CanvasRenderingContext2D

	// The original was 960 x 960: distortions and noise follow that scale
	let unit = 1
	let defx = 0.1
	let defy = 0.1
	let desAng = 0
	let detAng = 0
	let desDes = 0
	let detDes = 0
	let des = 0
	let det = 0
	let desP = 0
	let detP = 0
	let desc = 0
	let detc = 0
	let lar = 36
	let koiTotal = 0
	let koiDone = 0
	let ss = 1
	let cols = 0
	let rows = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const toRgb = (hex: string): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		}
		fun = (await getColorPalette()).map(toRgb)
		back = BACK.map(toRgb)
		koi = KOI.map(toRgb)
		nenufar = NENUFAR.map(toRgb)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background("#070B0A")

		const span = p.min(p.width, p.height)
		unit = span / 960
		const area = (p.width * p.height) / (span * span)

		defx = p.random(0.08, 0.12) * p.random(2)
		defy = p.random(0.08, 0.12)

		desAng = p.random(1000)
		detAng = p.random(0.006, 0.01) * 0.04
		desDes = p.random(1000)
		detDes = p.random(0.006, 0.01) * 0.04

		const cc = p.floor(p.random(60, 80) * 1.4)
		ss = span / cc
		cols = p.floor(p.width / ss)
		rows = p.floor(p.height / ss)

		// Grid of small wobbly dots
		for (let j = 0; j <= rows; j++) {
			for (let i = 0; i <= cols; i++) {
				if (p.random(1) < 0.1) continue
				ctx.fillStyle = rgba(rcol(fun), 255)
				c((i + 0.5) * ss, (j + 0.5) * ss, ss * 0.12)
			}
		}

		// Two crossed washes of the water colors
		const wash1 = ctx.createLinearGradient(0, 0, 0, p.height)
		wash1.addColorStop(0, rgba(rcol(back), p.random(40, 60) * 0.4))
		wash1.addColorStop(1, rgba(rcol(back), p.random(40, 60) * 0.4))
		ctx.fillStyle = wash1
		ctx.fillRect(0, 0, p.width, p.height)
		const wash2 = ctx.createLinearGradient(0, 0, p.width, 0)
		wash2.addColorStop(0, rgba(rcol(back), p.random(40, 60) * 0.4))
		wash2.addColorStop(1, rgba(rcol(back), p.random(40, 60) * 0.4))
		ctx.fillStyle = wash2
		ctx.fillRect(0, 0, p.width, p.height)

		des = p.random(1000)
		det = p.random(0.01) / unit
		desP = p.random(1000)
		detP = p.random(0.003, 0.004) / unit

		desc = p.random(1000)
		detc = p.random(0.01) / unit

		lar = p.random(32, 42)
		koiTotal = p.round(8000 * area)
		koiDone = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	// Koi trails are drawn over several frames; the random state carries over
	p.draw = (): void => {
		if (koiDone >= koiTotal) return
		const start = performance.now()
		ctx.lineCap = "round"
		while (koiDone < koiTotal && performance.now() - start < FRAME_BUDGET) {
			koiTrail()
			koiDone++
		}
		if (koiDone >= koiTotal) {
			finish()
			p.noLoop()
			ctx.canvas.dataset.done = "true"
		}
	}

	// Short noise-driven stroke, thicker and warmer toward its end
	const koiTrail = (): void => {
		let x = p.random(p.width)
		let y = p.random(p.height)
		rcol(koi)
		let prev: Vec | null = null
		for (let j = 0; j < lar; j++) {
			const v = j / lar
			const n = p.noise(desc + x * detc, desc + y * detc)
			const point = water(x, y)
			if (prev) {
				ctx.lineWidth = (0.2 + v * 0.6) * unit
				ctx.strokeStyle = rgba(getColor(koi, n + v * 0.2), 255)
				ctx.beginPath()
				ctx.moveTo(prev.x, prev.y)
				ctx.lineTo(point.x, point.y)
				ctx.stroke()
			}
			prev = point
			const ang = p.noise(desP + x * detP, desP + y * detP) * p.TAU * 3
			x += p.cos(ang) * unit
			y += p.sin(ang) * unit
		}
	}

	const finish = (): void => {
		const span = p.min(p.width, p.height)
		const area = (p.width * p.height) / (span * span)
		// Specks
		for (let i = 0; i < p.round(8000 * area); i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.noise(desc + x * detc, desc + x * detc) * 2 * unit
			const col = getColor(fun, p.noise(desc + x * detc, desc + y * detc))
			ctx.fillStyle = rgba(col, p.random(255))
			ctx.beginPath()
			ctx.arc(x, y, s * 0.5, 0, p.TAU)
			ctx.fill()
		}

		ctx.lineWidth = unit
		ctx.strokeStyle = "rgba(0,0,0,0.031)"

		// Lily pads, stacked from dark rim to light center
		for (let i = 0; i < p.round(100 * area); i++) {
			const x = p.floor(p.random(cols + 1)) * ss
			const y = p.floor(p.random(rows + 1)) * ss
			const s =
				ss *
				p.random(0.6, 0.6) *
				2 *
				p.floor(p.noise(des + x * det, des + y * det) ** 1.2 * 6)
			const a = p.random(1.5, 2) * p.PI
			for (let j = 1; j > 0; j -= 0.03) {
				ctx.fillStyle = rgba(getColor(nenufar, j ** 3), 255)
				nenufarShape(x, y, s * j, a)
			}
		}

		// Flowers
		for (let i = 0; i < p.round(10 * area); i++) {
			const x = p.floor(p.random(cols + 1)) * ss
			const y = p.floor(p.random(rows + 1)) * ss
			const s =
				ss *
				p.random(0.6, 0.6) *
				2 *
				p.floor(p.noise(des + x * det, des + y * det) ** 1.2 * 6)
			p.random(1.5, 2) // a, unused for flowers in the original

			const ic = p.random(1)
			for (let j = 1; j > 0; j -= 0.03) {
				ctx.fillStyle = rgba(getColor(fun, (j * 0.7) ** 1.3 + ic), 255)
				flower(x, y, s * j * 1.4, p.random(p.TAU))
			}
		}
	}

	const nenufarShape = (x: number, y: number, s: number, a: number): void => {
		const r = s
		const seg = p.floor(p.max(8, (s / unit) * p.PI))
		const da = p.TAU / seg
		ctx.beginPath()
		for (let j = 0; j < seg; j++) {
			const ang = da * j
			const rr = p.cos(ang) * 2 * r * (1 - p.max(0, p.cos(ang)))
			const point = desform(x + p.cos(ang + a) * rr, y + p.sin(ang + a) * rr)
			ctx.lineTo(point.x, point.y)
		}
		ctx.closePath()
		ctx.fill()
		ctx.stroke()
	}

	const flower = (x: number, y: number, s: number, a: number): void => {
		const r = s
		const seg = p.floor(p.max(8, (s / unit) * p.PI))
		const da = p.TAU / seg
		ctx.beginPath()
		for (let j = 0; j < seg; j++) {
			const ang = a + da * j
			const rr = p.cos(da * j) * 2 * r
			const point = desform(x + p.cos(ang) * rr, y + p.sin(ang) * rr)
			ctx.lineTo(point.x, point.y)
		}
		ctx.closePath()
		ctx.fill()
		ctx.stroke()
	}

	const c = (x: number, y: number, s: number): void => {
		const r = s
		const seg = p.floor(p.max(8, (s / unit) * p.PI))
		const da = p.TAU / seg
		ctx.beginPath()
		for (let j = 0; j < seg; j++) {
			const point = desform(x + p.cos(da * j) * r, y + p.sin(da * j) * r)
			ctx.lineTo(point.x, point.y)
		}
		ctx.closePath()
		ctx.fill()
	}

	// Small periodic ripple
	const desform = (x: number, y: number): Vec => {
		return {
			x: x + p.cos((x / unit) * defx) * 4 * unit,
			y: y + p.sin((y / unit) * defy) * 4 * unit,
		}
	}

	// Slow simplex-noise drift
	const water = (x: number, y: number): Vec => {
		const nx = x / unit
		const ny = y / unit
		const ang = simplexNoise(desAng + nx * detAng, desAng + ny * detAng) * p.TAU
		const des =
			simplexNoise(desDes + nx * detDes, desDes + ny * detDes) * 8 * unit
		return { x: x + p.cos(ang) * des, y: y + p.sin(ang) * des }
	}

	const rgba = (col: Rgb, alpha: number): string => {
		return `rgba(${col[0]},${col[1]},${col[2]},${alpha / 255})`
	}

	const rcol = (palette: Rgb[]): Rgb => {
		return palette[p.floor(p.random(palette.length))]
	}

	// Position in [0, 1) along the palette, blending neighbors
	const getColor = (palette: Rgb[], value: number): Rgb => {
		const v = Math.abs(value) % 1
		const scaled = v * palette.length
		const ind1 = p.floor(scaled) % palette.length
		const ind2 = (ind1 + 1) % palette.length
		const t = scaled % 1
		const c1 = palette[ind1]
		const c2 = palette[ind2]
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
		algorithmName: "estanco",
	})
}

new p5(sketch)
