import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Point = [number, number]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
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

		const size = p.min(p.width, p.height)
		// The Processing sketch was 960 x 960: noise offsets run in its units
		unit = size / 960

		const back = rcol()
		const shaw: Rgb = [back[0] * 0.95, back[1] * 0.95, back[2] * 0.95]
		let colo = rcol()
		for (let tries = 0; tries < 100 && sameColor(colo, back); tries++) {
			colo = rcol()
		}
		p.background(...back)

		// Random packing: a square is kept when it does not overlap the kept ones
		const px: number[] = []
		const py: number[] = []
		const ps: number[] = []
		for (let i = 0; i < 200000; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = size * p.random(0.3) * p.random(1)
			let add = true
			for (let j = 0; j < px.length; j++) {
				const dx = x - px[j]
				const dy = y - py[j]
				const min = (ps[j] + s) * 0.48
				if (dx * dx + dy * dy < min * min) {
					add = false
					break
				}
			}
			if (add) {
				px.push(x)
				py.push(y)
				ps.push(s)
			}
		}

		p.noStroke()
		for (let i = 0; i < px.length; i++) {
			const s = ps[i]
			const dd = s * 0.1
			p.push()
			p.translate(px[i] - dd, py[i] - dd)
			p.rotate(p.random(p.TWO_PI))
			const det = p.random(100)
			const shape = noisePoly(s, 4, det)
			fillPoly(shape, rgba(shaw, 255))
			p.translate(dd, dd)
			fillPoly(shape, rgba(colo, 255))
			const glow = rgb()
			gradientQuad(shape, rgba(glow, 80), rgba(glow, 0))
			p.pop()
		}
	}

	const sameColor = (a: Rgb, b: Rgb): boolean =>
		a[0] === b[0] && a[1] === b[1] && a[2] === b[2]

	// Pure red, green, blue, their mixes, black or white
	const rgb = (): Rgb => [
		p.floor(p.random(2)) * 255,
		p.floor(p.random(2)) * 255,
		p.floor(p.random(2)) * 255,
	]

	// Polygon of cc corners whose radii follow the noise field
	const noisePoly = (s: number, cc: number, det: number): Point[] => {
		const r = s * 0.5
		const da = p.TWO_PI / cc
		const des = (s / unit) * cc
		const points: Point[] = []
		for (let i = 0; i < cc; i++) {
			const a = da * i
			const xx = Math.cos(a)
			const yy = Math.sin(a)
			const rr = (0.2 + p.noise(des + xx * det, des + yy * det) * 0.8) * r
			points.push([xx * rr, yy * rr])
		}
		return points
	}

	const fillPoly = (points: Point[], fill: string | CanvasGradient): void => {
		ctx.fillStyle = fill
		ctx.beginPath()
		ctx.moveTo(points[0][0], points[0][1])
		for (let i = 1; i < points.length; i++) {
			ctx.lineTo(points[i][0], points[i][1])
		}
		ctx.closePath()
		ctx.fill()
	}

	// The first half of the corners takes colorA and the second half colorB,
	// like Processing's per-vertex fill; the blend runs between the two halves
	const gradientQuad = (pts: Point[], colorA: string, colorB: string): void => {
		const [p0, p1, p2, p3] = pts
		const mx = (p0[0] + p1[0]) * 0.5
		const my = (p0[1] + p1[1]) * 0.5
		let dx = p1[0] - p0[0]
		let dy = p1[1] - p0[1]
		const len = Math.hypot(dx, dy) || 1
		dx /= len
		dy /= len
		const vx = (p2[0] + p3[0]) * 0.5 - mx
		const vy = (p2[1] + p3[1]) * 0.5 - my
		const along = vx * dx + vy * dy
		const gradient = ctx.createLinearGradient(
			mx,
			my,
			mx + vx - along * dx,
			my + vy - along * dy,
		)
		gradient.addColorStop(0, colorA)
		gradient.addColorStop(1, colorB)
		fillPoly(pts, gradient)
	}

	const rgba = (c: Rgb, alpha: number): string =>
		`rgba(${c[0]},${c[1]},${c[2]},${alpha / 255})`

	const rcol = (): Rgb => rgbColors[p.floor(p.random(rgbColors.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "win",
	})
}

new p5(sketch)
