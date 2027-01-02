import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rect = { x: number; y: number; w: number; h: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(240)

		const rects: Rect[] = [{ x: 0, y: 0, w: p.width, h: p.height }]
		const sub = p.floor(p.random(10, 30) * 0.8)
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			if (r.w < 4) continue
			const div = p.random(0.25, 0.75)
			const w1 = r.w * div
			const w2 = r.w * (1 - div)
			rects.push({ x: r.x, y: r.y, w: w1, h: r.h })
			rects.push({ x: r.x + w1, y: r.y, w: w2, h: r.h })
			rects.splice(ind, 1)
		}

		for (let i = 0; i < rects.length; i++) {
			const r = rects[i]
			// Set on the context: p5 skips a fill() equal to its last one, and the gradients below
			// are set on the context behind its back
			ctx.fillStyle = rcol()
			ctx.fillRect(r.x, r.y, r.w, r.h)
			let alp1 = p.random(50)
			let alp2 = 0
			if (i % 2 === 0) {
				alp2 = alp1
				alp1 = 0
			}
			// Horizontal shade from the left edge to the right edge
			const gradient = ctx.createLinearGradient(r.x, 0, r.x + r.w, 0)
			gradient.addColorStop(0, `rgba(0, 0, 0, ${alp1 / 255})`)
			gradient.addColorStop(1, `rgba(0, 0, 0, ${alp2 / 255})`)
			ctx.fillStyle = gradient
			ctx.fillRect(r.x, r.y, r.w, r.h)

			p.random(5, 20)
			const dd = r.w * p.random(0.2, 0.3)
			const cc = p.height / r.w + 2
			let dy = dd * p.random(0.2) * 3 * p.random(0.6, 1)
			if (i % 2 === 0) dy *= -1
			for (let j = p.random(-2, -1); j < cc; j++) {
				if (p.random(1) < 0.2) continue
				const top = rcol()
				const bottom = p.random(1) < 0.2 ? rcol() : top
				const y1 = r.y + r.w * j + dd * 0.5
				const y2 = r.y + r.w * (j + 1) - dd * 0.5
				const gradient2 = ctx.createLinearGradient(0, y1, 0, y2)
				gradient2.addColorStop(0, top)
				gradient2.addColorStop(1, bottom)
				ctx.fillStyle = gradient2
				ctx.beginPath()
				ctx.moveTo(r.x + dd, y1 + dy)
				ctx.lineTo(r.x + r.w - dd, y1 - dy)
				ctx.lineTo(r.x + r.w - dd, y2 - dy)
				ctx.lineTo(r.x + dd, y2 + dy)
				ctx.closePath()
				ctx.fill()
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "laditos",
	})
}

new p5(sketch)
