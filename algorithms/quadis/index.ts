import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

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

	type Rect = { x: number; y: number; w: number; h: number }

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)

		const rects: Rect[] = [{ x: 0, y: 0, w: p.width, h: p.height }]

		// Noise settings of the unused per-vertex coloring, kept for the random sequence
		p.random(1000)
		p.random(1)

		const sub = p.floor(p.random(300 * p.random(1)))
		const scl = p.random(0.2, 0.5)
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(rects.length * p.random(1)))
			const r = rects[ind]

			const nw = r.w * scl
			const nh = r.h * scl
			const dw = r.w - nw
			const dh = r.h - nh
			const nx = r.x + dw * 0.5
			const ny = r.y + dh * 0.5

			let dx1: number
			let dx2: number
			let dy1: number
			let dy2: number
			if (p.random(1) < 0.5) {
				dx1 = 0
				dx2 = -dw * 0.5
				dy1 = -dh * 0.5
				dy2 = 0
			} else {
				dx1 = -dw * 0.5
				dx2 = 0
				dy1 = 0
				dy2 = -dh * 0.5
			}

			// A frame of four rectangles around a smaller centered one
			rects.push({ x: r.x, y: ny + dy1, w: dw * 0.5, h: nh + dh * 0.5 })
			rects.push({
				x: r.x + r.w - dw * 0.5,
				y: ny + dy2,
				w: dw * 0.5,
				h: nh + dh * 0.5,
			})
			rects.push({ x: nx + dx1, y: r.y, w: nw + dw * 0.5, h: dh * 0.5 })
			rects.push({
				x: nx + dx2,
				y: r.y + r.h - dh * 0.5,
				w: nw + dw * 0.5,
				h: dh * 0.5,
			})
			rects.push({ x: nx, y: ny, w: nw, h: nh })
			rects.splice(ind, 1)
		}

		p.noStroke()
		for (const r of rects) {
			p.fill(getColor(p.random(colors.length)))
			p.rect(r.x, r.y, r.w, r.h)
		}
	}

	const getColor = (value: number): p5.Color => {
		const n = colors.length
		const v = Math.abs(value) % n
		const c1 = p.color(colors[p.floor(v % n)])
		const c2 = p.color(colors[p.floor((v + 1) % n)])
		return p.lerpColor(c1, c2, v % 1)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "quadis",
	})
}

new p5(sketch)
