import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

type Vec = { x: number; y: number }

// Processing curvePoint with the default tightness (Catmull-Rom)
const curvePoint = (
	a: number,
	b: number,
	c: number,
	d: number,
	t: number,
): number => {
	const t2 = t * t
	const t3 = t2 * t
	return (
		0.5 *
		(2 * b +
			(-a + c) * t +
			(2 * a - 5 * b + 4 * c - d) * t2 +
			(-a + 3 * b - 3 * c + d) * t3)
	)
}

// Closed Catmull-Rom spline sampled by arc length
class Spline {
	points: Vec[]
	dists: number[] = []
	length = 0

	constructor(points: Vec[]) {
		this.points = points
		this.calculate()
	}

	calculate(): void {
		const n = this.points.length
		this.dists = new Array(n + 1).fill(0)
		this.length = 0
		const res = 10
		for (let i = 0; i <= n; i++) {
			let ndis = 0
			let ant = this.getPointLin(i)
			for (let j = 1; j <= res; j++) {
				const act = this.getPointLin(i + j / res)
				ndis += Math.hypot(act.x - ant.x, act.y - ant.y)
				ant = act
			}
			this.dists[i] = this.length
			if (n !== i) this.length += ndis
		}
	}

	getPointLin(value: number): Vec {
		const v = value % this.points.length
		return this.calculatePoint(Math.trunc(v), v % 1)
	}

	getPoint(value: number): Vec {
		const v = (value % 1) * this.length
		let ind = 0
		let antLen = this.dists[ind]
		let actLen = this.dists[ind + 1]
		while (actLen < v && ind <= this.points.length) {
			ind++
			antLen = actLen
			actLen = this.dists[ind + 1]
		}
		const m = (v - antLen) / (actLen - antLen)
		return this.calculatePoint(ind, m)
	}

	calculatePoint(ind: number, m: number): Vec {
		const ps = this.points.length
		const p1 = this.points[(((ind - 1) % ps) + ps) % ps]
		const p2 = this.points[(((ind + 0) % ps) + ps) % ps]
		const p3 = this.points[(((ind + 1) % ps) + ps) % ps]
		const p4 = this.points[(((ind + 2) % ps) + ps) % ps]
		return {
			x: curvePoint(p1.x, p2.x, p3.x, p4.x, m),
			y: curvePoint(p1.y, p2.y, p3.y, p4.y, m),
		}
	}

	getDir(v: number): Vec {
		const act = this.getPoint(v)
		const before = this.getPoint(v - 0.01)
		const after = this.getPoint(v + 0.01)
		const x = (act.x - before.x + (after.x - act.x)) * 0.5
		const y = (act.y - before.y + (after.y - act.y)) * 0.5
		const mag = Math.hypot(x, y) || 1
		return { x: x / mag, y: y / mag }
	}
}

const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		const colors = await getColorPalette()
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
		// Processing sketch was 960 px wide
		const span = p.min(p.width, p.height)
		const unit = span / 960
		p.rectMode(p.CORNER)
		p.strokeWeight(unit)
		p.background(...rcol())

		const cd = p.floor(p.random(60, 110))
		const dd = span / cd
		const cols = p.ceil(p.width / dd)
		const rows = p.ceil(p.height / dd)
		p.noStroke()
		const dcol = rcol()
		const det = 0.01 / unit
		const des = p.random(10000)
		p.noiseDetail(1)
		const half = 0.5 * unit
		for (let j = 0; j <= rows; j++) {
			for (let i = 0; i <= cols; i++) {
				const x = i * dd
				const y = j * dd
				const amp = p.noise(des + x * det, des + y * det)
				if (amp > 0.1) {
					const ss = p.map(amp, 0.1, 1, 0, 1) * dd * 0.6
					const col = rcol()
					p.fill(...col, 8)
					p.ellipse(x + half, y + half, dd, dd)
					p.fill(...col, 250)
					p.ellipse(x + half, y + half, ss, ss)
				}
				p.fill(...dcol, 80)
				p.rect(x, y, unit, unit)
				p.fill(...rcol(), 80)
				p.rect(x + dd * 0.5, y + dd * 0.5, unit, unit)
			}
		}

		const cdc = p.floor(p.random(1, 40))
		for (let i = 0; i < cdc; i++) {
			let x = p.random(p.width)
			let y = p.random(p.height)
			x -= x % dd
			y -= y % dd
			const s = dd * p.floor(p.random(1, 8))
			const col = rcol()
			p.stroke(...col, 30)
			p.fill(...col, 10)
			p.ellipse(x + half, y + half, s, s)
			p.fill(...col)
			p.ellipse(x + half, y + half, s * 0.1, s * 0.1)
		}

		const c = p.floor(p.random(1, 40))
		for (let k = 0; k < c; k++) {
			const cx = p.width / 2
			const cy = p.height / 2
			const points: Vec[] = []
			// Overwritten right away in the original, the random calls stay
			p.random(0.4, 0.6)
			p.random(0.4, 1)
			p.random(0.2, 1)
			const ss = span * p.random(0.1, 0.3)
			p.random(3, 60)
			const cc = p.floor(p.random(3, 20))
			const a = p.random(p.TWO_PI)
			const da = p.TWO_PI / cc
			for (let i = 0; i < cc; i++) {
				const ang = a + da * i + p.random(da)
				const dis = Math.atan(p.random(p.PI)) * ss
				points.push({
					x: cx + Math.cos(ang) * dis,
					y: cy + Math.sin(ang) * dis,
				})
			}
			const spline = new Spline(points)
			// One vertex per pixel of length in the 960 px original
			const samples = spline.length / unit

			p.stroke(0, 20)
			p.noFill()
			p.beginShape()
			for (let i = 0; i < samples; i++) {
				const pt = spline.getPoint(i / samples)
				p.vertex(pt.x + half, pt.y + half)
			}
			p.endShape(p.CLOSE)
			p.stroke(...rcol())
			p.noFill()
			p.beginShape()
			for (let i = 0; i < samples; i++) {
				const pt = spline.getPoint(i / samples)
				p.vertex(pt.x, pt.y)
			}
			p.endShape(p.CLOSE)

			let len = 0
			// Set then cleared by noStroke() in the loop below
			rcol()
			const maxs = ss * p.random(0.1, p.random(0.5 + p.random(0.5)))
			p.noStroke()
			p.rectMode(p.CENTER)
			while (len < spline.length) {
				const s = maxs * p.random(0.1, 1)
				const vv = (len + s * 0.5) / spline.length
				const pt = spline.getPoint(vv)
				const dir = spline.getDir(vv)
				const ang = Math.atan2(dir.y, dir.x)
				const bor = s * p.random(0.5)
				len += s
				p.push()
				p.translate(pt.x, pt.y)
				p.rotate(ang)
				p.fill(0, 4)
				p.rect(0, 0, s * 1.05, s * 1.05, bor * 1.05)
				p.fill(...rcol())
				p.rect(0, 0, s, s, bor)
				p.fill(...rcol())
				const sca = p.random(0.4)
				p.rect(0, 0, s * sca, s * sca, bor * sca)
				p.fill(...rcol())
				p.ellipse(0, 0, s * sca * 0.1, s * sca * 0.1)
				p.pop()
			}

			for (let i = 0; i < 2; i++) {
				const x = p.random(p.width)
				const y = p.random(p.height)
				const s = p.random(3, 12) * unit
				const d = s * p.random(1.1, 1.5)
				const ccc = p.floor(p.random(1, 10))
				for (let j = 0; j < ccc; j++) {
					p.fill(...rcol())
					p.rect(x + d * j, y, s, s, s * 0.1)
				}
			}
		}
		// The original ends with 100 rotated bars whose shape is never closed with
		// endShape(), so they are never drawn
		p.rectMode(p.CORNER)
	}

	const rcol = (): Rgb => {
		return rgbColors[p.floor(p.random(rgbColors.length))]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "databol",
	})
}

new p5(sketch)
