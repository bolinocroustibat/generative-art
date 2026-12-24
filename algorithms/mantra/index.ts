import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, stretched to the canvas
const SIZE = 960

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

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	// Nested grid of tiles, each holding a smaller grid
	const grid = (
		x: number,
		y: number,
		w: number,
		h: number,
		cw: number,
		ch: number,
		cw2: number,
		ch2: number,
	): void => {
		const ww = w / cw
		const hh = h / ch
		const bb = Math.min(ww, hh) * 0.1
		for (let j = 0; j < ch; j++) {
			for (let i = 0; i < cw; i++) {
				const xx = x + i * ww
				const yy = y + j * hh
				p.fill(rcol())
				p.rect(bb + xx, bb + yy, ww - bb * 2, hh - bb * 2)
				const ww2 = ww / cw2
				const hh2 = hh / ch2
				const bb2 = Math.min(ww2, hh2) * 0.1
				for (let jj = 0; jj < ch2; jj++) {
					for (let ii = 0; ii < cw2; ii++) {
						p.fill(rcol())
						p.rect(
							bb + bb2 + xx + ww2 * ii,
							bb + bb2 + yy + hh2 * jj,
							ww2 - bb * 2 - bb2 * 2,
							hh2 - bb * 2 - bb2 * 2,
						)
					}
				}
			}
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.resetMatrix()
		p.background(250)
		p.scale(p.width / SIZE, p.height / SIZE)

		const rects: Rect[] = []
		const bb = 20
		rects.push({ x: bb, y: bb, w: SIZE - bb * 2, h: SIZE - bb * 2 })

		// Vertical then horizontal splits; parents stay in the list
		let sub = Math.trunc(p.random(20))
		for (let i = 0; i < sub; i++) {
			const r = rects[Math.trunc(p.random(rects.length))]
			const w = r.w * p.random(0.4, 0.6)
			rects.push({ x: r.x, y: r.y, w, h: r.h })
			rects.push({ x: r.x + w, y: r.y, w: r.w - w, h: r.h })
		}
		sub = Math.trunc(p.random(60))
		for (let i = 0; i < sub; i++) {
			const r = rects[Math.trunc(p.random(rects.length))]
			const h = r.h * p.random(0.4, 0.6)
			if (p.random(1) < 0.4) rects.push({ x: r.x, y: r.y, w: r.w, h })
			if (p.random(1) < 0.4)
				rects.push({ x: r.x, y: r.y + h, w: r.w, h: r.h - h })
		}

		p.noStroke()
		for (const r of rects) {
			const shadow = rcol()
			shadow.setAlpha(p.random(255))
			p.fill(shadow)
			const des = p.random(Math.min(r.w, r.h))
			const dx = Math.trunc(p.random(-2, 2)) * des
			const dy = Math.trunc(p.random(-2, 2)) * des
			p.rect(r.x + dx, r.y + dy, r.w, r.h)
			p.fill(rcol())
			p.rect(r.x, r.y, r.w, r.h)
			const cw = Math.trunc(p.random(2, 8))
			const ch = Math.trunc(p.random(2, 8))
			const cw2 = Math.trunc(p.random(1, p.random(2, 8)))
			const ch2 = Math.trunc(p.random(1, p.random(2, 8)))
			grid(r.x, r.y, r.w, r.h, cw, ch, cw2, ch2)
			if (p.random(1) < 0.1) {
				p.fill(rcol())
				p.rect(r.x, r.y, 1, r.h)
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "mantra",
	})
}

new p5(sketch)
