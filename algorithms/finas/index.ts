import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled and centered on the canvas.
const SPACE = 960

type Rgb = [number, number, number]

// Value noise from a sine hash. Coordinates are rounded to 32-bit floats, which makes
// the large offsets below step visibly.
const hash = (x: number, y: number): number => {
	const d = x * 12.9898 + y * 78.233
	return Math.abs(Math.sin(d) * 43758.5453123) % 1
}

const noise2 = (x: number, y: number): number => {
	const ix = Math.floor(x)
	const iy = Math.floor(y)
	const fx = Math.fround(x % 1)
	const fy = Math.fround(y % 1)
	const a = hash(ix, iy)
	const b = hash(ix + 1, iy)
	const c = hash(ix, iy + 1)
	const d = hash(ix + 1, iy + 1)
	const ux = fx * fx * (3 - 2 * fx)
	const uy = fy * fy * (3 - 2 * fy)
	return a + (b - a) * ux + (c - a) * uy * (1 - ux) + (d - b) * ux * uy
}

const fbm = (x0: number, y0: number): number => {
	let x = x0
	let y = y0
	let val = 0
	let amp = 0.44
	for (let i = 0; i < 4; i++) {
		val += amp * Math.abs(noise2(x, y))
		x = Math.fround(x * 2.2)
		y = Math.fround(y * 1.8)
		amp *= 0.4
	}
	return val
}

const ridge = (h: number, offset: number): number => {
	const v = offset - Math.abs(h)
	return v * v
}

// Ridged multifractal built on fbm
const ridgedMF = (x: number, y: number): number => {
	let sum = 0
	let freq = 1
	let amp = 0.5
	let prev = 1
	for (let i = 0; i < 4; i++) {
		const n = ridge(fbm(Math.fround(x * freq), Math.fround(y * freq)), 0.9)
		sum += n * amp
		sum += n * amp * prev
		prev = n
		freq *= 2
		amp *= 0.5
	}
	return sum
}

const sketch = (p: p5) => {
	let seed: number
	let rgb: Rgb[] = []
	let detAng = 0
	let desAng = 0
	let detDes = 0
	let desDes = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		const colors = await getColorPalette()
		rgb = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): Rgb => rgb[Math.floor(p.random(rgb.length))]

	const getColor = (value: number): Rgb => {
		const v = Math.abs(value) % rgb.length
		const c1 = rgb[Math.floor(v) % rgb.length]
		const c2 = rgb[Math.floor(v + 1) % rgb.length]
		const t = (v % 1) ** 0.5
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	// Displaces a point along a noise field
	const dis = (xx: number, yy: number): { x: number; y: number } => {
		const ang =
			fbm(
				Math.fround(seed + desAng + xx * detAng),
				Math.fround(desAng + yy * detAng),
			) *
			p.PI *
			6
		const des =
			ridgedMF(
				Math.fround(desDes + xx * detDes),
				Math.fround(seed + desDes + yy * detDes),
			) * 100
		return { x: xx + Math.cos(ang) * des, y: yy + Math.sin(ang) * des }
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		detAng = p.random(0.003, 0.004)
		desAng = p.random(1000)
		detDes = p.random(0.0005, 0.001) * 1.2
		desDes = p.random(1000)
		p.background(236)

		const k = p.min(p.width, p.height) / SPACE
		p.push()
		p.translate((p.width - SPACE * k) / 2, (p.height - SPACE * k) / 2)
		p.scale(k)
		// Eighty invisible paths crossing the space, each traced by small displaced dots
		for (let i = 0; i < 80; i++) {
			const x1 = p.random(SPACE)
			const y1 = 0
			const x2 = p.random(SPACE)
			const y2 = SPACE
			p.random(y2 - y1, x2 - x1)
			rcol()
			p.random(4)

			const sub = Math.floor(p.random(60, 200)) * 8
			const ic = p.random(rgb.length)
			const dc = p.random(0.004) * 0.03
			p.noStroke()
			const maxSize = p.random(5, 9) * p.random(0.5, 1.2)
			for (let j = 0; j < sub; j++) {
				const v = p.map(j, 0, sub - 1, 0, 1)
				const xx = p.lerp(x1, x2, v)
				const yy = p.lerp(y1, y2, v)
				const ss = Math.cos(v * j * 0.2 + xx * 0.2) * maxSize
				const col = getColor(p.noise(ic + dc * j) * rgb.length * 4)
				p.fill(col[0], col[1], col[2], 60)
				const q = dis(xx, yy)
				p.ellipse(q.x, q.y, ss, ss)
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "finas",
	})
}

new p5(sketch)
