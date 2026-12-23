import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 640 x 640; everything is drawn in those units and scaled to the canvas
const REF = 640
// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 60

type Point = [number, number, number]
type Rgb = [number, number, number]

const SUELO = ["#205AAF", "#E3CEB5", "#6E9ADB", "#F5BBB9", "#A7E8DE"]
const SPECKS = ["#EFB9B7", "#67A5C2", "#0F9A5E"]
const CLOUDS = ["#FFFFFF", "#EEEEEE", "#DDDDDD"]
const GRASS = ["#262A29", "#184739"]
const FLOWERS = ["#E4D548", "#175632", "#B23A78"]
const BUILDINGS = [
	"#EDE9EE",
	"#EDE9EE",
	"#EDE9EE",
	"#EDE9EE",
	"#C6E3EF",
	"#FBE1DF",
]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D
	let unit = 1
	let W = REF
	let H = REF
	let steps: Generator<void, void, void> | null = null
	const rgbCache = new Map<string, Rgb>()

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	// The scene is drawn over several frames; the random state carries over
	p.draw = (): void => {
		if (!steps) return
		const start = performance.now()
		p.scale(unit)
		while (performance.now() - start < FRAME_BUDGET) {
			if (steps.next().done) {
				steps = null
				p.noLoop()
				ctx.canvas.dataset.done = "true"
				break
			}
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.noiseDetail(4, 0.5)
		unit = p.min(p.width, p.height) / REF
		W = p.width / unit
		H = p.height / unit
		// Processing defaults
		p.stroke(0)
		p.strokeWeight(1)
		p.fill(255)
		steps = scene()
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	function* scene(): Generator<void, void, void> {
		p.random(1) // skyMix, unused in the original
		const top = p.lerpColor(p.color("#0E2857"), p.color("#016DAB"), p.random(1))
		const bottom = p.lerpColor(
			p.color("#24A2C9"),
			p.color("#1DAEE2"),
			p.random(1),
		)
		const sky = ctx.createLinearGradient(0, 0, 0, H)
		sky.addColorStop(0, top.toString())
		sky.addColorStop(1, bottom.toString())
		ctx.save()
		ctx.fillStyle = sky
		ctx.fillRect(0, 0, W, H)
		ctx.restore()

		const hor = H * p.random(0.8, 0.9)

		for (let i = 0; i < 10; i++) {
			p.noStroke()
			p.fill(255, 2)
			airplane(
				p.random(W),
				p.random(hor),
				REF * p.random(0.2, 0.3),
				p.random(p.TWO_PI),
			)
			yield
		}

		p.noStroke()
		p.fill(0, 40)
		montains(hor, 80, p.random(0.1))
		montains(hor, 40, p.random(0.01))

		const cc = p.floor(p.random(120))
		for (let i = 0; i < cc; i++) {
			cloud(hor, p.random(0.003, 0.008))
			yield
		}

		p.fill(0, 100)
		formSky()
		yield

		p.noStroke()
		p.fill(SUELO[p.floor(p.random(SUELO.length))])
		p.rect(0, hor, W, H * 0.2)

		for (let i = 0; i < 1000; i++) {
			const x = p.random(W)
			const y = p.random(H)
			const s = REF * p.random(0.02) * 0.1
			const c = p.color(SPECKS[p.floor(p.random(SPECKS.length))])
			c.setAlpha(p.random(200))
			p.fill(c)
			p.ellipse(x, y, s, s)
		}
		yield

		const cityCount = p.floor(p.random(1, 4))
		for (let i = 0; i < cityCount; i++) {
			city(p.random(W), hor)
		}

		const det = 0.01
		const des = p.random(10000)
		for (let i = 0; i < 1000; i++) {
			p.stroke(255 * p.floor(p.random(2)))
			const vy = p.random(1)
			const hh = H * (p.random(0.5, 0.6) - (1 - vy) * 0.4) * 0.02
			const xx = p.random(W)
			const yy = p.lerp(hor, H, vy)
			if (p.noise(des + xx * det, des + yy * det) < 0.5) {
				if (p.random(1) > 0.05) continue
				tree(xx, yy, hh * 16)
			} else {
				person(xx, yy, hh)
			}
			yield
		}

		yield* flowers(H)
	}

	const tree = (x: number, y: number, s: number): void => {
		const ang = p.PI * p.random(1.48, 1.52)
		const nx = x + p.cos(ang) * s
		const ny = y + p.sin(ang) * s
		p.noStroke()
		p.fill(0)
		limb(x, y, nx, ny, s * 0.02)
	}

	const limb = (
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		ss: number,
	): void => {
		const r = ss * 0.5
		const a = p.atan2(y2 - y1, x2 - x1)
		p.triangle(
			x1 + p.cos(a - p.HALF_PI) * r,
			y1 + p.sin(a - p.HALF_PI) * r,
			x1 + p.cos(a + p.HALF_PI) * r,
			y1 + p.sin(a + p.HALF_PI) * r,
			x2,
			y2,
		)
	}

	// A small figure: a stem with leaves, fading from black into the palette, topped by a ball
	const person = (x: number, y: number, s: number): void => {
		const ang = p.PI * p.random(1.49, 1.51)
		const nx = x + p.cos(ang) * s
		const ny = y + p.sin(ang) * s

		p.noStroke()
		p.fill(0)
		let dis = p.dist(x, y, nx, ny)
		const totalDis = dis
		let ss = s * 0.06
		let col: Rgb = [0, 0, 0]
		p.noStroke()
		const ampAng = p.random(0.05, 1.4)
		let pwr = p.random(1, 4)
		if (p.random(1) < 0.5) pwr = 1 / p.random(1, 4)
		let ic = p.random(colors.length)
		const dc = p.random(colors.length) * p.random(0.001)
		let cx = x
		let cy = y
		while (dis > 1) {
			dis = p.dist(cx, cy, nx, ny)
			cx = p.lerp(cx, nx, 0.01)
			cy = p.lerp(cy, ny, 0.01)
			p.stroke(col[0], col[1], col[2])
			const md = p.sin(p.map(dis, 0, totalDis, 0, p.PI)) ** pwr
			const d = s * 0.3 * md
			p.line(cx, cy, cx + p.cos(ang - ampAng) * d, cy + p.sin(ang - ampAng) * d)
			p.line(cx, cy, cx + p.cos(ang + ampAng) * d, cy + p.sin(ang + ampAng) * d)
			p.noStroke()
			p.fill(col[0], col[1], col[2])
			p.push()
			p.translate(cx, cy)
			p.rotate(ang)
			p.rect(-ss * 0.5, -ss * 0.1, ss, ss * 0.2)
			p.pop()
			ic += dc
			col = lerpRgb(col, getColor(ic), 0.2)
			ss *= 0.98
		}

		const head = getColor(p.random(colors.length))
		p.fill(head[0], head[1], head[2])
		p.ellipse(nx, ny, s * 0.3, s * 0.3)
	}

	function* flowers(hor: number): Generator<void, void, void> {
		const det = p.random(0.003, 0.008)
		p.noiseDetail(2, 0.5)
		const hh = 0.2
		// A hundred thousand tiny grass dots are blended straight into the pixel buffer
		const image = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height)
		const grass = GRASS.map(rgbOf)
		for (let i = 0; i < 100000; i++) {
			const x = p.random(W)
			const dy = p.random(hh * 0.5 - hh * p.noise(x * det))
			if (dy < 0) continue
			const y = hor - H * dy
			const s = REF * p.random(0.01, 0.02) * 0.3
			// The original sets a random fill it overrides right away
			p.random(80)
			p.random(80)
			splat(
				image,
				x,
				y,
				s * 0.5,
				grass[p.floor(p.random(grass.length))],
				20 / 255,
			)
			if (i % 20000 === 0) yield
		}
		ctx.putImageData(image, 0, 0)

		const points: Point[] = []
		for (let i = 0; i < 1000; i++) {
			const x = p.random(W)
			const dy = p.random(hh * 0.5 - hh * p.noise(x * det))
			if (dy < 0) continue
			const y = hor - H * dy
			const s = REF * p.random(0.006, 0.008) * 0.3
			let add = true
			for (const o of points) {
				if (p.dist(x, y, o[0], o[1]) < 2) {
					add = false
					break
				}
			}
			if (add) points.push([x, y, s])
		}

		for (const [x, y, s] of points) {
			p.random(80)
			p.random(80)
			p.fill(FLOWERS[p.floor(p.random(FLOWERS.length))])
			p.ellipse(x, y, s, s)
		}
	}

	// Antialiased disc blended into an ImageData, in reference units
	const splat = (
		image: ImageData,
		x: number,
		y: number,
		radius: number,
		rgb: Rgb,
		alpha: number,
	): void => {
		const data = image.data
		const toDevice = (image.width / p.width) * unit
		const cx = x * toDevice
		const cy = y * toDevice
		const r = radius * toDevice
		const x0 = Math.max(0, Math.floor(cx - r - 0.5))
		const x1 = Math.min(image.width - 1, Math.ceil(cx + r + 0.5))
		const y0 = Math.max(0, Math.floor(cy - r - 0.5))
		const y1 = Math.min(image.height - 1, Math.ceil(cy + r + 0.5))
		for (let py = y0; py <= y1; py++) {
			for (let px = x0; px <= x1; px++) {
				const dist = Math.hypot(px + 0.5 - cx, py + 0.5 - cy)
				const coverage = Math.min(1, r + 0.5 - dist, r * 2)
				if (coverage <= 0) continue
				const a = alpha * coverage
				const k = (py * image.width + px) * 4
				data[k] += (rgb[0] - data[k]) * a
				data[k + 1] += (rgb[1] - data[k + 1]) * a
				data[k + 2] += (rgb[2] - data[k + 2]) * a
			}
		}
	}

	const getColor = (value: number): Rgb => {
		const v = Math.abs(value) % colors.length
		const c1 = rgbOf(colors[p.floor(v % colors.length)])
		const c2 = rgbOf(colors[p.floor((v + 1) % colors.length)])
		return lerpRgb(c1, c2, v % 1)
	}

	const lerpRgb = (a: Rgb, b: Rgb, t: number): Rgb => [
		a[0] + (b[0] - a[0]) * t,
		a[1] + (b[1] - a[1]) * t,
		a[2] + (b[2] - a[2]) * t,
	]

	const rgbOf = (hex: string): Rgb => {
		let rgb = rgbCache.get(hex)
		if (!rgb) {
			const c = p.color(hex)
			rgb = [p.red(c), p.green(c), p.blue(c)]
			rgbCache.set(hex, rgb)
		}
		return rgb
	}

	const airplane = (x: number, y: number, s: number, a: number): void => {
		const nx = x + p.cos(a) * s
		const ny = y + p.sin(a) * s
		let dis = p.dist(x, y, nx, ny)
		let ss = s * 0.05
		let cx = x
		let cy = y
		while (dis > 1) {
			dis = p.dist(cx, cy, nx, ny)
			cx = p.lerp(cx, nx, 0.03)
			cy = p.lerp(cy, ny, 0.03)
			p.ellipse(cx, cy, ss, ss)
			ss *= 0.99
		}
	}

	// A thin wedge from the left edge of the horizon to the right edge (as in the original)
	const montains = (y: number, h: number, det: number): void => {
		const des = p.random(100)
		p.beginShape()
		p.vertex(0, y)
		for (let i = 0; i < W; i++) {
			const hh = -p.noise(des + i * det) * h
			p.vertex(W, y + hh)
		}
		p.vertex(W, y)
		p.endShape(p.CLOSE)
	}

	const cloud = (hor: number, det: number): void => {
		const w = W * p.random(0.2, 0.5) * 2
		const x = p.random(W)
		const y = p.random(hor) * p.random(0.5, 0.8)
		const ramp = p.random(0.4)
		const points = poissonPoints(6000, 2, (): Point => {
			const dx = p.random(w) - w * 0.5
			const ady = 1 - p.sin(p.map(dx, 0, w, 0, p.PI))
			const dy =
				-H * p.random(-ramp * 0.5 + ramp * p.noise(x * det * 100) * ady)
			const amp = p.cos(p.map(dx, 0, w, p.HALF_PI, p.PI * 1.5)) ** 2
			const s = REF * p.random(0.006, 0.008) * 4 * amp
			return [x + dx, y - dy, s]
		})

		ctx.save()
		for (const [px, py, s] of points) {
			const shade = CLOUDS[p.floor(p.random(CLOUDS.length))]
			// Processing stores alpha as an integer
			const alpha = p.floor(p.random(40, 180) * 0.012)
			if (alpha <= 0 || s <= 0) continue
			ctx.globalAlpha = alpha / 255
			ctx.fillStyle = shade
			ctx.beginPath()
			ctx.arc(px, py, s * 0.5, 0, p.TWO_PI)
			ctx.fill()
		}
		ctx.restore()
	}

	const formSky = (): void => {
		const points: Point[] = []
		for (let i = 0; i < 100; i++) {
			const x = p.random(W)
			const y = p.random(H)
			const s = REF * p.random(0.02, 0.1) * p.map(y, 0, H, 1, 0.3)
			let add = true
			for (const o of points) {
				if (p.dist(x, y, o[0], o[1]) < (s + o[2]) * 0.6) {
					add = false
					break
				}
			}
			if (add) points.push([x, y, s])
		}
		for (const [x, y, s] of points) {
			if (p.random(1) > 0.8) continue
			const alp = p.random(180, 255)
			const c = p.color(rcol())
			c.setAlpha(alp)
			p.fill(c)
			p.ellipse(x, y, s * 0.5, s * 0.5)
			p.fill(0, alp)
			p.rect(x - s * 0.05, y + s * 0.4, s * 0.1, s * 0.1)
		}
	}

	const city = (x: number, y: number): void => {
		const w = 160
		const h = 60
		for (let j = 0; j < 8; j++) {
			const hh = h * p.random(0.4, p.random(0.4, 1))
			const ww = w * p.random(0.2, 0.3)
			const xx = p.random(x, x + w - ww)
			p.fill(BUILDINGS[p.floor(p.random(BUILDINGS.length))])
			p.rect(xx, y - hh, ww, hh)
			p.fill(0, 80)
			p.rect(xx + ww, y - hh, p.random(1), hh)

			p.fill("#0086B9")
			for (let i = 8; i < hh - 2; i += 5) {
				p.rect(xx + 1, y - hh + i, ww - 1, 2)
			}
			p.fill(0, 20)
			p.triangle(xx + ww, y - hh, xx + ww, y, xx + ww * 1.1, y)
		}

		const det = p.random(0.01)
		p.fill(0)
		p.beginShape()
		p.vertex(x - 10, y)
		for (let i = -10; i < w + 10; i++) {
			const hh = -p.noise(i * det) * 4
			p.vertex(x + i, y + hh)
		}
		p.vertex(x + w + 20, y)
		p.endShape(p.CLOSE)
	}

	// Candidates closer than `gap` to an accepted point are dropped (spatial hash, same result)
	const poissonPoints = (
		tries: number,
		gap: number,
		candidate: () => Point,
	): Point[] => {
		const points: Point[] = []
		const cells = new Map<string, Point[]>()
		for (let i = 0; i < tries; i++) {
			const c = candidate()
			const gx = Math.floor(c[0] / gap)
			const gy = Math.floor(c[1] / gap)
			let add = true
			for (let oy = -1; oy <= 1 && add; oy++) {
				for (let ox = -1; ox <= 1 && add; ox++) {
					const bucket = cells.get(`${gx + ox},${gy + oy}`)
					if (!bucket) continue
					for (const o of bucket) {
						if (Math.hypot(c[0] - o[0], c[1] - o[1]) < gap) {
							add = false
							break
						}
					}
				}
			}
			if (!add) continue
			points.push(c)
			const key = `${gx},${gy}`
			const bucket = cells.get(key)
			if (bucket) bucket.push(c)
			else cells.set(key, [c])
		}
		return points
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "citypop02",
	})
}

new p5(sketch)
