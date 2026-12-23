import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

type Rect = {
	x: number
	y: number
	w: number
	h: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	// The Processing sketch was 960 x 960
	let unit = 1
	// The original redrew every frame with a slowly moving time; the port draws time 0
	const time = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// A CPU-backed context: many small paths raster faster in software
		const element = document.createElement("canvas")
		element.getContext("2d", { willReadFrequently: true })
		p.createCanvas(dimensions.width, dimensions.height, p.P2D, element)
		p.smooth()
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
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
		p.noiseDetail(4, 0.5)
		unit = p.min(p.width, p.height) / 960

		sky()

		// Rows of round bushes, small and far at the top, large and near at the bottom
		const ch = 20
		for (let j = -1; j <= ch; j++) {
			const ss = (p.height * 1.2) / (ch + 2 - j)
			const cc = p.floor((p.width * 1.4) / ss) + 1
			const dy = p.map(j, 0, 20, 0.1, 0.6) ** 3
			for (let i = 0; i < cc; i++) {
				ctx.fillStyle = rgba(rcol(), 255)
				plant(
					p.width * 0.5 + ss * (i - cc * 0.5),
					p.height * 0.4 + ss * j * dy,
					ss * (1 + dy * 4) * p.random(0.8, 1.5),
				)
			}
		}

		// Random binary subdivision of the canvas
		const margin = 20 * unit
		const rects: Rect[] = [
			{
				x: p.width * 0.5,
				y: p.height * 0.5,
				w: p.width - margin,
				h: p.height - margin,
			},
		]
		const sub = p.floor(p.random(1000))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			const mw = r.w * p.random(0.4, 0.6)
			const mh = r.h * p.random(0.4, 0.6)
			if (p.min(mw, mh) < 40 * unit) continue
			if (mw > mh) {
				rects.push({ x: r.x + mw * 0.5 - r.w * 0.5, y: r.y, w: mw, h: r.h })
				rects.push({
					x: r.x - (r.w - mw) * 0.5 + r.w * 0.5,
					y: r.y,
					w: r.w - mw,
					h: r.h,
				})
			} else {
				rects.push({ x: r.x, y: r.y + mh * 0.5 - r.h * 0.5, w: r.w, h: mh })
				rects.push({
					x: r.x,
					y: r.y - (r.h - mh) * 0.5 + r.h * 0.5,
					w: r.w,
					h: r.h - mh,
				})
			}
			rects.splice(ind, 1)
		}

		// Frames with a smaller block inside and shaded walls between them
		ctx.strokeStyle = "rgb(0,0,0)"
		ctx.lineWidth = 1
		for (const r of rects) {
			if (p.random(1) > 0.8) continue
			const x1 = r.x
			const y1 = r.y
			const w1 = r.w - margin
			const h1 = r.h - margin
			const col = rcol()
			ctx.fillStyle = rgba(col, p.random(255))
			ctx.beginPath()
			ctx.roundRect(x1 - w1 / 2, y1 - h1 / 2, w1, h1, 2 * unit)
			ctx.fill()
			ctx.stroke()

			const w2 = r.w * 0.2
			const h2 = r.h * 0.2
			const tt = time * p.random(2)
			const x2 = x1 + (w1 - w2) * (p.noise(x1, y1, tt) - 0.5)
			const y2 = y1 + (h1 - h2) * (p.noise(y1, x1, tt) - 0.5)
			ctx.fillStyle = rgba(rcol(), 255)
			ctx.fillRect(x2 - w2 / 2, y2 - h2 / 2, w2, h2)
			ctx.strokeRect(x2 - w2 / 2, y2 - h2 / 2, w2, h2)

			wall(
				[x1 - w1 * 0.5, y1 - h1 * 0.5],
				[x1 + w1 * 0.5, y1 - h1 * 0.5],
				[x2 + w2 * 0.5, y2 - h2 * 0.5],
				[x2 - w2 * 0.5, y2 - h2 * 0.5],
				40,
				0,
			)
			wall(
				[x1 - w1 * 0.5, y1 + h1 * 0.5],
				[x1 + w1 * 0.5, y1 + h1 * 0.5],
				[x2 + w2 * 0.5, y2 + h2 * 0.5],
				[x2 - w2 * 0.5, y2 + h2 * 0.5],
				20,
				80,
			)
		}

		const span = p.min(p.width, p.height)
		for (let i = 0; i < 14; i++) {
			const xx = p.random(p.width)
			const yy = p.random(p.height)
			const ss = span * p.random(0.2)
			arc2(xx, yy, ss, ss * 3, rcol(), 80, 0)
		}
	}

	// Trapezoid between an outer and an inner edge, black fading vertically
	// from alpha alp1 on the outer edge to alp2 on the inner one, outlined in black
	const wall = (
		a: [number, number],
		b: [number, number],
		c: [number, number],
		d: [number, number],
		alp1: number,
		alp2: number,
	): void => {
		ctx.beginPath()
		ctx.moveTo(a[0], a[1])
		ctx.lineTo(b[0], b[1])
		ctx.lineTo(c[0], c[1])
		ctx.lineTo(d[0], d[1])
		ctx.closePath()
		if (Math.abs(c[1] - a[1]) > 1e-6) {
			const gradient = ctx.createLinearGradient(0, a[1], 0, c[1])
			gradient.addColorStop(0, rgba([0, 0, 0], alp1))
			gradient.addColorStop(1, rgba([0, 0, 0], alp2))
			ctx.fillStyle = gradient
			ctx.fill()
		}
		ctx.stroke()
	}

	const sky = (): void => {
		ctx.fillStyle = "#DEE1DA"
		ctx.fillRect(0, 0, p.width, p.height)

		const top = rcol()
		const bottom = rcol()
		const gradient = ctx.createLinearGradient(0, 0, 0, p.height)
		gradient.addColorStop(0, rgba(top, 255))
		gradient.addColorStop(1, rgba(bottom, 255))
		ctx.fillStyle = gradient
		ctx.fillRect(0, 0, p.width, p.height)

		const det = p.random(0.01) / unit
		const des = p.random(1000)
		const lim = p.random(1)

		// Stars joined to their neighbors by faint lines
		const points: [number, number][] = []
		const maxDist = p.min(p.width, p.height) * p.random(0.04)
		const count = p.round(
			(1000 * p.width * p.height) / (960 * 960 * unit * unit),
		)
		for (let i = 0; i < count; i++) {
			const xx = p.width * p.random(-0.1, 1.1)
			const yy = p.height * p.random(-0.1, 0.5)
			if (p.noise(des + det * xx, des + det * yy) < lim) points.push([xx, yy])
		}
		ctx.lineWidth = 1
		for (const p1 of points) {
			ctx.fillStyle = rgba([255, 255, 255], p.random(20, 255))
			const ss = p.random(2) * unit
			ctx.beginPath()
			ctx.arc(p1[0], p1[1], ss * 0.5, 0, p.TAU)
			ctx.fill()
			for (const p2 of points) {
				const dis = p.dist(p1[0], p1[1], p2[0], p2[1])
				if (dis < maxDist && dis > 0) {
					ctx.strokeStyle = rgba([255, 255, 255], 16 * (1 - dis / maxDist))
					ctx.beginPath()
					ctx.moveTo(p1[0], p1[1])
					ctx.lineTo(p2[0], p2[1])
					ctx.stroke()
				}
			}
		}

		const shade = ctx.createLinearGradient(0, 0, 0, p.height * 0.4)
		shade.addColorStop(0, rgba([0, 0, 0], 30))
		shade.addColorStop(1, rgba([0, 0, 0], 0))
		ctx.fillStyle = shade
		ctx.fillRect(0, 0, p.width, p.height * 0.4)
	}

	// A bush: a slightly squashed circle with a noisy outline
	const plant = (x: number, y: number, s: number): void => {
		const r = s * 0.5
		const res = p.max(3, p.floor((p.PI * r) / unit))
		const da = p.TAU / res
		const det = p.random(4)
		const des = p.random(10)
		p.noiseDetail(2, 0.5)
		ctx.beginPath()
		for (let j = 0; j < res; j++) {
			const ang = da * j
			const dx = p.cos(ang)
			const dy = p.sin(ang)
			const rr =
				(0.8 + p.noise(des + dx * det, des + dy * det, time * 0.3) * 0.2) * r
			ctx.lineTo(x + dx * rr * 0.9, y + dy * rr)
		}
		ctx.closePath()
		ctx.fill()
	}

	// Ring between diameters s1 and s2, fading from alpha alp1 to alp2
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: Rgb,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		if (r2 <= 0) return
		const gradient = ctx.createRadialGradient(x, y, r1, x, y, r2)
		gradient.addColorStop(0, rgba(col, alp1))
		gradient.addColorStop(1, rgba(col, alp2))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, r2, 0, p.TAU)
		ctx.arc(x, y, r1, p.TAU, 0, true)
		ctx.fill()
	}

	const rgba = (col: Rgb, alpha: number): string => {
		return `rgba(${col[0] | 0},${col[1] | 0},${col[2] | 0},${alpha / 255})`
	}

	const rcol = (): Rgb => {
		return rgbColors[p.floor(p.random(rgbColors.length))]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "forest",
	})
}

new p5(sketch)
