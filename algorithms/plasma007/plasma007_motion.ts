import p5 from "p5"
import {
	type AtlasSprite,
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	packSprites,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of plasma007: the same planets and rays. In each planet the striped quarter
// and the pale three-quarter ring swing about the centre, each with its own speed, reach and
// timing, so they slide over and away from each other. The grid and the rays stay still, drawn
// once. At time 0 it is the still's picture; it loops.

type Rgb = [number, number, number]
type Planet = { x: number; y: number; r: number }
type Point = { x: number; y: number }
type Segment = { p1: Point; p2: Point }

// The striped quarter of a planet, drawn once into an atlas with its centre at (PAD, PAD)
type Quarter = AtlasSprite & { paint: (g: CanvasRenderingContext2D) => void }

type Shown = {
	x: number
	y: number
	a: number
	quarter: Quarter
	ring: [Path2D, CanvasGradient][]
	core: [Path2D, CanvasGradient | string][]
	qAmp: number
	qOff: number
	rAmp: number
	rOff: number
}

const PAD = 2

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let ready = false
	let backdrop: HTMLCanvasElement
	let pages: HTMLCanvasElement[] = []
	let shown: Shown[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const hexes = await getColorPalette()
		colors = hexes.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		build()
	}

	const css = (c: Rgb, a = 255): string =>
		`rgba(${c[0]},${c[1]},${c[2]},${p.constrain(a, 0, 255) / 255})`

	const rcol = (): Rgb => colors[p.floor(p.random(colors.length))]

	const getColor = (): Rgb => {
		const v = p.random(colors.length) % colors.length
		const c1 = colors[Math.floor(v) % colors.length]
		const c2 = colors[Math.floor(v + 1) % colors.length]
		const t = v % 1
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	const line = (x1: number, y1: number, x2: number, y2: number): void => {
		ctx.beginPath()
		ctx.moveTo(x1, y1)
		ctx.lineTo(x2, y2)
		ctx.stroke()
	}

	const lineDot = (
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		sep: number,
		amp: number,
	): void => {
		const dis = p.dist(x1, y1, x2, y2)
		const ang = Math.atan2(y2 - y1, x2 - x1)
		const dx = Math.cos(ang)
		const dy = Math.sin(ang)
		for (let i = 0; i < dis; i += sep) {
			const di = Math.min(i + sep * amp, dis)
			line(x1 + dx * i, y1 + dy * i, x1 + dx * di, y1 + dy * di)
		}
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
		g.fill(sector(x, y, inner, outer, a1, a2))
	}

	const sector = (
		x: number,
		y: number,
		inner: number,
		outer: number,
		a1: number,
		a2: number,
	): Path2D => {
		const path = new Path2D()
		path.arc(x, y, outer, a1, a2)
		path.arc(x, y, inner, a2, a1, true)
		path.closePath()
		return path
	}

	// The gradient and the path of arc2, centred on the origin
	const arc2Parts = (
		s1: number,
		s2: number,
		a1: number,
		a2: number,
		col: Rgb,
		alp1: number,
		alp2: number,
	): [Path2D, CanvasGradient] => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const inner = Math.min(r1, r2)
		const outer = Math.max(r1, r2)
		const gradient = ctx.createRadialGradient(0, 0, inner, 0, 0, outer)
		gradient.addColorStop(0, css(col, r1 < r2 ? alp1 : alp2))
		gradient.addColorStop(1, css(col, r1 < r2 ? alp2 : alp1))
		return [sector(0, 0, inner, outer, a1, a2), gradient]
	}

	const intersect = (l1: Segment, l2: Segment): Point | null => {
		const { x: x1, y: y1 } = l1.p1
		const { x: x2, y: y2 } = l1.p2
		const { x: x3, y: y3 } = l2.p1
		const { x: x4, y: y4 } = l2.p2
		const a1 = y2 - y1
		const b1 = x1 - x2
		const c1 = a1 * x1 + b1 * y1
		const a2 = y4 - y3
		const b2 = x3 - x4
		const c2 = a2 * x3 + b2 * y3
		const det = a1 * b2 - a2 * b1
		if (det === 0) return null
		const x = (b2 * c1 - b1 * c2) / det
		const y = (a1 * c2 - a2 * c1) / det
		if (
			x > Math.min(x1, x2) &&
			x < Math.max(x1, x2) &&
			x > Math.min(x3, x4) &&
			x < Math.max(x3, x4) &&
			y > Math.min(y1, y2) &&
			y < Math.max(y1, y2) &&
			y > Math.min(y3, y4) &&
			y < Math.max(y3, y4)
		) {
			return { x, y }
		}
		return null
	}

	const build = (): void => {
		ready = false
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		p.randomSeed(seed)
		p.noiseSeed(seed)

		// Drawn in a 960 x 960 space with an 80 px grid
		const size = p.min(p.width, p.height)
		const unit = size / 960
		const grid = size / 12

		ctx.globalCompositeOperation = "source-over"
		ctx.lineWidth = 1
		ctx.lineCap = "round"
		ctx.fillStyle = "rgb(252,252,252)"
		ctx.fillRect(0, 0, p.width, p.height)

		for (let y = 0; y < p.height; y += grid) {
			for (let x = 0; x < p.width; x += grid) {
				ctx.fillStyle = css(rcol(), 20)
				if (p.random(1) < 0.1) {
					ctx.fillRect(
						x + 2 * unit,
						y + 2 * unit,
						grid - 3 * unit,
						grid - 3 * unit,
					)
				}
				ctx.fillRect(
					x + grid * 0.5 - 2.5 * unit,
					y + grid * 0.5 - 2.5 * unit,
					2 * unit,
					2 * unit,
				)
			}
		}

		ctx.strokeStyle = css([0, 0, 0], 5)
		for (let y = 0; y < p.height; y += grid) line(0, y, p.width, y)
		for (let x = 0; x < p.width; x += grid) line(x, 0, x, p.height)

		ctx.fillStyle = css([0, 0, 0], 30)
		for (let y = 0; y < p.height; y += grid) {
			for (let x = 0; x < p.width; x += grid) ctx.fillRect(x, y, 1, 1)
		}

		const planets: Planet[] = []
		const angles: number[] = []
		const des = p.random(1000)
		const det = p.random(0.002) / unit
		for (let i = 0; i < 1000; i++) {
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
			if (add) {
				planets.push({ x, y, r: s })
				angles.push(p.noise(des + x * det, des + y * det) * p.TWO_PI * 2)
			}
		}

		// Four rays from each planet, cut at their first crossing with a later ray
		const diag = p.dist(0, 0, p.width, p.height)
		let lines: Segment[] = []
		planets.forEach((pl, i) => {
			const cc = 4
			const da = p.TWO_PI / cc
			const a = angles[i]
			for (let j = 0; j < cc; j++) {
				lines.push({
					p1: { x: pl.x, y: pl.y },
					p2: {
						x: pl.x + Math.cos(a + da * j) * diag,
						y: pl.y + Math.sin(a + da * j) * diag,
					},
				})
			}
		})

		const newLines: Segment[] = []
		for (let j = 0; j < lines.length; j++) {
			const l1 = lines[j]
			let minDis = diag + 1
			let min: Point | null = null
			for (let i = j + 1; i < lines.length; i++) {
				const hit = intersect(l1, lines[i])
				if (hit) {
					const dis = p.dist(l1.p1.x, l1.p1.y, hit.x, hit.y)
					if (dis < minDis) {
						minDis = dis
						min = hit
					}
				}
			}
			if (min) newLines.push({ p1: { ...l1.p1 }, p2: { ...min } })
		}
		lines = newLines

		// Each cut ray is extended again until it hits one of the later rays
		for (let j = 0; j < lines.length; j++) {
			const l1 = lines[j]
			const ang = Math.atan2(l1.p2.y - l1.p1.y, l1.p2.x - l1.p1.x)
			l1.p2.x += Math.cos(ang) * diag
			l1.p2.y += Math.sin(ang) * diag
			let minDis = diag + 1
			for (let i = j + 1; i < lines.length; i++) {
				const hit = intersect(l1, lines[i])
				if (hit) {
					const dis = p.dist(l1.p1.x, l1.p1.y, hit.x, hit.y)
					if (dis < minDis) {
						minDis = dis
						l1.p2.x = hit.x
						l1.p2.y = hit.y
					}
				}
			}
		}

		for (const l of lines) {
			ctx.strokeStyle = css(rcol(), 120)
			if (p.random(1) < 0.2) {
				lineDot(l.p1.x, l.p1.y, l.p2.x, l.p2.y, 8 * unit, 0.5)
			} else {
				line(l.p1.x, l.p1.y, l.p2.x, l.p2.y)
			}
		}

		// The background and the rays stay still: keep them
		backdrop = document.createElement("canvas")
		backdrop.width = p.width
		backdrop.height = p.height
		backdrop.getContext("2d")?.drawImage(ctx.canvas, 0, 0, p.width, p.height)

		shown = []
		planets.forEach((pl, i) => {
			const z = pl.r
			const a = angles[i] + p.floor(p.random(4)) * p.HALF_PI
			const glow = rcol()
			const solid = rcol()

			// Concentric quarter arcs
			const cc = p.floor((z / unit) * 0.11)
			const ss = (z * 0.8) / cc
			const arcs: [number, string][] = []
			for (let j = 0; j < cc; j++) {
				const stroke = css(getColor())
				if (j === 0) continue
				arcs.push([ss * j * 0.5, stroke])
			}
			const light = rcol()
			const side = Math.ceil(z * 0.5) + PAD * 2
			const quarter: Quarter = {
				w: side,
				h: side,
				page: 0,
				sx: 0,
				sy: 0,
				paint: (g) => {
					arc2(g, 0, 0, 0, z, 0, p.HALF_PI, glow, 20, 0)
					arc2(g, 0, 0, 0, z * 0.8, 0, p.HALF_PI, solid, 250, 250)
					g.lineWidth = 1.8 * unit
					g.lineCap = "butt"
					for (const [r, stroke] of arcs) {
						g.strokeStyle = stroke
						g.beginPath()
						g.arc(0, 0, r, 0, p.HALF_PI)
						g.stroke()
					}
					g.globalCompositeOperation = "lighter"
					arc2(g, 0, 0, 0, z * 0.8, 0, p.HALF_PI, light, 240, 0)
					g.globalCompositeOperation = "source-over"
				},
			}

			const ring = [
				arc2Parts(z * 0.4, z, p.HALF_PI, p.TWO_PI, rcol(), 0, 50),
				arc2Parts(z * 0.8, z, p.HALF_PI, p.TWO_PI, rcol(), 0, 80),
			]
			const core: [Path2D, CanvasGradient | string][] = [
				arc2Parts(0, z * 0.5, 0, p.TWO_PI, [0, 0, 0], 10, 0),
			]
			const disc = (s: number): Path2D => {
				const path = new Path2D()
				path.ellipse(0, 0, s * 0.5, s * 0.5, 0, 0, p.TWO_PI)
				return path
			}
			core.push([disc(z * 0.08), css(getColor(), 40)])
			core.push([disc(z * 0.06), css(rcol())])
			core.push([disc(z * 0.01), "rgb(252,252,252)"])
			shown.push({
				x: pl.x,
				y: pl.y,
				a,
				quarter,
				ring,
				core,
				qAmp: 0,
				qOff: 0,
				rAmp: 0,
				rOff: 0,
			})
		})

		// Motion only, after all of the still's random calls
		for (const s of shown) {
			const dir = p.random(1) < 0.5 ? -1 : 1
			s.qAmp = p.random(0.4, 1.2) * dir
			s.qOff = p.random(p.TWO_PI)
			s.rAmp = -p.random(0.2, 0.7) * dir
			s.rOff = p.random(p.TWO_PI)
		}

		const quarters = shown.map((s) => s.quarter)
		pages = quarters.length > 0 ? packSprites(quarters) : []
		for (const q of quarters) {
			const g = pages[q.page].getContext("2d")
			if (!g) continue
			g.save()
			g.translate(q.sx + PAD, q.sy + PAD)
			q.paint(g)
			g.restore()
		}
		ready = true
	}

	const turn = (a: number, x: number, y: number): void => {
		const c = Math.cos(a)
		const s = Math.sin(a)
		ctx.setTransform(c, s, -s, c, x, y)
	}

	p.draw = (): void => {
		if (!ready) return
		const phase = loopPhase(p)
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.globalCompositeOperation = "source-over"
		ctx.drawImage(backdrop, 0, 0)
		for (const s of shown) {
			const q = s.quarter
			turn(
				s.a + s.qAmp * (Math.sin(phase + s.qOff) - Math.sin(s.qOff)),
				s.x,
				s.y,
			)
			ctx.drawImage(pages[q.page], q.sx, q.sy, q.w, q.h, -PAD, -PAD, q.w, q.h)
			turn(
				s.a + s.rAmp * (Math.sin(phase + s.rOff) - Math.sin(s.rOff)),
				s.x,
				s.y,
			)
			for (const [path, fill] of s.ring) {
				ctx.fillStyle = fill
				ctx.fill(path)
			}
			ctx.setTransform(1, 0, 0, 1, s.x, s.y)
			for (const [path, fill] of s.core) {
				ctx.fillStyle = fill
				ctx.fill(path)
			}
		}
		ctx.setTransform(1, 0, 0, 1, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "plasma007_motion",
	})
}

new p5(sketch)
