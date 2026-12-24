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

	// Processing's random(low, high) returns low without drawing when low >= high
	const random = (low: number, high: number): number =>
		low >= high ? low : p.random(low, high)

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(0)

		// The Processing sketch was 3250 x 3250 with a 20 px grid and 3 px stripes
		const unit = p.min(p.width, p.height) / 3250
		const sep = 20 * unit
		const ss = 3 * unit
		const cw = p.floor(p.width / sep)
		const ch = p.floor(p.height / sep)

		p.noStroke()
		p.fill(220, 40)
		for (let j = 0; j <= ch; j++) {
			for (let i = 0; i <= cw; i++) {
				p.rect(i * sep - unit, j * sep - unit, 2 * unit, 2 * unit)
			}
		}

		// Random guillotine subdivision of the grid
		const rects: Rect[] = [{ x: 1, y: 1, w: cw - 2, h: ch - 2 }]
		const sub = p.floor(p.random(400))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			const hor = p.random(1) < 0.5
			if (hor && r.w >= 2) {
				const nw = p.floor(random(1, r.w - 1))
				rects.push({ x: r.x, y: r.y, w: nw, h: r.h })
				rects.push({ x: r.x + nw, y: r.y, w: r.w - nw, h: r.h })
				rects.splice(ind, 1)
			}
			if (!hor && r.h >= 2) {
				const nh = p.floor(random(1, r.h - 1))
				rects.push({ x: r.x, y: r.y, w: r.w, h: nh })
				rects.push({ x: r.x, y: r.y + nh, w: r.w, h: r.h - nh })
				rects.splice(ind, 1)
			}
		}

		// Concentric stripes, black and one color
		for (const r of rects) {
			const col = rcol()
			const steps = (p.min(r.w, r.h) * sep * 0.5 + unit) / ss
			for (let j = 0; j < steps; j++) {
				if (j % 2 === 0) p.fill(0)
				else p.fill(col)
				p.rect(
					r.x * sep + ss * j,
					r.y * sep + ss * j,
					r.w * sep - ss * 2 * j,
					r.h * sep - ss * 2 * j,
				)
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "poop",
	})
}

new p5(sketch)
