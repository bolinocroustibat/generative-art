import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Rect = { x: number; y: number; w: number; h: number }

const sketch = (p: p5): void => {
	let seed: number
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): Rgb => rgbColors[p.floor(p.random(rgbColors.length))]

	const getColor = (value?: number): Rgb => {
		const n = rgbColors.length
		const v = Math.abs(value ?? p.random(n)) % n
		const c1 = rgbColors[Math.floor(v % n)]
		const c2 = rgbColors[Math.floor((v + 1) % n)]
		const t = v % 1
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	const fill = (c: Rgb, a = 255): void => {
		p.fill(c[0], c[1], c[2], a)
	}

	const stroke = (c: Rgb, a = 255): void => {
		p.stroke(c[0], c[1], c[2], a)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		// Drawn in a 960 x 960 space, scaled to the canvas
		const unit = p.min(p.width, p.height) / 960
		const width = p.width / unit
		const height = p.height / unit

		p.push()
		p.scale(unit)
		const backColor = rcol()
		p.background(backColor[0], backColor[1], backColor[2])

		const cc = 66
		const ss = width / cc

		const rects: Rect[] = [
			{ x: ss, y: ss, w: width - ss * 2, h: height - ss * 2 },
		]
		const sub = p.floor(p.random(190))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			const mw = r.w * 0.5
			const mh = r.h * 0.5
			rects.push({ x: r.x, y: r.y, w: mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y, w: mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y + mh, w: mw, h: mh })
			rects.push({ x: r.x, y: r.y + mh, w: mw, h: mh })
			rects.splice(ind, 1)
		}

		p.strokeWeight(1)
		p.stroke(0, 180)
		for (const r of rects) {
			fill(rcol())
			p.rect(r.x, r.y, r.w, r.h)
			fill(rcol())
			p.ellipse(r.x + r.w * 0.5, r.y + r.h * 0.5, r.w, r.h)
			const d = p.min(r.w, r.h) * p.random(1)
			fill(rcol())
			p.ellipse(r.x + r.w * 0.5, r.y + r.h * 0.5, d, d)
			fill(rcol())
			p.rect(r.x, r.y, r.w * 0.2, r.h * 0.2)
			fill(rcol())
			p.rect(r.x + r.w * 0.08, r.y + r.h * 0.08, r.w * 0.04, r.h * 0.04)
		}

		// Grid of faint cells and dots
		const rows = p.floor(height / ss)
		for (let j = 1; j < rows; j++) {
			for (let i = 1; i < cc; i++) {
				p.stroke(0, 10)
				p.fill(255, p.random(4))
				p.rect(i * ss, j * ss, ss, ss)
				const ns = ss * p.random(1) * p.random(0.4, 1)
				if (p.random(1) < 0.4) {
					fill(rcol())
					p.ellipse(i * ss, j * ss, ns, ns)
					fill(rcol())
					p.ellipse(i * ss, j * ss, ns * 0.5, ns * 0.5)
				}
				if (p.random(1) < 0.1) {
					p.stroke(0, p.random(10))
					p.fill(255, p.random(8))
					p.rect(i * ss, j * ss, ss, ss)
				}
			}
		}

		// Flow lines on concentric rings, each ending in a dot
		p.translate(width * 0.5, height * 0.5)
		const desCol = p.random(1000)
		const detCol = p.random(0.01)
		const des = p.random(1000)
		const det = p.random(0.0006, 0.001)

		ctx.lineJoin = "round"
		for (let k = 0; k < 5; k++) {
			const count = 34000 / 5 / (1 + k * 0.8)
			for (let i = 0; i < count; i++) {
				const aa = p.random(p.TAU)
				const dd = p.map(k, 0, 5, 0.1, 0.75) ** 0.6 * 1.4
				let x = width * p.cos(aa) * 0.5 * dd
				let y = height * p.sin(aa) * 0.5 * dd

				const lar = p.random(20, p.random(100, 400)) * p.random(1) * 0.4
				const c = getColor(
					p.noise(desCol + x * detCol, desCol + y * detCol) * 8 + p.random(1),
				)
				ctx.strokeStyle = `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`
				ctx.lineWidth = p.random(0.8, 1.7)
				ctx.beginPath()
				for (let j = 0; j < lar; j++) {
					const ang = p.noise(des + x * det, des + y * det) * p.TAU * 2
					if (j === 0) ctx.moveTo(x, y)
					else ctx.lineTo(x, y)
					x += p.cos(ang)
					y += p.sin(ang)
				}
				ctx.stroke()
				const s =
					p.noise(des + x * det, des + y * det) * p.random(160) * p.random(1)
				p.noStroke()
				const c1 = getColor(
					p.noise(desCol + x * detCol, desCol + y * detCol) * 8 +
						p.random(1) +
						2,
				)
				fill(c1, 60)
				p.ellipse(x, y, s, s)
				fill(c1)
				p.ellipse(x, y, s * 0.4, s * 0.4)
			}
		}

		p.translate(-width * 0.5, -height * 0.5)
		p.strokeWeight(1)

		// Radial ticks and center dots on every tile
		for (const r of rects) {
			const cx = r.x + r.w * 0.5
			const cy = r.y + r.h * 0.5
			const dc = p.random(rgbColors.length)
			const c = p.floor(p.PI * p.min(r.w, r.h) * 0.1)
			const ac = p.random(0.1, 2)
			for (let l = 0; l < c; l++) {
				const a1 = p.random(p.TAU)
				const a2 = p.random(p.PI)
				const dis = p.min(r.w, r.h) * 0.5
				const x1 = cx + p.cos(a1) * p.cos(a2) * dis * 0.9
				const y1 = cy + p.sin(a1) * p.cos(a2) * dis * 0.9
				const x2 = cx + p.cos(a1) * p.cos(a2) * dis * 0.85
				const y2 = cy + p.sin(a1) * p.cos(a2) * dis * 0.85
				stroke(getColor(dc + p.random(ac)), p.random(255))
				p.line(x1, y1, x2, y2)
			}
			p.noStroke()
			fill(rcol())
			p.ellipse(cx, cy, r.w * 0.1, r.h * 0.1)
			fill(rcol())
			p.ellipse(cx, cy, r.w * 0.01, r.h * 0.01)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "casca",
	})
}

new p5(sketch)
