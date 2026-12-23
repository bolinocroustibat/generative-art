import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	// The Processing sketch was 960 x 960
	let unit = 1

	let defx = 0
	let defy = 0
	let desAng = 0
	let detAng = 0
	let desDes = 0
	let detDes = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// A CPU-backed context: tens of thousands of small paths raster faster in software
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

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width, p.height) / 960
		const area = (p.width * p.height) / (960 * 960 * unit * unit)

		ctx.fillStyle = rgba(getColor(p.random(rgbColors.length)), 255)
		ctx.fillRect(0, 0, p.width, p.height)

		defx = (p.random(0.08, 0.12) * p.random(2)) / unit
		defy = (p.random(0.08, 0.12) * p.random(2)) / unit
		desAng = p.random(1000)
		detAng = (p.random(0.006, 0.01) * 0.04) / unit
		desDes = p.random(1000)
		detDes = (p.random(0.006, 0.01) * 0.04) / unit

		// Grid of small dots
		const cc = p.floor(p.random(60, 80) * 1.4)
		const ss = p.min(p.width, p.height) / cc
		const cols = p.ceil(p.width / ss)
		const rows = p.ceil(p.height / ss)
		for (let j = 0; j <= rows; j++) {
			for (let i = 0; i <= cols; i++) {
				if (p.random(1) < 0.1) continue
				const col = rcol()
				ctx.fillStyle = rgba(col, p.random(200))
				c((i + 0.5) * ss, (j + 0.5) * ss, ss * 0.1)
			}
		}

		// Two veils: a vertical then a horizontal gradient over the whole canvas
		const top = rcol()
		const topAlpha = p.random(40, 60) * 0.8
		const bottom = rcol()
		const bottomAlpha = p.random(40, 60) * 0.8
		const vertical = ctx.createLinearGradient(0, 0, 0, p.height)
		vertical.addColorStop(0, rgba(top, topAlpha))
		vertical.addColorStop(1, rgba(bottom, bottomAlpha))
		ctx.fillStyle = vertical
		ctx.fillRect(0, 0, p.width, p.height)

		const left = rcol()
		const leftAlpha = p.random(40, 60) * 0.8
		const right = rcol()
		const rightAlpha = p.random(40, 60) * 0.8
		const horizontal = ctx.createLinearGradient(0, 0, p.width, 0)
		horizontal.addColorStop(0, rgba(left, leftAlpha))
		horizontal.addColorStop(1, rgba(right, rightAlpha))
		ctx.fillStyle = horizontal
		ctx.fillRect(0, 0, p.width, p.height)

		const des = p.random(1000)
		const det = p.random(0.01) / unit
		const desP = p.random(1000)
		const detP = p.random(0.003, 0.004) / unit
		const desc = p.random(1000)
		const detc = p.random(0.01) / unit

		// Flow trails, thickening and fading in along their length
		const lar = p.random(32, 42)
		const steps = p.ceil(lar)
		const trails = p.round(800 * area)
		ctx.lineCap = "round"
		for (let i = 0; i < trails; i++) {
			let x = p.random(p.width)
			let y = p.random(p.height)
			rcol()
			let prev: [number, number] | null = null
			for (let j = 0; j < steps; j++) {
				const v = j / lar
				const n = p.noise(desc + x * detc, desc + y * detc)
				const point = water(x, y)
				if (prev) {
					ctx.lineWidth = (0.2 + v * 0.6) * unit
					ctx.strokeStyle = rgba(getColor(n + v * 0.2), v * 120)
					ctx.beginPath()
					ctx.moveTo(prev[0], prev[1])
					ctx.lineTo(point[0], point[1])
					ctx.stroke()
				}
				prev = point
				const ang = p.noise(desP + x * detP, desP + y * detP) * p.TAU * 3
				x += p.cos(ang) * unit
				y += p.sin(ang) * unit
			}
		}

		// Flowers on the grid, stacked from large to small
		const detC = (p.random(0.002, 0.004) * 0.4) / unit
		const desC = p.random(1000)
		const flowers = p.round(520 * area)
		ctx.strokeStyle = "rgba(0,0,0,0.0157)"
		ctx.lineWidth = 1
		for (let i = 0; i < flowers; i++) {
			const x = p.floor(p.random(cols + 1)) * ss
			const y = p.floor(p.random(rows + 1)) * ss
			const s =
				ss *
				p.random(0.6, 0.6) *
				2 *
				p.floor(p.noise(des + x * det, des + y * det) ** 1.3 * 6)
			p.random(1.5, 2)

			// Processing adds detC to y instead of multiplying, kept as is
			const ic = p.noise(desC + x * detC, desC + y + detC) * 2
			for (let j = 1; j > 0; j -= 0.03) {
				ctx.fillStyle = rgba(getColor((j * 0.24) ** 1.3 + ic), 255)
				flower(x, y, s * j * 1.4, p.random(p.TAU))
			}
		}
	}

	// Polar circle r = 2s cos(t), a petal through the center, warped by desform
	const flower = (x: number, y: number, s: number, a: number): void => {
		if (s <= 0) return
		const seg = p.floor(p.max(8, (s / unit) * p.PI * 3))
		const da = p.TAU / seg
		ctx.beginPath()
		for (let j = 0; j < seg; j++) {
			const ang = a + da * j
			const rr = p.cos(da * j) * 2 * s
			const point = desform(x + p.cos(ang) * rr, y + p.sin(ang) * rr)
			if (j === 0) ctx.moveTo(point[0], point[1])
			else ctx.lineTo(point[0], point[1])
		}
		ctx.closePath()
		ctx.fill()
		ctx.stroke()
	}

	const c = (x: number, y: number, r: number): void => {
		const seg = p.floor(p.max(8, (r / unit) * p.PI))
		const da = p.TAU / seg
		ctx.beginPath()
		for (let j = 0; j < seg; j++) {
			const point = desform(x + p.cos(da * j) * r, y + p.sin(da * j) * r)
			if (j === 0) ctx.moveTo(point[0], point[1])
			else ctx.lineTo(point[0], point[1])
		}
		ctx.closePath()
		ctx.fill()
	}

	const desform = (x: number, y: number): [number, number] => {
		return [x + p.cos(x * defx) * 4 * unit, y + p.sin(y * defy) * 4 * unit]
	}

	const water = (x: number, y: number): [number, number] => {
		const ang = simplexNoise(desAng + x * detAng, desAng + y * detAng) * p.TAU
		const des =
			simplexNoise(desDes + x * detDes, desDes + y * detDes) * 8 * unit
		return [x + p.cos(ang) * des, y + p.sin(ang) * des]
	}

	const rgba = (col: Rgb, alpha: number): string => {
		return `rgba(${col[0] | 0},${col[1] | 0},${col[2] | 0},${alpha / 255})`
	}

	const rcol = (): Rgb => {
		return rgbColors[p.floor(p.random(rgbColors.length))]
	}

	// Position in [0, 1) spread over the whole palette
	const getColor = (value: number): Rgb => {
		const n = rgbColors.length
		const v = Math.abs(value) % 1
		const ind1 = Math.floor(v * n)
		const ind2 = (ind1 + 1) % n
		const c1 = rgbColors[ind1]
		const c2 = rgbColors[ind2]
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
		algorithmName: "florecitas",
	})
}

new p5(sketch)
