import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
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

type Rect = { x: number; y: number; w: number; h: number }
type Data = { x: number; y: number; z: number }

// Drawn in a 960 x 960 space centered on the origin, scaled to the canvas
const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = (await getColorPalette()).map(hexToRgb)
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): Rgb => colors[p.floor(p.random(colors.length))]

	const getColor = (): Rgb => {
		const v = p.random(colors.length) % colors.length
		const c1 = colors[p.floor(v % colors.length)]
		const c2 = colors[p.floor((v + 1) % colors.length)]
		return lerpRgb(c1, c2, v % 1)
	}

	const fillCol = (c: Rgb, a = 255): void => {
		ctx.fillStyle = rgba(c, a)
	}

	const ellipse = (x: number, y: number, s: number): void => {
		ctx.beginPath()
		ctx.arc(x, y, Math.abs(s) * 0.5, 0, Math.PI * 2)
		ctx.fill()
	}

	const roundRect = (x: number, y: number, s: number, r = 0): void => {
		ctx.beginPath()
		ctx.roundRect(x - s * 0.5, y - s * 0.5, s, s, r)
		ctx.fill()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const W = 960
		const H = 960

		const back = rcol()
		p.background(back[0], back[1], back[2])
		p.push()
		fit960(p)
		p.translate(W * 0.5, H * 0.5)
		ctx.lineCap = "round"
		ctx.lineJoin = "round"

		// Flow field strokes
		const des = p.random(1000)
		const det = p.random(0.001)
		for (let i = 0; i < 24000; i++) {
			let x = W * p.random(-0.55, 0.55)
			let y = H * p.random(-0.55, 0.55)
			const lar = p.random(20, p.random(100, 400)) * p.random(1)
			ctx.strokeStyle = rgba(getColor())
			ctx.lineWidth = p.random(0.8, 2)
			ctx.beginPath()
			for (let j = 0; j < lar; j++) {
				const ang = p.noise(des + x * det, des + y * det) * p.TWO_PI * 2
				if (j === 0) ctx.moveTo(x, y)
				else ctx.lineTo(x, y)
				x += Math.cos(ang)
				y += Math.sin(ang)
			}
			ctx.stroke()
		}
		ctx.lineWidth = 1

		// Quadtree subdivision
		const rects: Rect[] = [{ x: 0, y: 0, w: W, h: H }]
		const div = p.floor(p.random(18, 30))
		for (let i = 0; i < div; i++) {
			const ind = p.floor(p.random(rects.length * p.random(1)))
			const r = rects[ind]
			if (r.w < 4 || r.h < 4) continue
			const w = r.w * 0.5
			const h = r.h * 0.5
			rects.push({ x: r.x - r.w * 0.25, y: r.y - r.h * 0.25, w, h })
			rects.push({ x: r.x + r.w * 0.25, y: r.y - r.h * 0.25, w, h })
			rects.push({ x: r.x + r.w * 0.25, y: r.y + r.h * 0.25, w, h })
			rects.push({ x: r.x - r.w * 0.25, y: r.y + r.h * 0.25, w, h })
			rects.splice(ind, 1)
		}

		const datas: Data[] = []
		const c = p.floor(rects.length * p.random(0.1, 0.3))
		for (let i = 0; i < c; i++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			datas.push({ x: r.x, y: r.y, z: r.w })
			rects.splice(ind, 1)
		}

		for (const r of rects) {
			fillCol(back)
			ctx.fillRect(r.x - r.w * 0.5, r.y - r.h * 0.5, r.w, r.h)
			fillCol(getColor(), 250)
			ctx.fillRect(r.x - r.w * 0.5 + 1, r.y - r.h * 0.5 + 1, r.w - 2, r.h - 2)
			ctx.strokeStyle = rgba([0, 0, 0], 4)
			ctx.strokeRect(r.x - r.w * 0.5 + 1, r.y - r.h * 0.5 + 1, r.w - 2, r.h - 2)

			for (let j = 0; j < 8; j++) {
				const x = p.random(-0.45, 0.45) * r.w * 0.8
				const y = p.random(-0.45, 0.45) * r.h * 0.8
				p.random(2.5, 3)
				const s = p.random(r.w) * p.random(0.4) * p.random(0.5, 1)
				fillCol([255, 255, 255], p.random(40, 120))
				ellipse(r.x + x, r.y + y, s)
			}

			gradientRing(ctx, r.x, r.y, 0, r.h * 1.2, 0, p.TWO_PI, [0, 0, 0], 50, 0)
		}

		for (const r of rects) {
			const dim = r.w * p.random(0.2, 0.5)
			const cc = p.floor(p.random(5, p.random(50, 180) * p.random(0.5, 1)))
			for (let j = 0; j < cc; j++) {
				const a1 = p.random(p.TWO_PI)
				const ang = p.random(1) * p.random(0.9, 1)
				const a2 = a1 + p.random(p.HALF_PI) * ang
				const amp = p.random(p.random(0.8, 0.9), 1) * 0.8
				const s = r.w * amp * (1 - ang * 0.4)
				const sy = r.h * amp * (1 - ang * 0.4)
				fillCol(getColor())
				ctx.strokeStyle = rgba([0, 0, 0], 4)
				ctx.beginPath()
				ctx.moveTo(r.x, r.y)
				ctx.ellipse(r.x, r.y, s * 0.5, sy * 0.5, 0, a1, a2)
				ctx.closePath()
				ctx.fill()
				ctx.stroke()
				gradientRing(ctx, r.x, r.y, dim, s, a1, a2, [0, 0, 0], 20, 0)
			}

			fillCol([0, 0, 0], 16)
			ellipse(
				r.x + r.w * p.random(-0.2, 0.2),
				r.y + r.h * p.random(-0.2, 0.2),
				dim,
			)
			fillCol(getColor())
			ellipse(r.x, r.y, dim)
		}

		const tris = triangulatePoints(rects.map((r) => ({ x: r.x, y: r.y })))
		for (const [a, b, t] of tris) {
			if (p.random(1) < 0.6) continue
			const c1 = rcol()
			const c2 = rcol()
			const alpha = p.random(180, 255)
			// The first corner's color fades to the other two
			const mx = (b.x + t.x) * 0.5
			const my = (b.y + t.y) * 0.5
			const g = ctx.createLinearGradient(a.x, a.y, mx, my)
			g.addColorStop(0, rgba(c1))
			g.addColorStop(1, rgba(c2, alpha))
			ctx.fillStyle = g
			ctx.beginPath()
			ctx.moveTo(a.x, a.y)
			ctx.lineTo(b.x, b.y)
			ctx.lineTo(t.x, t.y)
			ctx.closePath()
			ctx.fill()

			fillCol([255, 255, 255])
			ellipse((a.x + b.x + t.x) / 3, (a.y + b.y + t.y) / 3, 2)
		}

		for (const r of rects) {
			const s = r.w * p.random(0.8, 0.9)
			ctx.strokeStyle = rgba([255, 255, 255], 240)
			ctx.beginPath()
			ctx.arc(r.x, r.y, s * 0.5, 0, p.TWO_PI)
			ctx.stroke()
			gradientRing(
				ctx,
				r.x,
				r.y,
				s,
				s * 1.4,
				0,
				p.TWO_PI,
				[255, 255, 255],
				10,
				0,
			)
			fillCol([255, 255, 255])
			ellipse(r.x, r.y, 4)
		}

		ctx.strokeStyle = "#fff"
		ctx.beginPath()
		for (const r1 of datas) {
			for (const r2 of rects) {
				if (p.dist(r1.x, r1.y, r2.x, r2.y) < Math.min(r1.z, r2.w, r2.h) * 1.8) {
					ctx.moveTo(r1.x, r1.y)
					ctx.lineTo(r2.x, r2.y)
				}
			}
		}
		ctx.stroke()

		for (const d of datas) {
			fillCol(getColor(), p.random(255))
			roundRect(d.x, d.y, d.z)
			fillCol([255, 255, 255], p.random(120))
			ellipse(d.x, d.y, d.z)
			fillCol([255, 255, 255])
			roundRect(d.x, d.y, d.z * 0.4, d.z * 0.05)
			fillCol(rcol())
			roundRect(d.x, d.y, d.z * 0.2, d.z * 0.025)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "stats",
	})
}

new p5(sketch)
