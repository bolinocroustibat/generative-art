import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

type Disc = { x: number; y: number; s: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// The Processing sketch is P3D with ortho() and flat shapes: a 2D canvas draws the same picture
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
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
		ctx.setTransform(p.pixelDensity(), 0, 0, p.pixelDensity(), 0, 0)
		ctx.fillStyle = rgba(rcol(), 255)
		ctx.fillRect(0, 0, p.width, p.height)

		// The Processing sketch was 960 px wide
		const u = p.width / 960

		ctx.lineWidth = u
		for (let i = 0; i < 10000; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.width * p.random(0.02)
			const a1 = p.random(p.TWO_PI)
			const a2 = a1 + p.random(p.HALF_PI)
			ctx.strokeStyle = rgba(rcol(), 255)
			ctx.beginPath()
			ctx.arc(x, y, s * 0.5, a1, a2)
			ctx.stroke()
		}

		const points: Disc[] = []
		for (let i = 0; i < 10000; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.width * p.random(0.5) * p.random(0.5, 1)
			let add = true
			for (const other of points) {
				if (p.dist(other.x, other.y, x, y) < (other.s + s) * 0.5) {
					add = false
					break
				}
			}
			if (add) points.push({ x, y, s })
		}

		const black: Rgb = [0, 0, 0]
		const white: Rgb = [255, 255, 255]
		for (const disc of points) {
			const cc = p.floor(p.random(-7, 5))
			for (let j = 0; j < cc; j++) {
				const a1 = p.random(p.TWO_PI)
				const a2 = a1 + p.random(p.PI * 1.2)
				arc2(
					disc.x,
					disc.y,
					disc.s,
					disc.s * p.random(1, 7),
					a1,
					a2,
					rcol(),
					240,
					0,
				)
			}
			arc2(disc.x, disc.y, disc.s, disc.s + 80 * u, 0, p.TWO_PI, black, 6, 0)
			arc2(disc.x, disc.y, disc.s, disc.s + 30 * u, 0, p.TWO_PI, black, 12, 0)
			ellipse(disc.x + u, disc.y + u, disc.s + 2 * u, black, 10)
			ellipse(disc.x, disc.y, disc.s, rcol(), 255)
			ellipse(disc.x, disc.y, disc.s * 0.64, white, 200)
			ellipse(disc.x, disc.y, disc.s * 0.6, rcol(), 255)

			const pp: Disc[] = []
			for (let k = 0; k < 1000; k++) {
				const a = p.random(p.TWO_PI)
				const s = disc.s * p.random(0.2)
				const dd = p.random(disc.s - s) * p.random(0.3)
				const x = disc.x + p.cos(a) * dd
				const y = disc.y + p.sin(a) * dd
				let add = true
				for (const other of pp) {
					if (p.dist(other.x, other.y, x, y) < (other.s + s) * 0.6) {
						add = false
						break
					}
				}
				if (add) pp.push({ x, y, s })
			}
			for (const small of pp) {
				arc2(
					small.x,
					small.y,
					small.s,
					small.s * 1.2,
					0,
					p.TWO_PI,
					black,
					10,
					0,
				)
				ellipse(small.x, small.y, small.s, rcol(), 255)
				ellipse(small.x, small.y, small.s * 0.64, white, 200)
				ellipse(small.x, small.y, small.s * 0.6, rcol(), 255)
			}
		}
	}

	const ellipse = (
		x: number,
		y: number,
		s: number,
		col: Rgb,
		alpha: number,
	): void => {
		ctx.fillStyle = rgba(col, alpha)
		ctx.beginPath()
		ctx.arc(x, y, Math.max(0, s * 0.5), 0, p.TWO_PI)
		ctx.fill()
	}

	// Ring sector between diameters s1 and s2, fading from alpha shd1 to shd2
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		a1: number,
		a2: number,
		col: Rgb,
		shd1: number,
		shd2: number,
	): void => {
		const r1 = Math.max(0, s1 * 0.5)
		const r2 = Math.max(r1, s2 * 0.5)
		if (r2 <= r1) return
		const gradient = ctx.createRadialGradient(x, y, r1, x, y, r2)
		gradient.addColorStop(0, rgba(col, shd1))
		gradient.addColorStop(1, rgba(col, shd2))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, r2, a1, a2)
		ctx.arc(x, y, r1, a2, a1, true)
		ctx.closePath()
		ctx.fill()
	}

	const rgba = (col: Rgb, alpha: number): string => {
		return `rgba(${col[0]},${col[1]},${col[2]},${alpha / 255})`
	}

	const rcol = (): Rgb => {
		return rgbColors[p.floor(p.random(rgbColors.length))]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "caramelo",
	})
}

new p5(sketch)
