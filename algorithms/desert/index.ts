import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Rgba = [number, number, number, number]
type Vec = { x: number; y: number }

// Fixed palettes of the landscape; the palette setting colors the sky
const SAND = ["#95694C", "#7F5532", "#A96A3E", "#815317", "#4C311C"]
const SKY = ["#B4AFBD", "#8D98B7", "#4772A0", "#2C5D92", "#1D4C7C"]
const CACTUS = ["#37493E", "#3C4A2D", "#17240F"]

const BLACK: Rgb = [0, 0, 0]
const WHITE: Rgb = [255, 255, 255]

// Catmull-Rom point, same as Processing's curvePoint with curveTightness(0)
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

// Open spline through its control points, walked by arc length
class Spline {
	points: Vec[]
	dists: number[] = []
	length = 0

	constructor(points: Vec[]) {
		this.points = points
		const res = 10
		for (let i = 0; i <= points.length; i++) {
			let ndis = 0
			let ant = this.getPointLin(i)
			for (let j = 1; j <= res; j++) {
				const act = this.getPointLin(i + j / res)
				ndis += Math.hypot(act.x - ant.x, act.y - ant.y)
				ant = act
			}
			this.dists[i] = this.length
			if (points.length !== i) this.length += ndis
		}
	}

	getPointLin(value: number): Vec {
		const v = Math.min(Math.max(value, 0), this.points.length)
		return this.calculatePoint(Math.floor(v), v % 1)
	}

	getPoint(value: number): Vec {
		const v = Math.min(Math.max(value, 0), 1) * this.length
		let ind = 0
		let antLen = this.dists[0]
		let actLen = this.dists[1]
		while (actLen < v && ind <= this.points.length) {
			ind++
			antLen = actLen
			actLen = this.dists[ind + 1]
		}
		const m = actLen === antLen ? 0 : (v - antLen) / (actLen - antLen)
		return this.calculatePoint(ind, m)
	}

	getAngle(value: number): number {
		const v = Math.min(Math.max(value, 0), 1)
		const act = this.getPoint(v)
		const a = this.getPoint(Math.max(v - 0.001, 0))
		const b = this.getPoint(Math.min(v + 0.001, 1))
		const d1 = normalize(act.x - a.x, act.y - a.y)
		const d2 = normalize(b.x - act.x, b.y - act.y)
		return Math.atan2((d1.y + d2.y) * 0.5, (d1.x + d2.x) * 0.5)
	}

	calculatePoint(ind: number, m: number): Vec {
		const ps = this.points.length
		const at = (i: number): Vec => this.points[Math.min(Math.max(i, 0), ps - 1)]
		const p1 = at(ind - 1)
		const p2 = at(ind)
		const p3 = at(ind + 1)
		const p4 = at(ind + 2)
		return {
			x: curvePoint(p1.x, p2.x, p3.x, p4.x, m),
			y: curvePoint(p1.y, p2.y, p3.y, p4.y, m),
		}
	}
}

const normalize = (x: number, y: number): Vec => {
	const d = Math.hypot(x, y)
	return d === 0 ? { x: 0, y: 0 } : { x: x / d, y: y / d }
}

const lerpRgb = (a: Rgb, b: Rgb, amount: number): Rgb => {
	const t = Math.min(Math.max(amount, 0), 1)
	return [
		a[0] + (b[0] - a[0]) * t,
		a[1] + (b[1] - a[1]) * t,
		a[2] + (b[2] - a[2]) * t,
	]
}

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[] = []
	let sand: Rgb[] = []
	let sky: Rgb[] = []
	let cactusColors: Rgb[] = []
	let grain: p5.Image | null = null
	// Pending triangles: x, y, r, g, b, a per vertex, drawn in order with one call
	let mesh: number[] = []
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		const toRgb = (hex: string): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		}
		colors = (await getColorPalette()).map(toRgb)
		sand = SAND.map(toRgb)
		sky = SKY.map(toRgb)
		cactusColors = CACTUS.map(toRgb)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		// The original picks the sky color before seeding
		const back = rcol(sky)
		p.randomSeed(seed)
		p.noiseSeed(seed)

		// Everything sits at z = 0 and overlaps in draw order
		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)

		p.background(back[0], back[1], back[2])
		p.push()
		// Keep Processing's top-left origin
		p.translate(-p.width / 2, -p.height / 2)
		p.noStroke()

		// The original was 960 x 960
		unit = p.height / 960
		const w = p.width
		const h = p.height
		const uh = p.random(0.2, 0.36)
		const hh = h * uh

		grain = makeGrain()

		for (let c = 0; c < 3; c++) {
			const haze = lerpRgb(back, rcol(colors), 0.5)
			quad(
				0,
				0,
				[...back, 0],
				w,
				0,
				[...back, 0],
				w,
				hh,
				[...haze, 255],
				0,
				hh,
				[...haze, 255],
			)
			for (let i = 0; i < p.round((1000 * w) / h); i++) {
				const x = p.random(w)
				const y = p.random(hh)
				const s = p.random(2) * p.random(1) * unit
				disc(x, y, s, [...rcol(colors), 255])
			}

			for (let i = 0; i < 5; i++) {
				const s = h * p.random(0.1, 0.6) * p.random(1)
				const x = p.random(w)
				const y = p.random(-s, hh + s)
				arc2(x, y, s, s * 2.6, BLACK, p.map(s, 0, h, 0, 80), 0)
				const col = lerpRgb(rcol(colors), back, 0.6)
				disc(x, y, s, [...col, 255])
				arc2(x, y, s * 0.4, s, BLACK, 0, 20)
				arc2(x, y, s * 0.0, s, BLACK, 0, 30)
				arc2(x, y, s * 0.8, s, col, 0, 80)
				arc2(x, y, s * 1.1, s, col, 0, 40)
			}

			const fade = p.random(60, 110)
			quad(
				0,
				0,
				[...back, 0],
				w,
				0,
				[...back, 0],
				w,
				hh,
				[...back, fade],
				0,
				hh,
				[...back, fade],
			)
		}

		// Birds
		const birdColor: Rgba = [...lerpRgb(BLACK, back, 0.5), 250]
		const des = p.random(10000)
		let det = p.random(0.01) / unit
		for (let i = 0; i < p.round((400 * w) / h); i++) {
			const x = p.random(w)
			const y = p.random(hh)
			if (p.noise(des + x * det, des + y * det) < 0.6) continue
			const r = p.random(2, 6) * p.random(0.1, 1) * unit
			const ang = p.random(-0.3, 0.3)
			const hdx = p.cos(ang) * r
			const hdy = p.sin(ang) * r
			const vdx = p.cos(ang + p.HALF_PI) * r
			const vdy = p.sin(ang + p.HALF_PI) * r
			const dy = p.random(-0.2, 0.2)
			const a: Vec = { x: x - hdx, y: y - hdy }
			const b: Vec = { x: x - hdx * 0.5, y: y - hdy * 0.5 }
			const c: Vec = { x: x + vdx * (0.15 + dy), y: y + vdy * (0.15 + dy) }
			const d: Vec = { x: x + hdx * 0.5, y: y + hdy * 0.5 }
			const e: Vec = { x: x + hdx, y: y + hdy }
			const f: Vec = {
				x: x + hdx * 0.5 + vdx * 0.05,
				y: y + hdy * 0.5 + vdy * 0.05,
			}
			const g: Vec = { x: x + vdx * (0.3 + dy), y: y + vdy * (0.3 + dy) }
			const k: Vec = {
				x: x - hdx * 0.5 + vdx * 0.05,
				y: y - hdy * 0.5 + vdy * 0.05,
			}
			tri(a, b, k, birdColor)
			tri(b, c, g, birdColor)
			tri(b, g, k, birdColor)
			tri(c, d, f, birdColor)
			tri(c, f, g, birdColor)
			tri(d, e, f, birdColor)
		}

		// Far dunes on the horizon
		for (let j = 0; j < 3; j++) {
			det = (p.random(0.005, 0.03) * p.random(0.1, 1)) / unit
			const dune: Rgba = [
				...lerpRgb(getColor(sand, p.random(sand.length)), back, 0.7),
				255,
			]
			const base = h * (uh + 0.02)
			let prev = h * (uh + 0.01 - p.noise(0) * 0.02)
			for (let i = 1; i <= w; i++) {
				const y = h * (uh + 0.01 - p.noise(i * det) * 0.02)
				quad(i - 1, prev, dune, i, y, dune, i, base, dune, i - 1, base, dune)
				prev = y
			}
		}

		// Ground, in bands that get closer toward the bottom
		for (let j = 0; j < 4; j++) {
			const alp = p.map(j, 0, 4, 255, 0)
			const sub = 20
			let ac1 = rcol(sand)
			let ac2 = rcol(sand)
			for (let i = 0; i < sub; i++) {
				let y1 = (i / sub) ** 3
				let y2 = ((i + 1) / sub) ** 3
				const f1 = 0.24 - y1 * 0.4
				const f2 = 0.24 - y2 * 0.4
				y1 = p.map(y1, 0, 1, hh, h)
				y2 = p.map(y2, 0, 1, hh, h)
				const topLeft: Rgba = [...lerpRgb(ac1, back, f1), alp]
				const topRight: Rgba = [...lerpRgb(ac2, back, f1), alp]
				ac1 = rcol(sand)
				ac2 = rcol(sand)
				const bottomRight: Rgba = [...lerpRgb(ac2, back, f2), alp]
				const bottomLeft: Rgba = [...lerpRgb(ac1, back, f2), alp]
				quad(
					0,
					y1,
					topLeft,
					w,
					y1,
					topRight,
					w,
					y2,
					bottomRight,
					0,
					y2,
					bottomLeft,
				)
			}
		}

		// The original textured the ground with grain: multiply it in
		flush()
		if (grain) {
			p.blendMode(p.MULTIPLY)
			p.noTint()
			p.image(grain, 0, hh, w, h - hh, 0, hh * 2, w * 2, (h - hh) * 2)
			p.blendMode(p.BLEND)
		}

		quad(
			0,
			hh * 1.4,
			[...back, 0],
			w,
			hh * 1.4,
			[...back, 0],
			w,
			hh,
			[...back, 100],
			0,
			hh,
			[...back, 100],
		)

		// Cacti, sparse near the horizon and larger toward the viewer
		const holes: { x: number; y: number; z: number }[] = []
		const ccc = p.round((600 * w) / h)
		for (let i = 0; i < ccc; i++) {
			const x = p.random(w)
			const dy = p.map(i, 0, ccc, 0, 1) ** 10
			const y = h * p.map(dy, 0, 1, uh, 1)
			const ss = dy * 60 * 1.2 * unit

			let add = true
			for (const hole of holes) {
				if (p.dist(x, y * 4, hole.x, hole.y * 4) < (hole.z + ss) * 3) {
					add = false
					break
				}
			}
			if (add) holes.push({ x, y, z: ss })
		}

		for (const hole of holes) {
			const s1 = hole.z * 4
			// The original had a disabled hole drawing here
			p.random(1)
			if (s1 < 60 * unit) cactus2(hole.x, hole.y, s1)
			else cactus(hole.x, hole.y, s1)
		}

		quad(
			0,
			hh * 6,
			[...back, 0],
			w,
			hh * 6,
			[...back, 0],
			w,
			hh,
			[...back, 20],
			0,
			hh,
			[...back, 20],
		)
		flush()

		if (grain) {
			p.tint(255, 18)
			p.image(grain, 0, 0, w, h)
			p.noTint()
		}
		p.pop()
	}

	// Gray grain at device resolution, like the original 1920 px noise image
	const makeGrain = (): p5.Image => {
		const gw = p.width * 2
		const gh = p.height * 2
		const img = p.createImage(gw, gh)
		img.loadPixels()
		let state = p.floor(p.random(2 ** 31))
		const pixels = img.pixels
		for (let i = 0; i < gw * gh; i++) {
			// xorshift: millions of values, cheaper than p.random
			state ^= state << 13
			state ^= state >>> 17
			state ^= state << 5
			const v = 140 + ((state >>> 0) % 116)
			const index = i * 4
			pixels[index] = v
			pixels[index + 1] = v
			pixels[index + 2] = v
			pixels[index + 3] = 255
		}
		img.updatePixels()
		return img
	}

	const cactus = (x: number, y: number, ss: number): void => {
		const aaa = p.PI * p.random(1.49, 1.51)
		const x1 = x
		const y1 = y
		const x2 = x + p.cos(aaa) * ss
		const y2 = y + p.sin(aaa) * ss
		const s = ss * p.random(0.1, 0.2)

		const r = s * 0.5
		const ang = p.random(p.TWO_PI)
		const dis = p.dist(x1, y1, x2, y2) * p.random(0.04)
		const cx = p.lerp(x1, x2, 0.5) + p.cos(ang) * dis
		const cy = p.lerp(y1, y2, 0.5) + p.sin(ang) * dis
		const spline = new Spline([
			{ x: x1, y: y1 },
			{ x: cx, y: cy },
			{ x: x2, y: y2 },
		])

		cactusShadow(
			x1,
			y1,
			x1 + p.cos(aaa - p.PI * 0.4) * ss * 1.6,
			y1 + p.sin(aaa - p.PI * 0.4) * ss * 1.6,
			s,
			14,
			0,
		)

		const c2 = rcol(cactusColors)
		const c1 = lerpRgb(c2, BLACK, 0.3)
		const c3 = lerpRgb(c2, WHITE, 0.2)

		const cc = p.floor(spline.length / (20 * unit))
		for (let i = 0; i < cc; i++) {
			const v1 = i / cc
			const v2 = (i + 1) / cc
			const p1 = spline.getPoint(v1)
			const p2 = spline.getPoint(v2)
			const a1 = spline.getAngle(v1) - p.HALF_PI
			let a2 = spline.getAngle(v2) - p.HALF_PI
			if (i === cc - 1) a2 += p.PI
			quad(
				p1.x + p.cos(a1) * r,
				p1.y + p.sin(a1) * r,
				[...c1, 255],
				p2.x + p.cos(a2) * r,
				p2.y + p.sin(a2) * r,
				[...c1, 255],
				p2.x,
				p2.y,
				[...c2, 255],
				p1.x,
				p1.y,
				[...c2, 255],
			)
			quad(
				p1.x + p.cos(a1 + p.PI) * r,
				p1.y + p.sin(a1 + p.PI) * r,
				[...c3, 255],
				p2.x + p.cos(a2 + p.PI) * r,
				p2.y + p.sin(a2 + p.PI) * r,
				[...c3, 255],
				p2.x,
				p2.y,
				[...c2, 255],
				p1.x,
				p1.y,
				[...c2, 255],
			)
		}

		const a1 = spline.getAngle(0.0) + p.HALF_PI
		const a2 = spline.getAngle(0.99) + p.HALF_PI
		caps(x1, y1, x2, y2, r, a1 + p.PI, a2 + p.PI, c1, c2, c3)
	}

	const cactus2 = (x: number, y: number, ss: number): void => {
		const aaa = p.PI * p.random(1.49, 1.51)
		const x1 = x
		const y1 = y
		const x2 = x + p.cos(aaa) * ss
		const y2 = y + p.sin(aaa) * ss
		const s = ss * p.random(0.1, 0.2)

		const c2 = rcol(cactusColors)
		const c1 = lerpRgb(c2, BLACK, 0.3)
		const c3 = lerpRgb(c2, WHITE, 0.2)

		const r = s * 0.5
		const ang = p.atan2(y2 - y1, x2 - x1)

		cactusShadow(
			x1,
			y1,
			x1 + p.cos(aaa - p.PI * 0.4) * ss * 1.6,
			y1 + p.sin(aaa - p.PI * 0.4) * ss * 1.6,
			s,
			14,
			0,
		)

		const up = ang + p.HALF_PI
		const down = ang - p.HALF_PI
		quad(
			x1 + p.cos(up) * r,
			y1 + p.sin(up) * r,
			[...c3, 255],
			x2 + p.cos(up) * r,
			y2 + p.sin(up) * r,
			[...c3, 255],
			x2,
			y2,
			[...c2, 255],
			x1,
			y1,
			[...c2, 255],
		)
		quad(
			x1,
			y1,
			[...c2, 255],
			x2,
			y2,
			[...c2, 255],
			x2 + p.cos(down) * r,
			y2 + p.sin(down) * r,
			[...c1, 255],
			x1 + p.cos(down) * r,
			y1 + p.sin(down) * r,
			[...c1, 255],
		)

		caps(x1, y1, x2, y2, r, ang + p.HALF_PI, ang - p.HALF_PI, c1, c2, c3)
	}

	// Rounded top around (x2, y2) starting at angle top, and squashed base around (x1, y1)
	const caps = (
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		r: number,
		top: number,
		base: number,
		c1: Rgb,
		c2: Rgb,
		c3: Rgb,
	): void => {
		const rc = p.max(4, p.floor((r / unit) * p.PI))
		const da = p.PI / rc
		const shade = (v: number): Rgba =>
			v < 0.5 ? [...lerpRgb(c3, c1, v / 0.5), 255] : [...c1, 255]
		for (let i = 0; i < rc; i++) {
			const aa1 = top - da * i
			const aa2 = top - da * (i + 1)
			fan(
				x2 + p.cos(aa1) * r,
				y2 + p.sin(aa1) * r,
				shade(i / rc),
				x2 + p.cos(aa2) * r,
				y2 + p.sin(aa2) * r,
				shade((i + 1) / rc),
				x2,
				y2,
				[...c2, 255],
			)
		}
		for (let i = 0; i <= rc; i++) {
			const aa1 = base - da * i
			const aa2 = base - da * (i + 1)
			const amp1 = p.map(p.abs(i - rc * 0.5), 0, rc * 0.5, 0.8, 1) ** 0.8
			const amp2 = p.map(p.abs(i + 1 - rc * 0.5), 0, rc * 0.5, 0.8, 1) ** 0.8
			fan(
				x1 + p.cos(aa1) * r,
				y1 + p.sin(aa1) * r * amp1,
				shade(1 - i / rc),
				x1 + p.cos(aa2) * r,
				y1 + p.sin(aa2) * r * amp2,
				shade(1 - (i + 1) / rc),
				x1,
				y1,
				[...c2, 255],
			)
		}
	}

	const cactusShadow = (
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		s: number,
		alp1: number,
		alp2: number,
	): void => {
		const r = s * 0.5
		const ang = p.atan2(y2 - y1, x2 - x1)
		const near: Rgba = [0, 0, 0, alp1]
		const far: Rgba = [0, 0, 0, alp2]

		quad(
			x1 + p.cos(ang - p.HALF_PI) * r,
			y1 + p.sin(ang - p.HALF_PI) * r,
			near,
			x1 + p.cos(ang + p.HALF_PI) * r,
			y1 + p.sin(ang + p.HALF_PI) * r,
			near,
			x2 + p.cos(ang + p.HALF_PI) * r,
			y2 + p.sin(ang + p.HALF_PI) * r,
			far,
			x2 + p.cos(ang - p.HALF_PI) * r,
			y2 + p.sin(ang - p.HALF_PI) * r,
			far,
		)

		const rc = p.max(4, p.floor((r / unit) * p.PI * 0.5))
		const da = p.PI / rc
		for (let i = 0; i < rc; i++) {
			const aa1 = ang - da * i + p.HALF_PI
			const aa2 = ang - da * (i + 1) + p.HALF_PI
			fan(
				x2 + p.cos(aa1) * r,
				y2 + p.sin(aa1) * r,
				far,
				x2 + p.cos(aa2) * r,
				y2 + p.sin(aa2) * r,
				far,
				x2,
				y2,
				far,
			)
		}
		for (let i = 0; i <= rc; i++) {
			const aa1 = ang - da * i - p.HALF_PI
			const aa2 = ang - da * (i + 1) - p.HALF_PI
			const amp1 = p.map(p.abs(i - rc * 0.5), 0, rc * 0.5, 0.8, 1) ** 0.8
			const amp2 = p.map(p.abs(i + 1 - rc * 0.5), 0, rc * 0.5, 0.8, 1) ** 0.8
			fan(
				x1 + p.cos(aa1) * r,
				y1 + p.sin(aa1) * r * amp1,
				near,
				x1 + p.cos(aa2) * r,
				y1 + p.sin(aa2) * r * amp2,
				near,
				x1,
				y1,
				near,
			)
		}
	}

	// Ring between diameters s1 and s2, fading from alpha shd1 to shd2
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: Rgb,
		shd1: number,
		shd2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const cc = p.constrain(p.floor((p.max(r1, r2) / unit) * p.PI), 1, 160)
		const da = p.TWO_PI / cc
		const inner: Rgba = [...col, shd1]
		const outer: Rgba = [...col, shd2]
		for (let i = 0; i < cc; i++) {
			const ang = da * i
			const c1 = p.cos(ang)
			const s1a = p.sin(ang)
			const c2 = p.cos(ang + da)
			const s2a = p.sin(ang + da)
			quad(
				x + c1 * r1,
				y + s1a * r1,
				inner,
				x + c2 * r1,
				y + s2a * r1,
				inner,
				x + c2 * r2,
				y + s2a * r2,
				outer,
				x + c1 * r2,
				y + s1a * r2,
				outer,
			)
		}
	}

	const disc = (x: number, y: number, s: number, col: Rgba): void => {
		const r = s * 0.5
		const cc = p.constrain(p.floor((r / unit) * p.PI), 6, 160)
		const da = p.TWO_PI / cc
		for (let i = 0; i < cc; i++) {
			fan(
				x + p.cos(da * i) * r,
				y + p.sin(da * i) * r,
				col,
				x + p.cos(da * (i + 1)) * r,
				y + p.sin(da * (i + 1)) * r,
				col,
				x,
				y,
				col,
			)
		}
	}

	const tri = (a: Vec, b: Vec, c: Vec, col: Rgba): void => {
		fan(a.x, a.y, col, b.x, b.y, col, c.x, c.y, col)
	}

	const fan = (
		ax: number,
		ay: number,
		ca: Rgba,
		bx: number,
		by: number,
		cb: Rgba,
		cx: number,
		cy: number,
		cc: Rgba,
	): void => {
		mesh.push(ax, ay, ...ca, bx, by, ...cb, cx, cy, ...cc)
	}

	// Quad a-b-c-d with a color per corner, as two triangles
	const quad = (
		ax: number,
		ay: number,
		ca: Rgba,
		bx: number,
		by: number,
		cb: Rgba,
		cx: number,
		cy: number,
		cc: Rgba,
		dx: number,
		dy: number,
		cd: Rgba,
	): void => {
		fan(ax, ay, ca, bx, by, cb, cx, cy, cc)
		fan(ax, ay, ca, cx, cy, cc, dx, dy, cd)
	}

	const flush = (): void => {
		if (mesh.length === 0) return
		p.beginShape(p.TRIANGLES)
		let last = ""
		for (let i = 0; i < mesh.length; i += 6) {
			const key = `${mesh[i + 2]},${mesh[i + 3]},${mesh[i + 4]},${mesh[i + 5]}`
			if (key !== last) {
				p.fill(mesh[i + 2], mesh[i + 3], mesh[i + 4], mesh[i + 5])
				last = key
			}
			p.vertex(mesh[i], mesh[i + 1])
		}
		p.endShape()
		mesh = []
	}

	const rcol = (palette: Rgb[]): Rgb => {
		return palette[p.floor(p.random(palette.length))]
	}

	const getColor = (palette: Rgb[], value: number): Rgb => {
		const v = Math.abs(value) % palette.length
		const c1 = palette[Math.floor(v) % palette.length]
		const c2 = palette[Math.floor(v + 1) % palette.length]
		return lerpRgb(c1, c2, v % 1)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "desert",
	})
}

new p5(sketch)
