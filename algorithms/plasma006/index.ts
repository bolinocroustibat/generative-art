import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Planet = { x: number; y: number; r: number }

const sketch = (p: p5) => {
	let seed: number
	let palette: Rgb[] = []
	let colors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let strokeRgb: Rgb | null = null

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
		seed = p.floor(p.random(999999))
		generate()
	}

	// Processing's colorMode(HSB) has a hue range of 255: (hue + hr) % 360 is clamped to 255
	const rotateHue = (c: Rgb, hr: number): Rgb => {
		const r = c[0] / 255
		const g = c[1] / 255
		const b = c[2] / 255
		const max = Math.max(r, g, b)
		const min = Math.min(r, g, b)
		const delta = max - min
		let h = 0
		if (delta > 0) {
			if (max === r) h = ((g - b) / delta + 6) % 6
			else if (max === g) h = (b - r) / delta + 2
			else h = (r - g) / delta + 4
		}
		const s = max === 0 ? 0 : delta / max
		const hue = Math.min(((h / 6) * 255 + hr) % 360, 255) / 255
		const v = max
		const i = Math.floor(hue * 6)
		const f = hue * 6 - i
		const pp = v * (1 - s)
		const q = v * (1 - f * s)
		const t = v * (1 - (1 - f) * s)
		const rgb: [number, number, number][] = [
			[v, t, pp],
			[q, v, pp],
			[pp, v, t],
			[pp, q, v],
			[t, pp, v],
			[v, pp, q],
		]
		const [rr, gg, bb] = rgb[i % 6]
		return [rr * 255, gg * 255, bb * 255]
	}

	const css = (c: Rgb, a: number): string =>
		`rgba(${c[0]},${c[1]},${c[2]},${p.constrain(a, 0, 255) / 255})`

	const stroke = (c: Rgb | null, a = 255): void => {
		strokeRgb = c
		if (c) ctx.strokeStyle = css(c, a)
	}

	const line = (x1: number, y1: number, x2: number, y2: number): void => {
		if (!strokeRgb) return
		ctx.beginPath()
		ctx.moveTo(x1, y1)
		ctx.lineTo(x2, y2)
		ctx.stroke()
	}

	// Processing point() with strokeWeight 1
	const dot = (x: number, y: number): void => {
		ctx.fillRect(x - 0.5, y - 0.5, 1, 1)
	}

	// Ring sector whose alpha goes from alp1 at diameter s1 to alp2 at diameter s2
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		a1: number,
		a2: number,
		col: Rgb,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		if (r1 === r2) return
		const inner = Math.min(r1, r2)
		const outer = Math.max(r1, r2)
		const gradient = ctx.createRadialGradient(x, y, inner, x, y, outer)
		gradient.addColorStop(0, css(col, r1 < r2 ? alp1 : alp2))
		gradient.addColorStop(1, css(col, r1 < r2 ? alp2 : alp1))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, outer, a1, a2)
		ctx.arc(x, y, inner, a2, a1, true)
		ctx.closePath()
		ctx.fill()
	}

	const rcol = (): Rgb => colors[p.floor(p.random(colors.length))]

	const generate = (): void => {
		// Like the original, the hue rotation is drawn before the seed is set
		const hr = p.random(360)
		colors = palette.map((c) => rotateHue(c, hr))

		p.randomSeed(seed)
		p.noiseSeed(seed)

		// The Processing sketch was 960 x 960 with a 40 px grid
		const size = p.min(p.width, p.height)
		const grid = size / 24

		ctx.globalCompositeOperation = "source-over"
		ctx.lineWidth = 1
		ctx.fillStyle = "rgb(252,252,252)"
		ctx.fillRect(0, 0, p.width, p.height)

		stroke([0, 0, 0], 4)
		for (let y = 0; y < p.height; y += grid) line(0, y, p.width, y)
		for (let x = 0; x < p.width; x += grid) line(x, 0, x, p.height)

		ctx.fillStyle = css([0, 0, 0], 30)
		for (let y = 0; y < p.height; y += grid) {
			for (let x = 0; x < p.width; x += grid) dot(x + 0.5, y + 0.5)
		}

		const planets: Planet[] = []
		for (let i = 0; i < 10000; i++) {
			let x = p.random(p.width)
			let y = p.random(p.height)
			x -= x % grid
			y -= y % grid
			const s = size * p.random(0.04, 0.7)
			let add = true
			for (const q of planets) {
				if (p.dist(x, y, q.x, q.y) < (s + q.r) * 0.5) {
					add = false
					break
				}
			}
			if (add) planets.push({ x, y, r: s })
		}

		for (const pl of planets) {
			if (p.random(1) < 0.6) continue
			const r = pl.r
			let cc =
				r *
				r *
				p.PI *
				p.random(0.4, 0.5) *
				p.random(0.02) *
				p.random(1) *
				p.random(p.random(1))
			let amp = p.random(0.4, 1.2)
			let col = rcol()
			let da = p.TWO_PI / cc
			const an = p.random(p.TWO_PI)
			stroke(null)
			for (let j = 0; j < cc; j++) {
				const mr = p.random(p.random(0.2, 1), 1)
				arc2(
					pl.x,
					pl.y,
					0,
					r * mr,
					an + j * da,
					an + (j + 1) * da,
					rcol(),
					p.random(255),
					p.random(255),
				)
			}

			col = rcol()
			stroke(col, 60)
			let a1 = p.random(p.PI)
			p.random(p.TWO_PI)
			const va1 = p.random(-0.05, 0.05) * p.random(1000)
			p.random(-0.05, 0.05)
			p.random(1000)

			if (p.random(1) < 0.2) {
				amp = p.random(1)
				const rot = p.random(p.TWO_PI)
				const cr = Math.cos(rot)
				const sr = Math.sin(rot)
				cc = p.floor(p.random(3, 55))
				da = p.TWO_PI / cc
				ctx.fillStyle = css(col, 60)
				for (let k = 0; k < 4000; k++) {
					a1 += va1
					const a = a1 - (a1 % da) * 0.05
					const lx = Math.cos(a) * r * 1.05
					const ly = Math.sin(a) * r * 1.05 * amp
					dot(pl.x + lx * cr - ly * sr, pl.y + lx * sr + ly * cr)
				}
			}

			ctx.fillStyle = css(rcol(), p.random(200))
			ctx.beginPath()
			ctx.ellipse(pl.x, pl.y, r * 0.05, r * 0.05, 0, 0, p.TWO_PI)
			ctx.fill()
			ctx.stroke()
		}

		for (let i = 0; i < planets.length * p.random(0.3, 0.4); i++) {
			const p1 = planets[p.floor(p.random(planets.length))]
			const p2 = planets[p.floor(p.random(planets.length))]
			stroke(rcol(), p.random(140))
			// A zero stroke weight is ignored by canvas, keep a hairline instead
			ctx.lineWidth = Math.max(p.random(2), 0.05)
			line(p1.x, p1.y, p2.x, p2.y)
			if (p.random(1) < 0.8) {
				const dis = p.dist(p1.x, p1.y, p2.x, p2.y)
				const a = Math.atan2(p2.y - p1.y, p2.x - p1.x)
				stroke(null)
				// fill(rcol(), 4) in the original, overridden by arc2
				rcol()
				// Both diameters are equal in the original, so this ring has no width
				arc2(
					p1.x,
					p1.y,
					dis,
					dis,
					a,
					a + p.HALF_PI,
					rcol(),
					p.random(255),
					p.random(255),
				)
			}
		}
		ctx.lineWidth = 1
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "plasma006",
	})
}

new p5(sketch)
