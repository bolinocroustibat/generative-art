import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to the canvas.
const SPACE = 960

const random2 = (x: number, y: number): number => {
	const d = x * 12.9898 + y * 78.233
	return Math.abs(Math.sin(d) * 43758.5453123) % 1
}

const noise2 = (x: number, y: number): number => {
	const ix = Math.floor(x)
	const iy = Math.floor(y)
	const fx = x % 1
	const fy = y % 1
	const a = random2(ix, iy)
	const b = random2(ix + 1, iy)
	const c = random2(ix, iy + 1)
	const d = random2(ix + 1, iy + 1)
	const ux = fx * fx * (3 - 2 * fx)
	const uy = fy * fy * (3 - 2 * fy)
	return a + (b - a) * ux + (c - a) * uy * (1 - ux) + (d - b) * ux * uy
}

const fbm = (x: number, y: number): number => {
	let val = 0
	let amp = 0.5
	for (let i = 0; i < 4; i++) {
		val += amp * Math.abs(noise2(x, y))
		x *= 2
		y *= 2
		amp *= 0.5
	}
	return val
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	let rgb: number[][] = []

	const getColor = (value: number): number[] => {
		const v = Math.abs(value) % rgb.length
		const c1 = rgb[Math.floor(v) % rgb.length]
		const c2 = rgb[Math.floor(v + 1) % rgb.length]
		const t = (v % 1) ** 0.5
		return [0, 1, 2].map((k) => Math.round(c1[k] + (c2[k] - c1[k]) * t))
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		rgb = colors.map((c) => {
			const col = p.color(c)
			return [p.red(col), p.green(col), p.blue(col)]
		})
		p.resetMatrix()
		p.background(getRandomColor(p, colors))
		const sc = p.min(p.width, p.height) / SPACE
		p.translate((p.width - SPACE * sc) / 2, (p.height - SPACE * sc) / 2)
		p.scale(sc)

		const detAng = 0.012 * p.random(0.8, 1) * 0.08
		const desAng = 0.012 * p.random(0.8, 1) * 0.08
		const detDes = 0.012 * p.random(0.8, 1) * 0.12
		const desDes = 0.012 * p.random(0.8, 1) * 0.12

		const a1 = p.random(0.04) * p.random(1)
		const a2 = p.random(0.04) * p.random(1)
		const amp1 = p.random(1) * p.random(1) * p.random(1)
		const amp2 = p.random(1) * p.random(1) * p.random(1)
		const rot = p.random(-0.02, 0.02) * p.random(0.1)

		const ctx = p.drawingContext as CanvasRenderingContext2D
		const radius = SPACE * 0.6
		const ccc = p.floor(p.PI * 0.5 * radius * radius * 0.3)
		for (let i = 0; i < ccc; i++) {
			let ang = p.random(p.TWO_PI)
			ang -= (ang % (p.PI / 3)) * p.random(p.random(0.7), 1)
			let dis = radius * p.sqrt(p.random(1)) * p.random(0.6, 1)
			dis -= (dis % (6 + i * 0.31)) * p.random(1) * p.random(0.9, 1)
			ang += p.cos(dis * a1) * amp1 + p.cos(dis * a2) * amp2 + dis * rot
			let xx = SPACE * 0.5 + p.cos(ang) * dis
			let yy = SPACE * 0.5 + p.sin(ang) * dis
			const da =
				fbm(seed + desAng + xx * detAng, desAng + yy * detAng) * p.PI * 6
			const dd = fbm(desDes + xx * detDes, seed + desDes + yy * detDes) * 180
			xx += p.cos(da) * dd
			yy += p.sin(da) * dd
			const alp = p.random(20, 40) * 2.4
			const col = getColor(
				p.noise(ang * 0.2 + dis * 0.01 * 0.2, dis * 0.04 * 0.02) *
					colors.length,
			)
			ctx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${alp / 255})`
			ctx.fillRect(xx - 0.5, yy - 0.5, 1, 1)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "noicir",
	})
}

new p5(sketch)
