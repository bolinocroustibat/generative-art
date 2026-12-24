import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Flower = { x: number; y: number; s: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let palette: number[][] = []
	let flowers: Flower[] = []
	let next = 0
	let noiseDes = 0
	let noiseDet = 0
	let pwr = 1
	let canvas: HTMLCanvasElement

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		const renderer = p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		canvas = renderer.elt as HTMLCanvasElement
		p.pixelDensity(2)
		p.noLoop()
		colors = await getColorPalette()
		palette = colors.map((hex) => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.noiseDetail(4, 0.5)
		p.background(0)

		// Pixel constants of the 960 px original scale with the canvas
		const unit = p.min(p.width, p.height) / 960

		let des = p.random(10000)
		let det = p.random(0.06, 0.012) * 0.4
		const points = scatter(des, det, unit)

		des = p.random(1000)
		det = p.random(0.001, 0.008)
		pwr = p.random(0.1, 0.2) * 10
		p.noiseDetail(p.floor(p.random(1, 6)), 0.5)
		noiseDes = des
		noiseDet = det
		flowers = points
		next = 0
		canvas.dataset.done = "false"
		p.loop()
	}

	p.draw = (): void => {
		if (next >= flowers.length) return
		const unit = p.min(p.width, p.height) / 960
		p.strokeWeight(unit)
		p.stroke(0, 20)
		const start = performance.now()
		while (next < flowers.length && performance.now() - start < 40) {
			drawFlower(flowers[next], unit)
			next++
		}
		if (next >= flowers.length) {
			canvas.dataset.done = "true"
			p.noLoop()
		}
	}

	const drawFlower = (point: Flower, unit: number): void => {
		const x = point.x
		const y = point.y
		const nx = noiseDes + (x / unit) * noiseDet
		const ny = noiseDes + (y / unit) * noiseDet
		const s = point.s * 0.2

		const tint = (z: number): number[] => {
			const base = paletteColor(p.pow(p.noise(nx, ny, z), pwr) * palette.length)
			const gray = p.random(256)
			const t = p.random(1)
			return base.map((c) => c + (gray - c) * t)
		}
		const c1 = tint(0)
		const c2 = tint(10)
		const c3 = tint(50)
		const c4 = tint(90)

		let col: number[]
		if (p.random(1) < 0.5) {
			col = p.random(1) < 0.5 ? c1 : c2
		} else {
			col = p.random(1) < 0.5 ? c3 : c4
		}
		p.push()
		p.translate(x, y)
		p.fill(col[0], col[1], col[2])
		p.rotate(p.noise(nx, ny) * p.TWO_PI * 2)
		p.ellipse(0, 0, s * 0.4, s * p.random(4, 6))
		p.rotate(-p.HALF_PI * 0.3)
		p.ellipse(0, 0, s * 0.4, s * p.random(4, 6))
		p.rotate(p.HALF_PI * 0.6)
		p.ellipse(0, 0, s * 0.4, s * p.random(4, 6))
		if (p.random(1) < 0.02) {
			const accent = palette[p.floor(p.random(palette.length))]
			p.fill(accent[0], accent[1], accent[2])
			p.ellipse(0, 0, s * 0.4, s * 0.4)
		}
		p.pop()
	}

	// getColor of the original, on plain RGB values
	const paletteColor = (value: number): number[] => {
		const v = p.abs(value) % palette.length
		const c1 = palette[p.floor(v)]
		const c2 = palette[p.floor(v + 1) % palette.length]
		const t = v % 1
		return c1.map((c, i) => c + (c2[i] - c) * t)
	}

	// Dart throwing: keep a point when no kept point is closer than (s + other.s) * 0.02.
	// A spatial hash gives the same result as the original linear scan.
	const scatter = (des: number, det: number, unit: number): Flower[] => {
		const points: Flower[] = []
		const cell = 240 * unit * 0.02
		const buckets = new Map<number, Flower[]>()
		const columns = p.ceil(p.width / cell) + 2
		const keyOf = (cx: number, cy: number): number => cy * columns + cx
		for (let i = 0; i < 50000; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s =
				p.noise(des + (x / unit) * det, des + (y / unit) * det) *
				120 *
				unit *
				p.map(y, 0, p.height, 0.8, 1)
			const cx = p.floor(x / cell) + 1
			const cy = p.floor(y / cell) + 1
			let add = true
			for (let dy = -1; dy <= 1 && add; dy++) {
				for (let dx = -1; dx <= 1 && add; dx++) {
					const bucket = buckets.get(keyOf(cx + dx, cy + dy))
					if (!bucket) continue
					for (const other of bucket) {
						if (p.dist(x, y, other.x, other.y) < (s + other.s) * 0.02) {
							add = false
							break
						}
					}
				}
			}
			if (!add) continue
			const point = { x, y, s }
			points.push(point)
			const key = keyOf(cx, cy)
			const bucket = buckets.get(key)
			if (bucket) bucket.push(point)
			else buckets.set(key, [point])
		}
		return points
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "sorna",
	})
}

new p5(sketch)
