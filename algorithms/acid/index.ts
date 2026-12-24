import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

// Time spent on rows per frame, in milliseconds
const FRAME_BUDGET = 40
const PERLIN_SIZE = 4095

const sketch = (p: p5) => {
	let seed: number
	let palette: Rgb[] = []
	let colors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let image: ImageData
	let row = 0
	let det1 = 0
	let det2 = 0
	let det3 = 0
	let amp = 0
	let dc = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const hexes = await getColorPalette()
		palette = hexes.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(9999999))
		generate()
	}

	// The original fills every physical pixel with set(); here rows are written over several frames
	p.draw = (): void => {
		if (!image || row >= image.height) return
		const start = performance.now()
		const first = row
		const w = image.width
		const data = image.data
		while (row < image.height && performance.now() - start < FRAME_BUDGET) {
			const j = row
			for (let i = 0; i < w; i++) {
				const ang = fbm(i * det2, j * det2) * p.TWO_PI * 2
				const des = fbm(i * det3, j * det3) * amp
				const xx = i + Math.cos(ang) * des
				const yy = j + Math.sin(ang) * des
				const col = getColor(fbm(xx * det1, yy * det1) * colors.length * dc)
				const index = (j * w + i) * 4
				data[index] = col[0]
				data[index + 1] = col[1]
				data[index + 2] = col[2]
				data[index + 3] = 255
			}
			row++
		}
		ctx.putImageData(image, 0, 0, 0, first, w, row - first)
		if (row >= image.height) {
			ctx.canvas.dataset.done = "true"
			p.noLoop()
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		seedNoise(seed)

		colors = shuffle(palette)
		const bg = colors[p.floor(p.random(colors.length))]
		p.background(bg[0], bg[1], bg[2])

		det1 = p.random(0.01) * p.random(1)
		det2 = p.random(0.01) * p.random(1)
		det3 = p.random(0.01) * p.random(1)
		amp = p.random(800) * p.random(1)
		dc = p.random(4, 20) * p.random(1)

		image = ctx.createImageData(ctx.canvas.width, ctx.canvas.height)
		row = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	// p5's noise(x, y) with its default detail, inlined for speed: same table, same values
	let perlin = new Float64Array(PERLIN_SIZE + 1)
	const seedNoise = (value: number): void => {
		let z = value >>> 0
		perlin = new Float64Array(PERLIN_SIZE + 1)
		for (let i = 0; i < PERLIN_SIZE + 1; i++) {
			z = (1664525 * z + 1013904223) % 4294967296
			perlin[i] = z / 4294967296
		}
	}

	const noise2 = (x: number, y: number): number => {
		const ax = x < 0 ? -x : x
		const ay = y < 0 ? -y : y
		let xi = Math.floor(ax)
		let yi = Math.floor(ay)
		let xf = ax - xi
		let yf = ay - yi
		let r = 0
		let ampl = 0.5
		for (let o = 0; o < 4; o++) {
			const of = xi + (yi << 4)
			const rxf = 0.5 * (1 - Math.cos(xf * Math.PI))
			const ryf = 0.5 * (1 - Math.cos(yf * Math.PI))
			let n1 = perlin[of & PERLIN_SIZE]
			n1 += rxf * (perlin[(of + 1) & PERLIN_SIZE] - n1)
			let n2 = perlin[(of + 16) & PERLIN_SIZE]
			n2 += rxf * (perlin[(of + 17) & PERLIN_SIZE] - n2)
			n1 += ryf * (n2 - n1)
			r += n1 * ampl
			ampl *= 0.5
			xi <<= 1
			xf *= 2
			yi <<= 1
			yf *= 2
			if (xf >= 1) {
				xi++
				xf--
			}
			if (yf >= 1) {
				yi++
				yf--
			}
		}
		return r
	}

	const fbm = (x: number, y: number): number => {
		let z = 2
		let rz = 0
		let xx = x
		let yy = y
		for (let i = 1; i < 8; i++) {
			rz += Math.abs((noise2(xx, yy) - 0.5) * 2) / z
			z *= 2
			xx *= 2
			yy *= 2
		}
		return rz
	}

	const getColor = (value: number): Rgb => {
		const v = value % colors.length
		const c1 = colors[Math.floor(v % colors.length)]
		const c2 = colors[Math.floor((v + 1) % colors.length)]
		const m = v % 1
		return [
			c1[0] + (c2[0] - c1[0]) * m,
			c1[1] + (c2[1] - c1[1]) * m,
			c1[2] + (c2[2] - c1[2]) * m,
		]
	}

	const shuffle = (array: Rgb[]): Rgb[] => {
		const result = [...array]
		for (let i = result.length; i > 1; i--) {
			const j = p.floor(p.random(i))
			const tmp = result[j]
			result[j] = result[i - 1]
			result[i - 1] = tmp
		}
		return result
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(9999999))
			generate()
		},
		algorithmName: "acid",
	})
}

new p5(sketch)
