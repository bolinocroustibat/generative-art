import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
	triangulatePoints,
} from "../../helpers/index.ts"
import {
	fit960,
	gradientRing,
	hexToRgb,
	lerpRgb,
	type Rgb,
	rgba,
} from "../../helpers/stamp.ts"

type Square = { x: number; y: number; z: number }

const W = 960
const H = 960
const WHITE: Rgb = [255, 255, 255]

// A dusk landscape: sky, sun, a small lit city, grass and wind turbines.
// Drawn in a 960 x 960 space, scaled to the canvas.
// Palette, by index: 0-2 sky (pink, lilac, night), 3-4 sun and its rays, 5 city shadow,
// 6 city, 7 windows, 8-9 trees, 10-11 turbines (dark, light), 12-16 grass.
const sketch = (p: p5) => {
	let seed: number
	let ctx: CanvasRenderingContext2D
	let colors: string[] = []
	let GRASS: Rgb[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		seed = p.floor(p.random(999999))
		colors = await getColorPalette()
		GRASS = [12, 13, 14, 15, 16].map((i) => hexToRgb(color(i)))
		generate()
	}

	const color = (i: number): string => colors[i % colors.length]

	let job: Generator<void> | null = null

	// Draws a slice of the job each frame until it is done
	p.draw = (): void => {
		if (!job) return
		p.push()
		fit960(p)
		const start = performance.now()
		while (performance.now() - start < 40) {
			if (job.next().done) {
				job = null
				ctx.canvas.dataset.done = "true"
				p.noLoop()
				break
			}
		}
		p.pop()
	}

	const ellipse = (x: number, y: number, w: number, h = w): void => {
		ctx.beginPath()
		ctx.ellipse(x, y, Math.abs(w) * 0.5, Math.abs(h) * 0.5, 0, 0, Math.PI * 2)
		ctx.fill()
	}

	const verticalGradient = (
		y1: number,
		y2: number,
		c1: Rgb,
		a1: number,
		c2: Rgb,
		a2: number,
	): void => {
		const g = ctx.createLinearGradient(0, y1, 0, y2)
		g.addColorStop(0, rgba(c1, a1))
		g.addColorStop(1, rgba(c2, a2))
		ctx.fillStyle = g
		ctx.fillRect(0, y1, W, y2 - y1)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(4, 0, 9)
		const rects: Square[] = [{ x: 5, y: 5, z: W - 10 }]
		const sub = p.floor(p.random(10, 20))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(rects.length * p.random(1)))
			const r = rects[ind]
			const ms = r.z * 0.5
			rects.push({ x: r.x, y: r.y, z: ms })
			rects.push({ x: r.x + ms, y: r.y, z: ms })
			rects.push({ x: r.x + ms, y: r.y + ms, z: ms })
			rects.push({ x: r.x, y: r.y + ms, z: ms })
			rects.splice(ind, 1)
		}

		job = run(rects)
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	function* run(rects: Square[]): Generator<void> {
		skys()
		gridBack(rects)
		sun()
		miniCity()
		yield
		yield* pasto()
		campo()
	}

	const skys = (): void => {
		ctx.fillStyle = rgba(WHITE, 240)
		for (let i = 0; i < 500; i++) {
			const x = p.random(W)
			const y = p.random(H)
			const s = p.random(1, p.random(1, 2.4))
			ellipse(x, y, s)
		}
		const pink = hexToRgb(color(0))
		const lilac = hexToRgb(color(1))
		const night = hexToRgb(color(2))
		verticalGradient(0, H * 0.5, pink, 250, lilac, 220)
		verticalGradient(H * 0.5, H, night, 20, night, 50)
		verticalGradient(0, H * 0.5, pink, 210, lilac, 80)
	}

	const gridBack = (rects: Square[]): void => {
		const points = rects.map((r) => ({
			x: r.x + r.z * 0.5,
			y: r.y + r.z * 0.5,
		}))
		const tris = triangulatePoints(points)

		for (const r of rects) {
			ctx.fillStyle = rgba(WHITE, p.random(30))
			ctx.fillRect(1 + r.x, 1 + r.y, r.z - 2, r.z - 2)
			ellipse(r.x + r.z * 0.5, r.y + r.z * 0.5, r.z * 0.2)
			ctx.fillStyle = rgba(WHITE, 110)
			ellipse(r.x + r.z * 0.5, r.y + r.z * 0.5, r.z * 0.05)
		}

		ctx.lineWidth = 1
		for (const [a, b, c] of tris) {
			ctx.strokeStyle = rgba(WHITE, p.random(40))
			const edges = [
				[a, b],
				[b, c],
				[c, a],
			]
			for (const [u, v] of edges) {
				if (p.random(1) < 0.1) {
					ctx.beginPath()
					ctx.moveTo(u.x, u.y)
					ctx.lineTo(v.x, v.y)
					ctx.stroke()
				}
			}
		}

		// Each corner has its own alpha: the triangle takes their mean
		for (const [a, b, c] of tris) {
			const alpha = (p.random(40) + p.random(40) + p.random(40)) / 3
			ctx.fillStyle = rgba(WHITE, alpha)
			ctx.beginPath()
			ctx.moveTo(a.x, a.y)
			ctx.lineTo(b.x, b.y)
			ctx.lineTo(c.x, c.y)
			ctx.fill()
		}
	}

	const sun = (): void => {
		const col = hexToRgb(color(3))
		const sx = W * 0.5
		const sy = H * 0.5
		ctx.fillStyle = rgba(col)
		ctx.strokeStyle = color(4)
		ctx.beginPath()
		ctx.arc(sx, sy, W * 0.15, 0, Math.PI * 2)
		ctx.fill()
		ctx.stroke()
		gradientRing(ctx, sx, sy, W * 0.3, H * 0.4, 0, p.TWO_PI, col, 50, 0)
		gradientRing(ctx, sx, sy, W * 0.3, H * 0.32, 0, p.TWO_PI, col, 20, 0)
		gradientRing(ctx, sx, sy, W * 0.3, H * 0.2, 0, p.TWO_PI, WHITE, 30, 0)
		gradientRing(ctx, sx, sy, W * 0.29, H * 0.24, 0, p.TWO_PI, WHITE, 26, 0)

		// Rays above the horizon
		for (let k = 0; k < 50; k++) {
			let a2 = p.PI * p.random(0.2) * p.random(1) * p.random(1)
			const a1 = p.random(p.PI, p.TWO_PI - a2)
			a2 = a1 + a2
			const s1 = W * 0.3 + 1
			const s2 = s1 * p.random(1.05, p.random(1.2, 4.4))
			const alpha = p.random(80, 140) * p.random(1)
			gradientRing(ctx, sx, sy, s1, s2, a1, a2, WHITE, alpha, 0)
		}
	}

	const miniCity = (): void => {
		const shadow = rgba(hexToRgb(color(5)), 40)
		for (let k = 0; k < 400; k++) {
			const val = p.random(-0.5, 0.5) * p.random(1)
			let h =
				H *
				p.random(0.2, 1) *
				p.random(0.05, 0.1) *
				(1 - Math.abs(val)) ** 2 *
				0.6
			if (p.random(1) < 0.2) h *= 0.2
			let w = h * p.random(0.05, 0.3)
			const x = W * (0.5 + val * 0.29)
			const y = H * 0.5 - h
			ctx.fillStyle = color(6)
			ctx.fillRect(x - w * 0.5, y, w, h)
			ctx.fillStyle = shadow
			ctx.fillRect(x + w * 0.5, y, w * 0.3, h)
			ctx.fillStyle = color(7)
			ctx.fillRect(x - w * 0.5, y, w, h * 0.012)

			if (w < 1) continue

			h -= h * 0.02
			w *= 0.8
			const cw = p.floor(p.random(1, 9))
			const ch = p.floor(p.random(2, p.random(20, 50)))
			const ww = w / (cw + 1)
			const hh = h / (ch + 1)
			ctx.fillStyle = rgba(lerpRgb([255, 255, 0], [255, 180, 0], p.random(1)))
			const mw = p.random(0.3, p.random(0.3, 0.9))
			const mh = p.random(0.3, p.random(0.3, 0.9))
			const www = ww * mw
			const hhh = hh * mh
			let prob = p.random(0, 0.6)
			if (p.random(1) < 0.3) prob = 0
			for (let j = 0; j < ch - 1; j++) {
				for (let i = 0; i < cw; i++) {
					if (p.random(1) < prob) continue
					ctx.fillRect(
						x - w * 0.5 + ww * (i + 1) - www * 0.5,
						y + hh * (j + 1) + hhh * 0.5,
						www,
						hhh,
					)
				}
			}
		}
	}

	const grassColor = (v: number): Rgb => {
		const n = GRASS.length
		const a = Math.abs(v) % n
		const c1 = GRASS[Math.floor(a % n)]
		const c2 = GRASS[Math.floor((a + 1) % n)]
		return lerpRgb(c1, c2, (a % 1) ** 1.8)
	}

	const pasto = function* (): Generator<void> {
		const det = p.random(0.005, 0.01)
		const des = p.random(10000)
		const detCol = p.random(0.001, 0.0014)
		const desCol = p.random(1000)
		ctx.lineCap = "round"
		ctx.lineJoin = "round"

		for (let i = 0; i < 800000; i++) {
			if (i % 5000 === 0) yield
			const v = p.random(1) * p.random(0.1, 1) * p.random(0.5, 1)
			let x = p.random(W)
			let y = H * (0.5 + v * 0.5) - 1
			const noiCol =
				p.noise(desCol + x * detCol, desCol + y * detCol * v) * GRASS.length * 2
			ctx.strokeStyle = rgba(grassColor(noiCol + p.random(0.2)), 80)
			ctx.lineWidth = p.random(0.5, 1.5)
			ctx.beginPath()
			for (let j = 0; j < 2 + v * 5; j++) {
				const ang =
					(simplexNoise(des + x * det, des + y * det * v) * 2 - 1) * p.HALF_PI +
					p.PI * 1.5
				x += Math.cos(ang)
				y += Math.sin(ang)
				if (j === 0) ctx.moveTo(x, y)
				else ctx.lineTo(x, y)
			}
			ctx.stroke()
		}
	}

	const campo = (): void => {
		const detArb = p.random(0.01)
		const desArb = p.random(1000)
		const pts: { x: number; y: number; z: number }[] = []
		const treeA = hexToRgb(color(8))
		const treeB = hexToRgb(color(9))
		ctx.lineWidth = 1
		ctx.strokeStyle = "#000"

		const cc = 1000
		for (let i = 0; i < cc; i++) {
			const x = p.random(W)
			const v = (i / cc) ** 1.8
			const y = H * (0.5 + v * 0.5)
			const isMolino = p.random(1) < 0.004
			if (isMolino) {
				molino(x, y, v * 0.5)
			} else if (p.random(1) < 0.004) {
				pts.push({ x, y, z: v })
			} else {
				let n = p.noise(desArb + x * detArb * v, desArb + y * detArb)
				n = p.constrain(n * 8 - 4, 0, 1)
				const s = n * 12
				ctx.beginPath()
				ctx.moveTo(x, y - s * 0.25)
				ctx.lineTo(x, y + s * 0.5)
				ctx.stroke()
				ctx.fillStyle = rgba(lerpRgb(treeA, treeB, p.random(1)))
				ellipse(x, y - s * 0.25, s, s * 0.8)
			}
		}

		ctx.beginPath()
		for (const pt of pts) {
			ctx.moveTo(pt.x, pt.y)
			ctx.lineTo(pt.x, pt.y - pt.z * 50)
			pt.y -= pt.z * 50
			pt.z = 0
		}
		for (const [a, b, c] of triangulatePoints(pts)) {
			ctx.moveTo(a.x, a.y)
			ctx.lineTo(b.x, b.y)
			ctx.lineTo(c.x, c.y)
			ctx.closePath()
		}
		ctx.stroke()
	}

	// Wind turbine: a shaded mast and three blades
	const molino = (x: number, y: number, s: number): void => {
		const w = 5 * s
		const h = w * 40
		const mast = ctx.createLinearGradient(x - w * 0.3, 0, x + w * 0.3, 0)
		mast.addColorStop(0, color(10))
		mast.addColorStop(1, color(11))
		ctx.fillStyle = mast
		ctx.beginPath()
		ctx.moveTo(x - w * 1.2, y)
		ctx.lineTo(x - w * 0.3, y - h)
		ctx.lineTo(x + w * 0.3, y - h)
		ctx.lineTo(x + w * 1.2, y)
		ctx.fill()

		const rr = w * 14
		const da = p.TWO_PI / 3
		const ang = p.random(p.TWO_PI)
		for (let i = 0; i < 3; i++) {
			const a = da * i + ang
			const tx = x + Math.cos(a) * rr
			const ty = y - h + Math.sin(a) * rr
			const blade = ctx.createLinearGradient(x, y - h, tx, ty)
			blade.addColorStop(0, color(11))
			blade.addColorStop(0.3, color(10))
			ctx.fillStyle = blade
			ctx.beginPath()
			ctx.moveTo(x, y - h)
			ctx.lineTo(tx, ty)
			ctx.lineTo(
				x + Math.cos(a + 0.6) * rr * 0.18,
				y - h + Math.sin(a + 0.6) * rr * 0.18,
			)
			ctx.fill()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "sol",
	})
}

new p5(sketch)
