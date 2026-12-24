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

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]
	const blackOrWhite = (): number => (p.random(1) < 0.5 ? 0 : 255)

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.resetMatrix()
		p.background(255)
		p.stroke(0)
		p.strokeWeight(1)

		// Drawn in a 960 px space (along the short side), scaled to the canvas
		const unit = p.min(p.width, p.height) / 960
		p.scale(unit)
		p.strokeWeight(1 / unit)
		const width = p.width / unit
		const height = p.height / unit

		const rects: Rect[] = [{ x: 10, y: 10, w: width - 20, h: height - 20 }]

		for (let i = 0; i < 50; i++) {
			const ss = p.pow(2, p.floor(p.random(1, 9)))
			let xx = p.random(width)
			let yy = p.random(height)
			xx -= xx % ss
			yy -= yy % ss
			p.fill(blackOrWhite())
			p.rect(xx, yy, ss, ss)
		}

		for (let i = 0; i < 50; i++) {
			const ind = p.floor(p.random(rects.length * p.random(1)))
			const r = rects[ind]
			const nw = r.w * p.random(0.2, 0.8)
			const nh = r.h * p.random(0.2, 0.8)
			rects.push({ x: r.x, y: r.y, w: nw, h: nh })
			rects.push({ x: r.x + nw, y: r.y, w: r.w - nw, h: nh })
			rects.push({ x: r.x + nw, y: r.y + nh, w: r.w - nw, h: r.h - nh })
			rects.push({ x: r.x, y: r.y + nh, w: nw, h: r.h - nh })
			rects.splice(ind, 1)
		}

		for (const r of rects) {
			if (p.random(1) < 0.3) {
				p.fill(blackOrWhite())
				const ss = p.min(r.w, r.h) * 0.1
				p.rect(r.x + r.w * 0.5 - ss * 0.5, r.y + r.h * 0.5 - ss * 0.5, ss, ss)
				p.fill(0)
				p.rect(r.x + r.w * 0.5 - 1, r.y + r.h * 0.5 - 1, 2, 2)
				continue
			}
			rcol()
			p.fill(blackOrWhite())
			p.rect(r.x + 1, r.y + 1, r.w - 2, r.h - 2)
			rcol()

			p.fill(0)
			p.rect(r.x + 1, r.y + 1, r.w - 2, r.h * 0.16 - 2)
			let hh = r.h * p.random(0.01, 0.014)
			if (r.x % (r.w * 2) < r.w)
				p.rect(r.x + 1, r.y + 1 + r.h * 0.19, r.w - 2, hh)

			p.fill(blackOrWhite())
			const h2 = p.random(r.h * (1 - 0.28))
			p.rect(r.x + 1, r.y + 1 + r.h * 0.19 + hh, r.w - 2, h2)

			p.fill(255)
			hh = r.h * 0.28
			p.rect(r.x + 1, r.y + r.h - hh, r.w - 2, hh - 2)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "planas",
	})
}

new p5(sketch)
