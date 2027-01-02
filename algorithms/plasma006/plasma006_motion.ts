import p5 from "p5"
import {
	type AtlasSprite,
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	packSprites,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of plasma006: the same planets, orbits and threads. Each pie planet swings
// back and forth about its centre and each dotted orbit ring turns to and fro, every one with
// its own swing and timing. The grid and the threads between planets stay still, drawn once.
// At time 0 it is the still's picture; it loops.

type Rgb = [number, number, number]
type Planet = { x: number; y: number; r: number }

// A pie planet or an orbit, drawn once unturned into an atlas, and how it swings
type Part = AtlasSprite & {
	rot: number
	amp: number
	off: number
}

type Shown = {
	x: number
	y: number
	pie: Part
	orbit: Part | null
	core: Path2D
	coreFill: string
	coreStroke: string
}

const sketch = (p: p5) => {
	let seed: number
	let palette: Rgb[] = []
	let colors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let ready = false
	let backdrop: HTMLCanvasElement
	let threads: HTMLCanvasElement
	let pages: HTMLCanvasElement[] = []
	let shown: Shown[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const hexes = await getColorPalette()
		palette = hexes.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		build()
	}

	// Hue rotation in an HSB space whose hue range is 255: (hue + hr) % 360 is clamped to 255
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

	const line = (
		g: CanvasRenderingContext2D,
		x1: number,
		y1: number,
		x2: number,
		y2: number,
	): void => {
		g.beginPath()
		g.moveTo(x1, y1)
		g.lineTo(x2, y2)
		g.stroke()
	}

	// A 1 px point
	const dot = (g: CanvasRenderingContext2D, x: number, y: number): void => {
		g.fillRect(x - 0.5, y - 0.5, 1, 1)
	}

	// Ring sector whose alpha goes from alp1 at diameter s1 to alp2 at diameter s2
	const arc2 = (
		g: CanvasRenderingContext2D,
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
		const gradient = g.createRadialGradient(x, y, inner, x, y, outer)
		gradient.addColorStop(0, css(col, r1 < r2 ? alp1 : alp2))
		gradient.addColorStop(1, css(col, r1 < r2 ? alp2 : alp1))
		g.fillStyle = gradient
		g.beginPath()
		g.arc(x, y, outer, a1, a2)
		g.arc(x, y, inner, a2, a1, true)
		g.closePath()
		g.fill()
	}

	const rcol = (): Rgb => colors[p.floor(p.random(colors.length))]

	const layer = (): [HTMLCanvasElement, CanvasRenderingContext2D] => {
		const canvas = document.createElement("canvas")
		canvas.width = p.width
		canvas.height = p.height
		const g = canvas.getContext("2d")
		if (!g) throw new Error("no 2D context")
		return [canvas, g]
	}

	const build = (): void => {
		ready = false
		// Like the still, the hue rotation is drawn before the seed is set
		const hr = p.random(360)
		colors = palette.map((c) => rotateHue(c, hr))

		p.randomSeed(seed)
		p.noiseSeed(seed)

		// Drawn in a 960 x 960 space with a 40 px grid
		const size = p.min(p.width, p.height)
		const grid = size / 24

		let bg: CanvasRenderingContext2D
		;[backdrop, bg] = layer()
		bg.lineWidth = 1
		bg.fillStyle = "rgb(252,252,252)"
		bg.fillRect(0, 0, p.width, p.height)
		bg.strokeStyle = css([0, 0, 0], 4)
		for (let y = 0; y < p.height; y += grid) line(bg, 0, y, p.width, y)
		for (let x = 0; x < p.width; x += grid) line(bg, x, 0, x, p.height)
		bg.fillStyle = css([0, 0, 0], 30)
		for (let y = 0; y < p.height; y += grid) {
			for (let x = 0; x < p.width; x += grid) dot(bg, x + 0.5, y + 0.5)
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

		// Each planet's drawing, replayed into the atlas once it is packed
		const painters: {
			part: Part
			paint: (g: CanvasRenderingContext2D) => void
		}[] = []
		const newPart = (w: number, h: number, rot: number): Part => ({
			w: Math.ceil(w) + 4,
			h: Math.ceil(h) + 4,
			page: 0,
			sx: 0,
			sy: 0,
			rot,
			amp: 0,
			off: 0,
		})

		shown = []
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
			const sectors: [number, number, number, Rgb, number, number][] = []
			for (let j = 0; j < cc; j++) {
				const mr = p.random(p.random(0.2, 1), 1)
				sectors.push([
					r * mr,
					an + j * da,
					an + (j + 1) * da,
					rcol(),
					p.random(255),
					p.random(255),
				])
			}
			const pie = newPart(r, r, 0)
			painters.push({
				part: pie,
				paint: (g) => {
					for (const [s, a1, a2, c, al1, al2] of sectors) {
						arc2(g, 0, 0, 0, s, a1, a2, c, al1, al2)
					}
				},
			})

			col = rcol()
			const coreStroke = css(col, 60)
			let a1 = p.random(p.PI)
			p.random(p.TWO_PI)
			const va1 = p.random(-0.05, 0.05) * p.random(1000)
			p.random(-0.05, 0.05)
			p.random(1000)

			let orbit: Part | null = null
			if (p.random(1) < 0.2) {
				amp = p.random(1)
				const rot = p.random(p.TWO_PI)
				cc = p.floor(p.random(3, 55))
				da = p.TWO_PI / cc
				const dots: number[] = []
				for (let k = 0; k < 4000; k++) {
					a1 += va1
					const a = a1 - (a1 % da) * 0.05
					dots.push(Math.cos(a) * r * 1.05, Math.sin(a) * r * 1.05 * amp)
				}
				const part = newPart(r * 2.1 + 2, r * 2.1 * amp + 2, rot)
				const fill = css(col, 60)
				painters.push({
					part,
					paint: (g) => {
						g.fillStyle = fill
						for (let k = 0; k < dots.length; k += 2)
							dot(g, dots[k], dots[k + 1])
					},
				})
				orbit = part
			}

			const coreFill = css(rcol(), p.random(200))
			const core = new Path2D()
			core.ellipse(0, 0, r * 0.05, r * 0.05, 0, 0, p.TWO_PI)
			shown.push({ x: pl.x, y: pl.y, pie, orbit, core, coreFill, coreStroke })
		}

		let th: CanvasRenderingContext2D
		;[threads, th] = layer()
		for (let i = 0; i < planets.length * p.random(0.3, 0.4); i++) {
			const p1 = planets[p.floor(p.random(planets.length))]
			const p2 = planets[p.floor(p.random(planets.length))]
			th.strokeStyle = css(rcol(), p.random(140))
			// A zero stroke weight is ignored by canvas, keep a hairline instead
			th.lineWidth = Math.max(p.random(2), 0.05)
			line(th, p1.x, p1.y, p2.x, p2.y)
			if (p.random(1) < 0.8) {
				// The still's ring here has no width: only its random calls are kept
				rcol()
				rcol()
				p.random(255)
				p.random(255)
			}
		}

		// Motion only, after all of the still's random calls
		for (const s of shown) {
			s.pie.amp = p.random(0.6, 1.4) * (p.random(1) < 0.5 ? -1 : 1)
			s.pie.off = p.random(p.TWO_PI)
			if (s.orbit) {
				s.orbit.amp = p.random(0.5, 1) * (p.random(1) < 0.5 ? -1 : 1)
				s.orbit.off = p.random(p.TWO_PI)
			}
		}

		const parts = painters.map((d) => d.part)
		pages = parts.length > 0 ? packSprites(parts) : []
		for (const { part, paint } of painters) {
			const g = pages[part.page].getContext("2d")
			if (!g) continue
			g.save()
			g.translate(part.sx + part.w / 2, part.sy + part.h / 2)
			paint(g)
			g.restore()
		}
		ready = true
	}

	const blit = (part: Part, x: number, y: number, phase: number): void => {
		const a =
			part.rot + part.amp * (Math.sin(phase + part.off) - Math.sin(part.off))
		const c = Math.cos(a)
		const s = Math.sin(a)
		ctx.setTransform(c, s, -s, c, x, y)
		ctx.drawImage(
			pages[part.page],
			part.sx,
			part.sy,
			part.w,
			part.h,
			-part.w / 2,
			-part.h / 2,
			part.w,
			part.h,
		)
	}

	p.draw = (): void => {
		if (!ready) return
		const phase = loopPhase(p)
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.globalCompositeOperation = "source-over"
		ctx.drawImage(backdrop, 0, 0)
		ctx.lineWidth = 1
		for (const s of shown) {
			blit(s.pie, s.x, s.y, phase)
			if (s.orbit) blit(s.orbit, s.x, s.y, phase)
			ctx.setTransform(1, 0, 0, 1, s.x, s.y)
			ctx.fillStyle = s.coreFill
			ctx.fill(s.core)
			ctx.strokeStyle = s.coreStroke
			ctx.stroke(s.core)
		}
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(threads, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "plasma006_motion",
	})
}

new p5(sketch)
