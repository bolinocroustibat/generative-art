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

const SUELO = ["#205AAF", "#E3CEB5", "#6E9ADB", "#F5BBB9", "#A7E8DE"]
const SPECKS = ["#EFB9B7", "#67A5C2", "#0F9A5E"]
const CLOUDS = ["#FFFFFF", "#EEEEEE"]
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
		// Night-to-day sky
		const sky = ctx.createLinearGradient(0, 0, 0, H)
		sky.addColorStop(0, "#0E2857")
		sky.addColorStop(1, "#24A2C9")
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

		formSky()
		yield

		city(p.random(W), hor)

		for (let i = 0; i < 10; i++) {
			p.stroke(255 * p.floor(p.random(2)))
			const y = p.random(1)
			const hh = H * (p.random(0.5, 0.6) - (1 - y) * 0.4)
			palm(p.random(W), p.lerp(hor, H, y), hh)
			yield
		}
	}

	const palm = (x: number, y: number, s: number): void => {
		const ang = p.PI * p.random(1.43, 1.57)
		const nx = x + p.cos(ang) * s
		const ny = y + p.sin(ang) * s

		p.noStroke()
		p.fill(0)
		p.ellipse(x, y, s * 0.1, s * 0.014)
		let dis = p.dist(x, y, nx, ny)
		let ss = s * 0.06
		let cx = x
		let cy = y
		while (dis > 1) {
			dis = p.dist(cx, cy, nx, ny)
			cx = p.lerp(cx, nx, 0.03)
			cy = p.lerp(cy, ny, 0.03)
			p.push()
			p.translate(cx, cy)
			p.rotate(ang)
			p.rect(-ss * 0.5, -ss * 0.1, ss, ss * 0.2)
			p.pop()
			// The original blends a trunk color it never uses
			p.random(1)
			ss *= 0.98
		}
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
		const y = p.random(hor)
		const ramp = p.random(0.4)
		const points = poissonPoints(10000, 2, (): Point => {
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
			const alpha = p.floor(p.random(40, 180) * 0.02)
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
		for (let i = 0; i < 1000; i++) {
			const x = p.random(W)
			const y = p.random(H)
			const s = REF * p.random(0.02, 0.1)
			let add = true
			for (const o of points) {
				if (p.dist(x, y, o[0], o[1]) < (s + o[2]) * 0.5) {
					add = false
					break
				}
			}
			if (add) points.push([x, y, s])
		}
		for (const [x, y, s] of points) {
			p.fill(rcol())
			p.ellipse(x, y, s, s)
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
		algorithmName: "citypop",
	})
}

new p5(sketch)
