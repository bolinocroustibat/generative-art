import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	getColorAt,
	type Rgb,
	rgba,
	SPACE,
	setSpaceTransform,
	toRgb,
} from "../../helpers/sansa.ts"

type Rect = { x: number; y: number; w: number; h: number }

const sketch = (p: p5) => {
	let seed: number
	let palette: Rgb[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		p.noLoop()
		ctx = p.drawingContext as CanvasRenderingContext2D
		palette = toRgb(p, await getColorPalette())
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): Rgb => palette[p.floor(p.random(palette.length))]
	const getColor = (v: number): Rgb => getColorAt(palette, v, 6)

	const ellipse = (x: number, y: number, w: number, h: number): void => {
		ctx.beginPath()
		ctx.ellipse(x, y, Math.abs(w) / 2, Math.abs(h) / 2, 0, 0, Math.PI * 2)
		ctx.fill()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		ctx.resetTransform()
		ctx.fillStyle = rgba(palette[0])
		ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
		setSpaceTransform(p, ctx)
		ctx.translate(SPACE * 0.5, SPACE * 0.5)

		// Split random squares into four quarters
		const rects: Rect[] = [{ x: 0, y: 0, w: SPACE - 20, h: SPACE - 20 }]
		const sub = p.floor(p.random(90, 120) * 3)
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(rects.length * p.random(1)))
			const r = rects[ind]
			const nw = r.w * 0.5
			const nh = r.h * 0.5
			if (nw < 5 || nh < 5) continue
			rects.push({ x: r.x - nw * 0.5, y: r.y - nh * 0.5, w: nw, h: nh })
			rects.push({ x: r.x + nw * 0.5, y: r.y - nh * 0.5, w: nw, h: nh })
			rects.push({ x: r.x + nw * 0.5, y: r.y + nh * 0.5, w: nw, h: nh })
			rects.push({ x: r.x - nw * 0.5, y: r.y + nh * 0.5, w: nw, h: nh })
			rects.splice(ind, 1)
		}

		const des = p.random(1000)
		const det = p.random(0.008, 0.014) * 0.4
		const desCol = p.random(1000)
		const detCol = p.random(0.004, 0.008) * 0.26
		const desH = p.random(1000)
		const detH = p.random(0.004, 0.008) * 0.6

		// Half of the squares, each with a disc of the next color
		ctx.fillStyle = rgba(rcol())
		for (const r of rects) {
			if (p.random(1) < 0.5) continue
			ctx.fillRect(r.x - r.w / 2, r.y - r.h / 2, r.w, r.h)
			ctx.fillStyle = rgba(rcol())
			ellipse(r.x, r.y, r.w * 0.5, r.h * 0.5)
		}

		// Skewed diamonds with a disc and a dot where the noise is low
		for (const r of rects) {
			const { x, y } = r
			let ww = r.w
			let hh = r.h
			const d = p.noise(des + x * det, des + y * det) - 0.5
			if (d >= 0) continue
			const col =
				p.noise(desCol + x * detCol, desCol + y * detCol) * palette.length * 3
			const dc = p.noise(desH + x * detH, desH + y * detH) * 10
			const i = 0

			ctx.fillStyle = rgba(getColor(col + i * dc))
			ctx.beginPath()
			ctx.moveTo(x - ww * d, y - hh * 0.5)
			ctx.lineTo(x + ww * 0.5, y - hh * d)
			ctx.lineTo(x + ww * d, y + hh * 0.5)
			ctx.lineTo(x - ww * 0.5, y + hh * d)
			ctx.closePath()
			ctx.fill()

			ww *= 0.5
			hh *= 0.5
			ctx.fillStyle = rgba(getColor(col + i * dc + 1))
			ellipse(x, y, ww, hh)
			ctx.fillStyle = rgba(getColor(col + i * dc + 2))
			ellipse(x, y, ww * 0.2, hh * 0.2)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "rectis",
	})
}

new p5(sketch)
