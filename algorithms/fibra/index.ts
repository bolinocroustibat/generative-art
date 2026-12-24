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
	let amp = 0.5
	for (let i = 0; i < 4; i++) {
		val += amp * Math.abs(noise2(x, y))
		x = Math.fround(x * 2)
		y = Math.fround(y * 2)
		amp *= 0.5
	}
	return val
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
			fbm(
				Math.fround(desDes + xx * detDes),
				Math.fround(seed + desDes + yy * detDes),
			) * 60
		return { x: xx + Math.cos(ang) * des, y: yy + Math.sin(ang) * des }
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		detAng = p.random(0.01)
		desAng = p.random(1000)
		detDes = p.random(0.01)
		desDes = p.random(1000)
		p.background(230)

		const k = p.min(p.width, p.height) / SPACE
		p.push()
		p.translate((p.width - SPACE * k) / 2, (p.height - SPACE * k) / 2)
		p.scale(k)
		// Eight straight strokes crossing the space, each trailed by a fan of displaced lines
		for (let i = 0; i < 8; i++) {
			const x1 = p.random(SPACE)
			const y1 = 0
			const x2 = p.random(SPACE)
			const y2 = SPACE
			const ang = p.random(y2 - y1, x2 - x1)
			const c = rcol()
			p.stroke(c[0], c[1], c[2])
			p.strokeWeight(p.random(4))
			p.line(x1, y1, x2, y2)

			const sub = Math.floor(p.random(60, 200)) * 18
			const ic = p.random(rgb.length)
			const dc = p.random(0.004) * 0.04
			const da = p.random(p.PI)
			const amp = p.random(0.4)
			for (let j = 0; j < sub; j++) {
				const v = p.map(j, 0, sub - 1, 0, 1)
				const xx = p.lerp(x1, x2, v)
				const yy = p.lerp(y1, y2, v)
				const ss = Math.cos(v * j * 0.2 + xx * 0.2) * 250
				const col = getColor(p.noise(ic + dc * j) * rgb.length * 4)
				p.stroke(col[0], col[1], col[2], 80)
				const q = dis(xx, yy)
				p.line(
					q.x,
					q.y,
					q.x + Math.cos(ang + da - amp) * ss,
					q.y + Math.sin(ang + da - amp) * ss,
				)
				p.line(
					q.x,
					q.y,
					q.x + Math.cos(ang + da + amp) * ss,
					q.y + Math.sin(ang + da + amp) * ss,
				)
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "fibra",
	})
}

new p5(sketch)
