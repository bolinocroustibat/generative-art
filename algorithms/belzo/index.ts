import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Woven square grids of thin ribbons, swelled outward around twenty random lenses.
// Drawn in a space 960 units tall, scaled to the canvas.

type Rgb = [number, number, number]
type Lens = { x: number; y: number; r: number }

const FLOWERS = 40
// Ribbon vertices merged into one polygon (8 vertices span one unit)
const CHUNK = 8
// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 60

const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let unit = 1
	let pd = 2
	let vw = 960
	const vh = 960
	let lenses: Lens[] = []
	let flowerIndex = 0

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
		unit = p.height / vh
		pd = p.pixelDensity()
		vw = p.width / unit
		p.background(0)
		lenses = []
		for (let i = 0; i < 20; i++) {
			lenses.push({ x: p.random(vw), y: p.random(vh), r: p.random(60, 380) })
		}
		flowerIndex = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	p.draw = (): void => {
		if (flowerIndex >= FLOWERS) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		const start = performance.now()
		ctx.setTransform(unit * pd, 0, 0, unit * pd, 0, 0)
		while (flowerIndex < FLOWERS && performance.now() - start < FRAME_BUDGET) {
			flower(vw * p.random(1), vh * p.random(1), vh * p.random(0.4))
			flowerIndex++
		}
	}

	const flower = (cx: number, cy: number, s: number): void => {
		const x = cx - s * 0.5
		const y = cy - s * 0.5
		const detStr = p.random(0.001)
		const sep = 10
		const cc = p.floor(s / sep)
		const strr = p.random(0.6, 0.8)
		const ic = p.random(rgbColors.length)
		const dc = p.random(0.003) * p.random(1) * p.random(1)
		const div = p.floor(s * 8)
		if (cc <= 0 || div <= 0) return
		const dd = s / div
		const ribbon = (vertical: boolean, i: number, count: number): void => {
			const left: number[] = []
			const right: number[] = []
			const shade = Math.floor(i / 2) % 2
			let chunkStart = 0
			for (let j = 0; j < count; j++) {
				const along = vertical ? y + j * dd : x + j * dd
				const across = vertical ? x + i * sep : y + i * sep
				const xx = vertical ? across : along
				const yy = vertical ? along : across
				const vv =
					1 - Math.min(Math.abs((i / cc) * 2 - 1), Math.abs((j / div) * 2 - 1))
				const noi = simplexNoise(xx * detStr, yy * detStr)
				const str = (0.6 + 0.4 * noi) * strr
				const a = vertical ? def(xx - str, yy, vv) : def(xx, yy - str, vv)
				const b = vertical ? def(xx + str, yy, vv) : def(xx, yy + str, vv)
				left.push(a[0], a[1])
				right.push(b[0], b[1])
				const last = j === count - 1
				if (j - chunkStart >= CHUNK || (last && j > chunkStart)) {
					const c = getColor(ic + chunkStart * dc + shade)
					ctx.fillStyle = `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${250 / 255})`
					ctx.beginPath()
					ctx.moveTo(left[0], left[1])
					for (let k = 2; k < left.length; k += 2)
						ctx.lineTo(left[k], left[k + 1])
					for (let k = right.length - 2; k >= 0; k -= 2)
						ctx.lineTo(right[k], right[k + 1])
					ctx.closePath()
					ctx.fill()
					const lx = left[left.length - 2]
					const ly = left[left.length - 1]
					const rx = right[right.length - 2]
					const ry = right[right.length - 1]
					left.length = 0
					right.length = 0
					left.push(lx, ly)
					right.push(rx, ry)
					chunkStart = j
				}
			}
		}
		for (let i = 0; i <= cc; i++) {
			ribbon(true, i, div)
			ribbon(false, i, div + 1)
		}
	}

	// Pushes a point away from the center of every lens it falls in
	const def = (px: number, py: number, v: number): [number, number] => {
		let x = px
		let y = py
		for (const lens of lenses) {
			const dis = Math.hypot(x - lens.x, y - lens.y)
			if (dis < lens.r) {
				const vv = dis / lens.r
				const ang = Math.atan2(y - lens.y, x - lens.x)
				const push = dis * (1 - vv) ** 1.3 * v * 1.4
				x += Math.cos(ang) * push
				y += Math.sin(ang) * push
			}
		}
		return [x, y]
	}

	const getColor = (value: number): Rgb => {
		const n = rgbColors.length
		const v = Math.abs(value) % n
		const c1 = rgbColors[Math.floor(v) % n]
		const c2 = rgbColors[Math.floor(v + 1) % n]
		const t = (v % 1) ** 0.8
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
		algorithmName: "belzo",
	})
}

new p5(sketch)
