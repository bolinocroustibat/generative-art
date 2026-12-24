import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

// Drawn in a 960 x 960 space, scaled to cover the canvas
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
	return a + (b - a) * ux ** 1.2 + (c - a) * uy * (1 - ux) + (d - b) * ux * uy
}

const fbm = (xi: number, yi: number): number => {
	let x = xi
	let y = yi
	let val = -0.1
	let amp = 0.44
	for (let i = 0; i < 4; i++) {
		val += amp * Math.abs(noise2(x, y))
		x *= 2.2
		y *= 1.8
		amp *= 0.4
	}
	return val
}

const ridge = (h: number, offset: number): number => {
	const v = offset - Math.abs(h)
	return v * v
}

const ridgedMF = (x: number, y: number): number => {
	let sum = 0
	let freq = 1
	let amp = 0.5
	let prev = 1
	for (let i = 0; i < 4; i++) {
		const n = ridge(fbm(x * freq, y * freq), 0.9)
		sum += n * amp
		sum += n * amp * prev
		prev = n
		freq *= 2
		amp *= 0.5
	}
	return sum
}

const hexToRgb = (hex: string): Rgb => {
	const n = Number.parseInt(hex.replace("#", ""), 16)
	return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

const sketch = (p: p5) => {
	let seed: number
	let palette: Rgb[] = []
	let detAng = 0
	let desAng = 0
	let detDes = 0
	let desDes = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		const colors = await getColorPalette()
		palette = colors.map(hexToRgb)
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (value: number): Rgb => {
		const n = palette.length
		const v = Math.abs(value) % n
		const c1 = palette[Math.floor(v % n)]
		const c2 = palette[Math.floor((v + 1) % n)]
		const t = (v % 1) ** 0.2
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	// Displaces a point along a fractal-noise angle by a ridged-noise distance
	const dis = (xx: number, yy: number): [number, number] => {
		const ang =
			fbm(seed + desAng + xx * detAng, desAng + yy * detAng) * p.PI * 7
		const des =
			ridgedMF(desDes + xx * detDes, seed + desDes + yy * detDes) * 160
		return [xx + Math.cos(ang) * des, yy + Math.sin(ang) * des]
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		detAng = p.random(0.003, 0.004)
		desAng = p.random(1000)
		detDes = p.random(0.0005, 0.001) * 1.2
		desDes = p.random(1000)

		p.background(236)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const k = p.max(p.width, p.height) / SPACE
		p.push()
		p.translate((p.width - SPACE * k) / 2, (p.height - SPACE * k) / 2)
		p.scale(k)

		const dot = (x: number, y: number, d: number, style: string): void => {
			ctx.fillStyle = style
			ctx.beginPath()
			ctx.arc(x, y, Math.abs(d) / 2, 0, Math.PI * 2)
			ctx.fill()
		}

		for (let i = 0; i < 60; i++) {
			const x1 = p.random(SPACE)
			const y1 = 0
			const x2 = p.random(SPACE)
			const y2 = SPACE
			p.random(y2 - y1, x2 - x1)
			p.random(palette.length)
			p.random(4)

			const sub = p.floor(p.random(80, 140)) * 8
			const ic = p.random(palette.length)
			const dc = p.random(0.004) * 0.03
			const maxSize = p.random(2, 9) * p.random(0.5, 1.2) * 12
			for (let j = 0; j < sub; j++) {
				const v = j / (sub - 1)
				const xx = p.lerp(x1, x2, v)
				const yy = p.lerp(y1, y2, v)
				const ss = Math.cos(v * j * 0.2 + xx * 0.2) * maxSize * 0.4
				const c = getColor(p.noise(ic + dc * j) * palette.length * 4)
				const style = `rgba(${c[0]},${c[1]},${c[2]},${60 / 255})`
				const [px, py] = dis(xx, yy)
				if (p.random(1) < 0.004) dot(px, py, ss * 6, style)
				dot(px, py, ss, style)
				dot(px, py, ss * 0.4, `rgba(255,255,255,${240 / 255})`)
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "penas",
	})
}

new p5(sketch)
