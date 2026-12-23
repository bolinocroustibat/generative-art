import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Point = [number, number]

type Triangle = {
	x: number
	y: number
	a: number
	s: number
	col: Rgb
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D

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
		p.background(...rcol())

		const tris: Triangle[] = []
		for (let i = 0; i < 1000; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const a = p.random(p.TAU)
			const s = p.width * p.random(0.6) * p.random(0.1, 1)
			// Processing drew amp from the random stream; keep the call for the same sequence
			p.random(0.7, 0.9)
			tris.push({ x, y, a, s, col: rcol() })
		}

		p.noStroke()
		// Each triangle is drawn on a 3 x 3 tiling so it wraps around the edges
		for (const t of tris) {
			for (let yy = -1; yy <= 1; yy++) {
				for (let xx = -1; xx <= 1; xx++) {
					const ox = t.x + xx * p.width
					const oy = t.y + yy * p.height
					if (ox + t.s < 0 || ox - t.s > p.width) continue
					if (oy + t.s < 0 || oy - t.s > p.height) continue
					show(t, ox, oy)
				}
			}
		}

		const cc = p.floor(p.random(3, 26))
		const ss = p.width / cc
		const rows = p.ceil(p.height / ss)
		p.rectMode(p.CENTER)
		for (let j = 0; j <= rows; j++) {
			for (let i = 0; i <= cc; i++) {
				const sss = p.max(1, p.floor(ss * 0.02))
				const [r1, g1, b1] = rcol()
				p.fill(r1, g1, b1, 40)
				p.rect(i * ss, j * ss, sss * 3, sss * 3)
				p.fill(...rcol())
				p.rect(i * ss, j * ss, sss, sss)
			}
		}
	}

	const show = (t: Triangle, x: number, y: number): void => {
		const da = p.TWO_PI / 3
		const r1 = t.s * 0.5
		const r2 = t.s * 0.35
		const r3 = t.s * 0.2
		const dark: Rgb = [t.col[0] * 0.8, t.col[1] * 0.8, t.col[2] * 0.8]
		const at = (ang: number, r: number): Point => [
			x + Math.cos(ang) * r,
			y + Math.sin(ang) * r,
		]
		for (let i = 0; i < 3; i++) {
			const a1 = t.a + da * i
			const a2 = a1 + da
			gradientQuad(
				[at(a2, r1), at(a1, r1), at(a1, r1 * 2), at(a2, r1 * 2)],
				"rgba(0,0,0,0.118)",
				"rgba(0,0,0,0)",
			)
			gradientQuad(
				[at(a2, r1), at(a1, r1), at(a1, r2), at(a2, r2)],
				rgba(t.col),
				rgba(dark),
			)
			gradientQuad(
				[at(a2, r2), at(a1, r2), at(a1, r3), at(a2, r3)],
				rgba(t.col),
				rgba(dark),
			)
		}
	}

	// Fills a quad whose first two vertices take colorA and last two colorB,
	// like Processing's per-vertex fill across two parallel edges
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
		const ex = mx + vx - along * dx
		const ey = my + vy - along * dy
		const gradient = ctx.createLinearGradient(mx, my, ex, ey)
		gradient.addColorStop(0, colorA)
		gradient.addColorStop(1, colorB)
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.moveTo(p0[0], p0[1])
		ctx.lineTo(p1[0], p1[1])
		ctx.lineTo(p2[0], p2[1])
		ctx.lineTo(p3[0], p3[1])
		ctx.closePath()
		ctx.fill()
	}

	const rgba = (c: Rgb, alpha = 255): string =>
		`rgba(${c[0]},${c[1]},${c[2]},${alpha / 255})`

	const rcol = (): Rgb => rgbColors[p.floor(p.random(rgbColors.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "tritt",
	})
}

new p5(sketch)
