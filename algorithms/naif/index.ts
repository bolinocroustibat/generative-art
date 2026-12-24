import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rect = { x: number; y: number; w: number; h: number }

// Squares split in four again and again, each holding quarter circles
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(9999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(rcol())

		// The original was one square canvas; here a row of squares the canvas's height
		// tall (clipped at the edge) keeps the quarter circles round
		const side = p.min(p.width, p.height)
		const rects: Rect[] = []
		for (let y = 0; y < p.height; y += side) {
			for (let x = 0; x < p.width; x += side) {
				rects.push({ x, y, w: side, h: side })
			}
		}
		const scale = rects.length

		const sub = p.floor(p.random(500) * p.random(1) * p.random(1) * scale)
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(rects.length * p.random(1)))
			const r = rects[ind]
			const nw = r.w * 0.5
			const nh = r.h * 0.5
			rects.push({ x: r.x, y: r.y, w: nw, h: nh })
			rects.push({ x: r.x + nw, y: r.y, w: r.w - nw, h: nh })
			rects.push({ x: r.x + nw, y: r.y + nh, w: r.w - nw, h: r.h - nh })
			rects.push({ x: r.x, y: r.y + nh, w: nw, h: r.h - nh })
			rects.splice(ind, 1)
		}

		p.noStroke()
		for (const r of rects) {
			const back = rcol()
			let col = rcol()
			// Guard: a one-color palette would loop forever
			for (let tries = 0; col === back && tries < 100; tries++) col = rcol()

			if (p.random(1) < 0.8) {
				p.fill(back)
				p.rect(r.x, r.y, r.w, r.h)
			}
			if (p.random(1) < 0.8) {
				p.fill(col)
				if (p.random(1) < 0.1) {
					for (let dir = 0; dir < 4; dir++) cuarto(r, dir, 1)
				} else {
					const mul = p.random(1) < 0.5 ? 1 : 2
					cuarto(r, p.floor(p.random(4)), mul)
				}
			}
		}
	}

	// A quarter circle from one corner of the rect, optionally twice as big
	const cuarto = (r: Rect, direction: number, mul: number): void => {
		const { x, y, w, h } = r
		const dir = direction % 4
		if (dir === 0) p.arc(x, y, w * mul, h * mul, 0, p.HALF_PI)
		if (dir === 1) p.arc(x + w, y, w * mul, h * mul, p.HALF_PI, p.PI)
		if (dir === 2) p.arc(x + w, y + h, w * mul, h * mul, p.PI, p.PI * 1.5)
		if (dir === 3) p.arc(x, y + h, w * mul, h * mul, p.PI * 1.5, p.TWO_PI)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(9999999))
			generate()
		},
		algorithmName: "naif",
	})
}

new p5(sketch)
