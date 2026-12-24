import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

// Drawn in a 960 x 960 space, scaled to the canvas
const SPACE = 960

// Value noise from a sine hash, summed over four octaves
const random2 = (x: number, y: number): number =>
	Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453123) % 1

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

const fbm = (x0: number, y0: number): number => {
	let x = x0
	let y = y0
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
	let colors: Rgb[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = (await getColorPalette()).map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	// Smooth walk along the palette
	const getColor = (value: number): Rgb => {
		const v = Math.abs(value) % colors.length
		const c1 = colors[Math.floor(v) % colors.length]
		const c2 = colors[Math.floor(v + 1) % colors.length]
		const t = (v % 1) ** 0.5
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		const ctx = p.drawingContext as CanvasRenderingContext2D
		const width = ctx.canvas.width
		const height = ctx.canvas.height
		const image = ctx.createImageData(width, height)
		const data = image.data
		data.fill(252)

		// Each point is a small square written straight into the pixels
		const unit = Math.min(width, height) / SPACE
		const size = Math.max(1, Math.round(unit))
		const offsetX = (width - SPACE * unit) / 2
		const offsetY = (height - SPACE * unit) / 2
		const point = (x: number, y: number, c: Rgb, alpha: number): void => {
			const a = alpha / 255
			const px = Math.round(offsetX + x * unit - size / 2)
			const py = Math.round(offsetY + y * unit - size / 2)
			for (let j = Math.max(0, py); j < Math.min(height, py + size); j++) {
				for (let i = Math.max(0, px); i < Math.min(width, px + size); i++) {
					const k = (j * width + i) * 4
					data[k] += (c[0] - data[k]) * a
					data[k + 1] += (c[1] - data[k + 1]) * a
					data[k + 2] += (c[2] - data[k + 2]) * a
				}
			}
		}

		const detAng = p.random(0.012) * p.random(1)
		const desAng = p.random(0.012) * p.random(1)
		const detDes = p.random(0.012) * p.random(1)
		const desDes = p.random(0.012) * p.random(1)

		// Warps a position by an fbm-driven angle and distance
		const displace = (xx: number, yy: number): [number, number] => {
			const ang = fbm(desAng + xx * detAng, desAng + yy * detAng) * p.PI * 4
			const des = fbm(desDes + xx * detDes, desDes + yy * detDes) * 100
			return [xx + Math.cos(ang) * des, yy + Math.sin(ang) * des]
		}

		const a1 = p.random(0.04) * p.random(1)
		const a2 = p.random(0.04) * p.random(1)
		const amp1 = p.random(1) * p.random(1) * p.random(1)
		const amp2 = p.random(1) * p.random(1) * p.random(1)
		const rot = p.random(-0.02, 0.02) * p.random(1)

		const radius = SPACE * 0.45
		const count = Math.floor(p.PI * 0.5 * radius * radius * 5)
		const step = p.PI / 3
		for (let i = 0; i < count; i++) {
			let ang = p.random(p.TAU)
			ang -= (ang % step) * p.random(p.random(0.3), 1)
			let dis = radius * Math.sqrt(p.random(1)) * p.random(0.8, 1)
			dis -= (dis % 80) * p.random(1) * p.random(0.5, 1)
			dis += Math.cos(ang * 4) * 8 + Math.cos(ang * 12) * 4
			ang += Math.cos(dis * a1) * amp1 + Math.cos(dis * a2) * amp2 + dis * rot
			const [xx, yy] = displace(
				SPACE * 0.5 + Math.cos(ang) * dis,
				SPACE * 0.5 + Math.sin(ang) * dis,
			)
			const c = getColor(
				p.noise(ang + dis * 0.001, dis * 0.004) * colors.length,
			)
			point(xx, yy, c, p.random(20, 40))
		}

		ctx.putImageData(image, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "cirnoi",
	})
}

new p5(sketch)
