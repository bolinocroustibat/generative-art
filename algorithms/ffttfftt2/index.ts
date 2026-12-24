import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rect = { x: number; y: number; w: number; h: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D
	let rgbColors: [number, number, number][] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		rgbColors = colors.map((hex): [number, number, number] => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(240)

		const cc = p.floor(p.width / 40)
		const ss = p.width / cc
		const rows = p.ceil(p.height / ss)
		p.stroke(0)
		for (const r of subdivide(p.floor(p.random(180)), ss)) {
			p.fill(p.lerpColor(rcol(), p.color(255), p.random(1)))
			p.rect(r.x, r.y, r.w, r.h)
		}

		p.noStroke()
		p.fill(240)
		p.rectMode(p.CENTER)
		let det = p.random(0.1) * p.random(1)
		let des = p.random(1000)
		for (let j = 0; j <= rows; j++) {
			for (let i = 0; i <= cc; i++) {
				const x = i * ss
				const y = j * ss
				p.fill(240, p.noise(des + x * det, des + y * det) * 50)
				p.rect(x, y, ss, ss)
				p.fill(240)
				p.rect(x, y, 1, 1)
			}
		}

		const rects = subdivide(p.floor(p.random(200)), ss)

		des = p.random(0.2)
		det = p.random(100)
		for (let j = 0; j <= rows; j++) {
			for (let i = 0; i <= cc; i++) {
				const x = i * ss
				const y = j * ss
				const s = p.noise(des + x * det, des + y * det) ** 2 * ss * 0.2
				p.fill(rcol())
				p.rect(x, y, s, s)
			}
		}

		for (const r of rects) {
			if (p.random(1) < 0.6) {
				p.noStroke()
				rcol()
				const c = rectRound(r.x, r.y, r.w, r.h)

				p.rectMode(p.CENTER)
				p.stroke(255, 20)
				gridRect(r.x + 10, r.y + 10, r.w - 10, r.h - 10, 20, p.random(2, 12), c)

				p.fill(rcol())
				p.rect(r.x + 2, r.y + 2, 2, 2)
				p.rect(r.x + r.w - 4, r.y + 2, 2, 2)
				p.rect(r.x + r.w - 4, r.y + r.h - 4, 2, 2)
				p.rect(r.x + 2, r.y + r.h - 4, 2, 2)

				// Pixel coordinates at pixel density 2, like Processing's set() here
				let x1 = p.floor(r.x + p.random(0.1, 0.9) * r.w) * 2
				let x2 = p.floor(r.x + p.random(x1 / 2 - r.x, 0.9 * r.w)) * 2
				let y1 = p.floor(r.y + p.random(0.1, 0.9) * r.h) * 2
				let y2 = p.floor(r.y + p.random(y1 / 2 - r.y, 0.9 * r.h)) * 2
				if (p.random(1) < 0.2) {
					x1 = p.floor(r.x) * 2
					x2 = p.floor(r.x + r.w) * 2
					y1 = p.floor(r.y) * 2
					y2 = p.floor(r.y + r.h) * 2
				}
				noiseBlock(x1, y1, x2, y2, p.random(0.01), p.random(100))
			}
		}

		for (let i = 0; i < 40; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.width * p.random(0.4)
			p.stroke(255, 2)
			arc2(x, y, s * 0.6, s, rcol(), 30, 0, 2)
			p.fill(rcol())
			p.ellipse(x, y, s * 0.04, s * 0.04)
		}
	}

	// Splits the canvas into grid-aligned rectangles
	const subdivide = (div: number, ss: number): Rect[] => {
		const rects: Rect[] = [{ x: 0, y: 0, w: p.width, h: p.height }]
		for (let i = 0; i < div; i++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			const iw = p.floor(r.w / ss)
			const ih = p.floor(r.h / ss)
			if (iw > 1 && ih > 1) {
				const nw = p.floor(p.random(1, iw - 1)) * ss
				const nh = p.floor(p.random(1, ih - 1)) * ss
				rects.push({ x: r.x, y: r.y, w: nw, h: nh })
				rects.push({ x: r.x + nw, y: r.y, w: r.w - nw, h: nh })
				rects.push({ x: r.x + nw, y: r.y + nh, w: r.w - nw, h: r.h - nh })
				rects.push({ x: r.x, y: r.y + nh, w: nw, h: r.h - nh })
				rects.splice(ind, 1)
			}
		}
		return rects
	}

	// Writes noise-driven palette colors pixel by pixel, in coordinates at pixel density 2
	const noiseBlock = (
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		det: number,
		des: number,
	): void => {
		const density = p.pixelDensity()
		const scale = density / 2
		const px0 = p.max(0, p.floor(x1 * scale))
		const py0 = p.max(0, p.floor(y1 * scale))
		const px1 = p.min(ctx.canvas.width, p.floor(x2 * scale))
		const py1 = p.min(ctx.canvas.height, p.floor(y2 * scale))
		if (px1 <= px0 || py1 <= py0) return
		const image = ctx.getImageData(px0, py0, px1 - px0, py1 - py0)
		const data = image.data
		const n = rgbColors.length
		for (let py = py0; py < py1; py++) {
			const yy = py / scale
			for (let px = px0; px < px1; px++) {
				const xx = px / scale
				const v = (p.noise(des + xx * det, des + yy * det) * n * 2) % n
				const c1 = rgbColors[p.floor(v) % n]
				const c2 = rgbColors[p.floor(v + 1) % n]
				const t = v % 1
				const index = ((py - py0) * image.width + (px - px0)) * 4
				data[index] = c1[0] + (c2[0] - c1[0]) * t
				data[index + 1] = c1[1] + (c2[1] - c1[1]) * t
				data[index + 2] = c1[2] + (c2[2] - c1[2]) * t
				data[index + 3] = 255
			}
		}
		ctx.putImageData(image, px0, py0)
	}

	const gridRect = (
		x: number,
		y: number,
		w: number,
		h: number,
		des: number,
		s: number,
		col: p5.Color,
	): void => {
		for (let j = 0; j < h; j += des) {
			for (let i = 0; i < w; i += des) {
				p.fill(col)
				if (p.random(1) < 0.01) p.fill(rcol())
				p.rect(x + i, y + j, s, s)
			}
		}
	}

	// Rectangle shaded from col1 at the top to col2 at the bottom; returns col1, the last fill
	const rectRound = (x: number, y: number, w: number, h: number): p5.Color => {
		const col1 = rcol()
		const col2 = p.lerpColor(col1, rcol(), p.random(0.4))
		const gradient = ctx.createLinearGradient(0, y, 0, y + h)
		gradient.addColorStop(0, col1.toString())
		gradient.addColorStop(1, col2.toString())
		ctx.fillStyle = gradient
		ctx.fillRect(x, y, w, h)
		return col1
	}

	// Ring between diameters s1 and s2, fading from alpha alp1 to alp2, outlined segment by segment
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: p5.Color,
		alp1: number,
		alp2: number,
		strokeAlpha: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const rgb = `${p.red(col)},${p.green(col)},${p.blue(col)}`
		const gradient = ctx.createRadialGradient(x, y, r1, x, y, r2)
		gradient.addColorStop(0, `rgba(${rgb},${alp1 / 255})`)
		gradient.addColorStop(1, `rgba(${rgb},${alp2 / 255})`)
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, r2, 0, p.TAU)
		ctx.arc(x, y, r1, p.TAU, 0, true)
		ctx.fill()

		const cc = p.max(2, p.floor(p.max(r1, r2) * p.PI))
		const da = p.TAU / cc
		ctx.strokeStyle = `rgba(255,255,255,${strokeAlpha / 255})`
		ctx.lineWidth = 1
		for (let i = 0; i < cc; i++) {
			const ang = da * i
			ctx.beginPath()
			ctx.moveTo(x + p.cos(ang) * r1, y + p.sin(ang) * r1)
			ctx.lineTo(x + p.cos(ang + da) * r1, y + p.sin(ang + da) * r1)
			ctx.lineTo(x + p.cos(ang + da) * r2, y + p.sin(ang + da) * r2)
			ctx.lineTo(x + p.cos(ang) * r2, y + p.sin(ang) * r2)
			ctx.closePath()
			ctx.stroke()
		}
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "ffttfftt2",
	})
}

new p5(sketch)
