import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Planet = { x: number; y: number; r: number }
type Point = { x: number; y: number }
type Segment = { p1: Point; p2: Point }

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const hexes = await getColorPalette()
		colors = hexes.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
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

	const ellipse = (x: number, y: number, s: number): void => {
		ctx.beginPath()
		ctx.ellipse(x, y, s * 0.5, s * 0.5, 0, 0, p.TWO_PI)
		ctx.fill()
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

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		// The Processing sketch was 960 x 960 with an 80 px grid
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

		planets.forEach((pl, i) => {
			const { x, y, r: z } = pl
			const a = angles[i] + p.floor(p.random(4)) * p.HALF_PI
			arc2(x, y, 0, z, a, a + p.HALF_PI, rcol(), 20, 0)
			arc2(x, y, 0, z * 0.8, a, a + p.HALF_PI, rcol(), 250, 250)

			// Concentric quarter arcs
			const cc = p.floor((z / unit) * 0.11)
			const ss = (z * 0.8) / cc
			ctx.lineWidth = 1.8 * unit
			ctx.lineCap = "butt"
			for (let j = 0; j < cc; j++) {
				ctx.strokeStyle = css(getColor())
				if (j === 0) continue
				ctx.beginPath()
				ctx.arc(x, y, ss * j * 0.5, a, a + p.HALF_PI)
				ctx.stroke()
			}
			ctx.lineWidth = 1
			ctx.lineCap = "round"

			ctx.globalCompositeOperation = "lighter"
			arc2(x, y, 0, z * 0.8, a, a + p.HALF_PI, rcol(), 240, 0)
			ctx.globalCompositeOperation = "source-over"

			arc2(x, y, z * 0.4, z, a + p.HALF_PI, a + p.TWO_PI, rcol(), 0, 50)
			arc2(x, y, z * 0.8, z, a + p.HALF_PI, a + p.TWO_PI, rcol(), 0, 80)

			arc2(x, y, 0, z * 0.5, a, a + p.TWO_PI, [0, 0, 0], 10, 0)
			ctx.fillStyle = css(getColor(), 40)
			ellipse(x, y, z * 0.08)
			ctx.fillStyle = css(rcol())
			ellipse(x, y, z * 0.06)
			ctx.fillStyle = "rgb(252,252,252)"
			ellipse(x, y, z * 0.01)
		})
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "plasma007",
	})
}

new p5(sketch)
