import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Ninety boxes split into grids of cells; each cell center is joined by a hairline to its
// nearest neighbor above, then the box is dusted with additive glowing points.
// Drawn in a space 960 units tall, scaled to the canvas.

type Rgb = [number, number, number]
type Rect = { x: number; y: number; w: number; h: number }

const TREES = 90
// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 60

const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let unit = 1
	let pd = 2
	let vw = 960
	const vh = 960
	let tree = 0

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

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.height / vh
		pd = p.pixelDensity()
		vw = p.width / unit
		p.background(20)
		tree = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	p.draw = (): void => {
		if (tree >= TREES) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		const start = performance.now()
		while (tree < TREES && performance.now() - start < FRAME_BUDGET) {
			arbol(
				p.random(vw),
				p.random(vh),
				vh * p.random(0.6) * 0.5,
				vh * p.random(1) * p.random(0.6, 1) * 0.6,
			)
			tree++
		}
	}

	const arbol = (x: number, y: number, w: number, h: number): void => {
		const rects: Rect[] = [{ x: x - w * 0.5, y: y - h * 0.5, w, h }]
		for (let k = 0; k < 30; k++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			const sub = p.floor(p.random(2, p.random(2, 6)))
			const ww = r.w / sub
			const hh = r.h / sub
			if (ww < w * 0.05 || hh < h * 0.05) continue
			for (let j = 0; j < sub; j++) {
				for (let i = 0; i < sub; i++) {
					rects.push({ x: r.x + ww * i, y: r.y + hh * j, w: ww, h: hh })
				}
			}
			rects.splice(ind, 1)
		}

		ctx.setTransform(unit * pd, 0, 0, unit * pd, 0, 0)
		const bas = rgbColors[p.floor(p.random(rgbColors.length))]
		ctx.fillStyle = `rgba(${bas[0]},${bas[1]},${bas[2]},${120 / 255})`
		for (let i = 0; i < rects.length; i++) {
			const x1 = rects[i].x + rects[i].w * 0.5
			const y1 = rects[i].y + rects[i].h * 0.5
			let x2 = x1
			let y2 = y1
			let dis = vw
			for (let j = 0; j < rects.length; j++) {
				if (i === j) continue
				const nx2 = rects[j].x + rects[j].w * 0.5
				const ny2 = rects[j].y + rects[j].h * 0.5
				if (Math.atan2(y1 - ny2, x1 - nx2) < 0) {
					const ndis = Math.hypot(x1 - nx2, y1 - ny2)
					if (dis > ndis) {
						x2 = nx2
						y2 = ny2
						dis = ndis
					}
				}
			}
			lineStr(x1, y1, x2, y2, w * 0.001, h * 0.001)
		}

		// Additive points, added straight into the pixels under the box
		const det = p.random(0.1) * p.random(1) * p.random(0.5, 1)
		const col = p.random(rgbColors.length)
		const scale = unit * pd
		const bx = Math.max(0, Math.floor((x - w * 0.5) * scale) - 3)
		const by = Math.max(0, Math.floor((y - h * 0.5) * scale) - 3)
		const bx2 = Math.min(ctx.canvas.width, Math.ceil((x + w * 0.5) * scale) + 3)
		const by2 = Math.min(
			ctx.canvas.height,
			Math.ceil((y + h * 0.5) * scale) + 3,
		)
		const bw = bx2 - bx
		const bh = by2 - by
		const count = w * h * 5.8
		if (bw <= 0 || bh <= 0) {
			// Off-canvas box: keep the random sequence in step
			for (let k = 0; k < count; k++) {
				p.random(-0.5, 0.5)
				p.random(-0.5, 0.5)
				p.random(1)
				p.random(1)
				p.random(p.random(100), 100)
			}
			return
		}
		const image = ctx.getImageData(bx, by, bw, bh)
		const data = image.data
		const light = new Float32Array(bw * bh * 3)
		for (let k = 0; k < count; k++) {
			const xx = x + w * p.random(-0.5, 0.5)
			const yy = y + h * p.random(-0.5, 0.5)
			const ss = p.noise(xx * det, yy * det) ** 2 * 2.8
			const c = getColor(col + p.random(1) * p.random(1) + ss * 0.6)
			const bright = Math.sqrt(ss * 0.1)
			const alpha = p.random(p.random(100), 100) / 255
			const d = ss * scale
			const side = Math.max(1, Math.round(d))
			const f = bright * alpha * Math.min(1, (d * d * 0.785) / (side * side))
			const x0 = Math.round(xx * scale - side * 0.5) - bx
			const y0 = Math.round(yy * scale - side * 0.5) - by
			for (let j = 0; j < side; j++) {
				const py = y0 + j
				if (py < 0 || py >= bh) continue
				for (let i = 0; i < side; i++) {
					const px = x0 + i
					if (px < 0 || px >= bw) continue
					const o = (py * bw + px) * 3
					light[o] += c[0] * f
					light[o + 1] += c[1] * f
					light[o + 2] += c[2] * f
				}
			}
		}
		for (let i = 0; i < bw * bh; i++) {
			data[i * 4] += light[i * 3]
			data[i * 4 + 1] += light[i * 3 + 1]
			data[i * 4 + 2] += light[i * 3 + 2]
		}
		ctx.putImageData(image, bx, by)
	}

	const lineStr = (
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		str1: number,
		str2: number,
	): void => {
		const ang = Math.atan2(y1 - y2, x1 - x2) + Math.PI / 2
		const c = Math.cos(ang)
		const s = Math.sin(ang)
		ctx.beginPath()
		ctx.moveTo(x1 + c * str1, y1 + s * str1)
		ctx.lineTo(x1 - c * str1, y1 - s * str1)
		ctx.lineTo(x2 - c * str2, y2 - s * str2)
		ctx.lineTo(x2 + c * str2, y2 + s * str2)
		ctx.closePath()
		ctx.fill()
	}

	const getColor = (value: number): Rgb => {
		const n = rgbColors.length
		const v = Math.abs(value) % n
		const c1 = rgbColors[Math.floor(v) % n]
		const c2 = rgbColors[Math.floor(v + 1) % n]
		const t = (v % 1) ** 0.6
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "arbolbox",
	})
}

new p5(sketch)
