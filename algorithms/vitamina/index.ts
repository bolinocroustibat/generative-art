import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
	triangulatePoints,
} from "../../helpers/index.ts"

type Circle = { x: number; y: number; s: number }
type Box = { x: number; y: number; w: number; h: number }

// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 40

// Drawn in a space 960 units across the shorter side, scaled to the canvas, over several frames
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D
	let unit = 1
	let job: Generator<void> | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const getColor = (value?: number): p5.Color => {
		const v = Math.abs(value ?? p.random(colors.length)) % colors.length
		const c1 = p.color(colors[p.floor(v % colors.length)])
		const c2 = p.color(colors[p.floor((v + 1) % colors.length)])
		return p.lerpColor(c1, c2, v % 1)
	}

	const rgba = (c: p5.Color, alpha: number): string =>
		`rgba(${p.red(c)},${p.green(c)},${p.blue(c)},${alpha / 255})`

	const withAlpha = (c: p5.Color, alpha: number): p5.Color => {
		const out = p.color(c)
		out.setAlpha(alpha)
		return out
	}

	// Inverts the canvas so additive strokes act as a subtraction
	const invert = (): void => {
		ctx.save()
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.globalCompositeOperation = "difference"
		ctx.fillStyle = "#fff"
		ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
		ctx.restore()
	}

	function* paint(width: number, height: number): Generator<void> {
		p.background(
			p.lerpColor(p.color("#02343F"), p.color(0), p.random(0.2, 0.4)),
		)
		p.strokeWeight(1)
		for (let j = 0; j <= height; j += 10) {
			for (let i = 0; i <= width; i += 10) {
				p.stroke(255, p.random(10, 90))
				p.point(i, j)
			}
		}

		const det = p.random(0.003, 0.005)
		const des = p.random(1000)
		let detMask = p.random(0.003, 0.005) * 0.6
		let desMask = p.random(1000)
		p.noiseDetail(4)

		// Veins are summed on a black layer, then subtracted from the background
		const layer = document.createElement("canvas")
		layer.width = ctx.canvas.width
		layer.height = ctx.canvas.height
		const lctx = layer.getContext("2d")
		if (!lctx) return
		lctx.fillStyle = "#000"
		lctx.fillRect(0, 0, layer.width, layer.height)
		const density = layer.width / p.width
		lctx.setTransform(unit * density, 0, 0, unit * density, 0, 0)
		lctx.globalCompositeOperation = "lighter"
		lctx.lineWidth = 1
		let umb = 0.4
		for (let j = 0; j < 12000; j++) {
			let x = p.random(width)
			let y = p.random(height)
			const col = rcol()
			let level = -1
			let started = false
			lctx.beginPath()
			lctx.moveTo(x, y)
			for (let i = 0; i < 500; i++) {
				const noi = simplexNoise(desMask + x * detMask, desMask + y * detMask)
				if (noi > umb) break
				const ang = simplexNoise(des + x * det, des + y * det) * p.TWO_PI * 50
				const px = x
				const py = y
				x += Math.cos(ang) * 5
				y += Math.sin(ang) * 5
				// Leaves paths that have wandered far off the canvas
				if (x < -200 || y < -200 || x > width + 200 || y > height + 200) break
				const alpha = p.map(noi, 0, umb, 1, 0) ** 0.7 * 3
				const quantized = Math.round(alpha * 2) / 2
				if (quantized !== level) {
					if (started) {
						lctx.stroke()
						lctx.beginPath()
						lctx.moveTo(px, py)
					}
					lctx.strokeStyle = rgba(col, quantized)
					level = quantized
				}
				lctx.lineTo(x, y)
				started = true
			}
			if (started) lctx.stroke()
			if (j % 20 === 0) yield
		}
		invert()
		ctx.save()
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.globalCompositeOperation = "lighter"
		ctx.drawImage(layer, 0, 0)
		ctx.restore()
		invert()
		yield

		detMask = p.random(0.003, 0.005) * 0.1
		desMask = p.random(1000)
		p.blendMode(p.ADD)
		umb = 0.9
		p.noFill()
		for (let j = 0; j < 12; j++) {
			let x = p.random(width)
			let y = p.random(height)
			rcol()
			const lar = p.random(1, 900 * p.random(1))
			const alp = p.random(90, 240) * p.random(0.05, 0.16)
			const gor = p.random(0.2, 0.5)
			const ic = p.random(colors.length)
			const dc = p.random(0.06) * p.random(1)
			for (let i = 0; i < lar * 2; i++) {
				const noi = p.noise(desMask + x * detMask, desMask + y * detMask)
				if (noi > umb) break
				const ang =
					simplexNoise(des + x * det * 0.2, des + y * det * 0.2) * p.TWO_PI * 2
				x += Math.cos(ang) * 0.5
				y += Math.sin(ang) * 0.5
				const v = p.map(i, 0, lar * 2, 0, 1) ** 0.5
				const ss = Math.cos(v * p.PI * 1.5) * lar * gor * (0.2 + v * 0.8)
				const ampW = 0.2 + v * 0.6
				p.stroke(
					withAlpha(
						getColor(ic + i * dc),
						p.map(noi, 0, umb, 1, 0) ** 0.1 * alp,
					),
				)
				p.push()
				p.translate(x, y)
				p.rotate(ang)
				p.ellipse(0, 0, Math.abs(ss * ampW), Math.abs(ss))
				p.pop()
				if (i % 100 === 99) yield
			}
			yield
		}
		p.blendMode(p.BLEND)

		p.noiseDetail(2)
		detMask = p.random(0.003, 0.005) * 1.8
		desMask = p.random(1000)
		ctx.globalCompositeOperation = "lighter"
		umb = p.random(0.1, 0.2)
		for (let j = 0; j < 80000; j++) {
			let x = p.random(width)
			let y = p.random(height)
			const col = rcol()
			const lar = p.random(1, 7 * p.random(1))
			const alp = p.random(90)
			for (let i = 0; i < lar; i++) {
				const noi = p.noise(desMask + x * detMask, desMask + y * detMask)
				if (noi > umb) break
				const ang =
					simplexNoise(des + x * det * 0.2, des + y * det * 0.2) * p.TWO_PI * 2
				const px = x
				const py = y
				x += Math.cos(ang)
				y += Math.sin(ang)
				if (i === 0) continue
				ctx.strokeStyle = rgba(col, p.map(noi, 0, umb, 1, 0) ** 0.1 * alp)
				ctx.beginPath()
				ctx.moveTo(px, py)
				ctx.lineTo(x, y)
				ctx.stroke()
			}
			if (j % 500 === 0) {
				ctx.globalCompositeOperation = "source-over"
				yield
				ctx.globalCompositeOperation = "lighter"
			}
		}
		ctx.globalCompositeOperation = "source-over"

		// Cells
		const points: Circle[] = []
		for (let i = 0; i < 14; i++) {
			let x = width * p.random(-0.2, 1.2)
			let y = height * p.random(-0.2, 1.2)
			x -= x % 10
			y -= y % 10
			const s = 960 * p.random(0.08, 0.2) * 0.8
			p.noStroke()
			p.fill(0, 20)
			p.ellipse(x + s * 0.1, y + s * 0.1, s, s)
			p.fill(withAlpha(getColor(), p.random(230)))
			p.ellipse(x, y, s, s)
			const ss = s * p.random(0.6)
			p.fill(withAlpha(getColor(), p.random(230)))
			p.ellipse(x, y, ss, ss)
			p.fill(0)
			p.ellipse(x, y, s * 0.02, s * 0.02)
			points.push({ x, y, s })
			const cc = p.floor(p.random(80))
			for (let j = 0; j < cc; j++) {
				const ang = p.random(p.TWO_PI)
				const mw = s * 0.5
				const ww = mw * p.random(0.2)
				p.push()
				p.translate(x, y)
				p.rotate(ang)
				p.translate(mw + ww * 0.5, 0)
				p.fill(rcol())
				p.rect(0, 0, ww, ww * 0.2)
				p.pop()
			}
		}

		const triangles = triangulatePoints(points)
		p.blendMode(p.ADD)
		p.strokeWeight(0.8)
		for (const [a, b, c] of triangles) {
			p.stroke(withAlpha(rcol(), p.random(250) * 0.4))
			p.fill(withAlpha(rcol(), p.random(12)))
			p.triangle(a.x, a.y, b.x, b.y, c.x, c.y)
		}
		p.strokeWeight(1)
		p.blendMode(p.BLEND)

		const centers = triangles.map(([a, b, c]) => ({
			x: (a.x + b.x + c.x) / 3,
			y: (a.y + b.y + c.y) / 3,
		}))
		const triangles2 = triangulatePoints(centers)
		p.stroke(0, 8)
		for (const [a, b, c] of triangles2) {
			p.fill(255, p.random(12))
			p.triangle(a.x, a.y, b.x, b.y, c.x, c.y)
		}
		for (const [a, b, c] of triangles2) {
			p.fill(0, p.random(p.random(20, 120)))
			p.triangle(a.x, a.y, b.x, b.y, c.x, c.y)
		}
		for (const [a, b, c] of triangles2) {
			const cx = (a.x + b.x + c.x) / 3
			const cy = (a.y + b.y + c.y) / 3
			const ss = p.random(3, 6)
			p.noStroke()
			p.fill(0, 20)
			p.ellipse(cx + 2, cy + 2, ss, ss)
			p.fill(rcol())
			p.ellipse(cx, cy, ss, ss)
			p.fill(rcol())
			p.ellipse(cx, cy, ss * 0.4, ss * 0.4)
			p.noFill()
			p.stroke(rcol())
			const sss = ss * p.random(25)
			if (p.random(1) < 0.2) p.ellipse(cx, cy, sss, sss)
		}
		p.noStroke()
		p.fill(0)
		for (const pt of points) p.ellipse(pt.x, pt.y, pt.s * 0.05, pt.s * 0.05)
		yield

		// Ships with their wakes
		const boats: Circle[] = []
		const det1 = p.random(0.008, 0.01)
		const des1 = p.random(1000)
		const det2 = p.random(0.008, 0.01)
		const des2 = p.random(1000)
		p.rectMode(p.CENTER)
		for (let i = 0; i < 40000; i++) {
			const x = p.random(width)
			const y = p.random(height)
			const s = 960 * p.random(0.05) * p.random(0.96) * p.random(0.4, 1) * 16
			if (i % 200 === 0) yield
			let add = true
			for (const o of boats) {
				if (p.dist(x, y, o.x, o.y) < (s + o.s) * 0.5) {
					add = false
					break
				}
			}
			if (!add) continue
			boats.push({ x, y, s })
			if (p.random(1) < 0.6) continue
			if (p.noise(des1 + x * det1, des1 + y * det1) < 0.4) {
				p.push()
				p.translate(x, y)
				p.rotate(p.noise(des2 + x * det2, des2 + y * det2) * p.TWO_PI * 2)
				p.noStroke()
				const top = p.random(10, 60) / 255
				const amp = p.random(0.8, 2.5)
				const amp2 = p.random(0.42, 0.5)
				const g = ctx.createLinearGradient(0, -s * 0.4, 0, s * amp)
				g.addColorStop(0, `rgba(255,255,255,${top})`)
				g.addColorStop(1, "rgba(255,255,255,0)")
				ctx.fillStyle = g
				ctx.beginPath()
				ctx.moveTo(-s * 0.15, -s * 0.4)
				ctx.lineTo(s * 0.15, -s * 0.4)
				ctx.lineTo(s * amp2, s * amp)
				ctx.lineTo(-s * amp2, s * amp)
				ctx.closePath()
				ctx.fill()

				p.stroke(0, 40)
				p.fill(rcol())
				p.rect(0, 0, s * 0.3, s * 0.8)
				const rects: Box[] = [{ x: 0, y: 0, w: s * 0.29, h: s * 0.79 }]
				const sub = p.floor(p.random(5, p.random(10, 40)))
				for (let k = 0; k < sub; k++) {
					const ind = p.floor(p.random(rects.length * p.random(1)))
					const r = rects[ind]
					rects.push(
						{
							x: r.x - r.w * 0.25,
							y: r.y - r.h * 0.25,
							w: r.w * 0.5,
							h: r.h * 0.5,
						},
						{
							x: r.x + r.w * 0.25,
							y: r.y - r.h * 0.25,
							w: r.w * 0.5,
							h: r.h * 0.5,
						},
						{
							x: r.x + r.w * 0.25,
							y: r.y + r.h * 0.25,
							w: r.w * 0.5,
							h: r.h * 0.5,
						},
						{
							x: r.x - r.w * 0.25,
							y: r.y + r.h * 0.25,
							w: r.w * 0.5,
							h: r.h * 0.5,
						},
					)
					rects.splice(ind, 1)
				}
				for (const r of rects) {
					p.fill(rcol())
					p.rect(r.x, r.y, r.w, r.h)
				}
				p.arc(0, -s * 0.4, s * 0.3, s * 0.3, p.PI, p.TWO_PI)
				p.pop()
			} else if (p.random(1) < 0.5) {
				p.ellipse(x, y, s * 0.5, s * 0.5)
				p.fill(getColor())
				p.ellipse(x, y, s * 0.05, s * 0.05)
			}
		}
		p.rectMode(p.CORNER)
	}

	p.draw = (): void => {
		if (!job) return
		p.scale(unit)
		const start = performance.now()
		while (performance.now() - start < FRAME_BUDGET) {
			if (job.next().done) {
				job = null
				p.noLoop()
				ctx.canvas.dataset.done = "true"
				return
			}
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.noiseDetail(4)
		p.blendMode(p.BLEND)
		unit = p.min(p.width, p.height) / 960
		job = paint(p.width / unit, p.height / unit)
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "vitamina",
	})
}

new p5(sketch)
