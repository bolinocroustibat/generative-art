import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 1920 x 960; the canvas height is 960 units
const DESIGN_HEIGHT = 960
const STEP = 10

type Rect = { x: number; y: number; w: number; h: number }

// Layered grids: fine lines, dotted squares, noisy patches and hatched rects
const sketch = (p: p5) => {
	let seed: number

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(40)

		const unit = p.height / DESIGN_HEIGHT
		const W = p.width / unit
		const H = DESIGN_HEIGHT
		const step = STEP

		p.push()
		p.scale(unit)
		p.strokeWeight(1 / unit)

		p.stroke(0, 20)
		grid(0, 0, W, H, step)
		grid(0, 0, W, H, step * 2)
		grid(0, 0, W, H, step * 4)

		p.noStroke()
		p.fill(255, 50)
		gridRect(
			0,
			0,
			W,
			H,
			step * 2 ** p.floor(p.random(0, 4)),
			p.random(0.05, 0.1),
		)

		p.noStroke()
		for (let i = 0; i < 40; i++) {
			let x = p.floor(p.random(W + step))
			let y = p.floor(p.random(H + step))
			const s = step * p.floor(p.random(1, 4))
			const w = p.floor(p.random(4, (W / s) * p.random(0.5, 1)))
			const h = p.floor(p.random(4, (H / s) * p.random(0.5, 1)))
			x -= p.floor(w / 2) * s
			y -= p.floor(h / 2) * s
			x -= x % s
			y -= y % s
			gridNoise(x, y, w * s, h * s, s)
		}

		// Two halves split in two, again and again, each hatched with diagonals
		const rects: Rect[] = [
			{ x: 0, y: 0, w: W / 2, h: H },
			{ x: W / 2, y: 0, w: W / 2, h: H },
		]
		for (let i = 0; i < 100; i++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			let rnd = p.random(1)
			if (r.w <= step || r.h <= step) continue
			if (r.w <= step) rnd = 1
			if (r.h <= step) rnd = 0
			if (rnd < 0.5) {
				rects.push({ x: r.x, y: r.y, w: r.w / 2, h: r.h })
				rects.push({ x: r.x + r.w / 2, y: r.y, w: r.w / 2, h: r.h })
			} else {
				rects.push({ x: r.x, y: r.y, w: r.w, h: r.h / 2 })
				rects.push({ x: r.x, y: r.y + r.h / 2, w: r.w, h: r.h / 2 })
			}
			rects.splice(ind, 1)
		}

		for (const r of rects) {
			const s = step * 2 ** p.floor(p.random(0, 4))
			p.stroke(255, p.random(40, 120))
			gridDiag(r.x, r.y, r.w, r.h, s, p.floor(p.random(2)))
		}
		p.pop()

		noisee(p.floor(p.random(5)))
	}

	const grid = (
		x: number,
		y: number,
		width: number,
		height: number,
		stp: number,
	): void => {
		const w = width - (width % stp)
		const h = height - (height % stp)
		for (let i = x; i <= x + w; i += stp) p.line(i, y, i, y + h)
		for (let j = y; j <= y + h; j += stp) p.line(x, j, x + w, j)
	}

	const gridRect = (
		x0: number,
		y0: number,
		width: number,
		height: number,
		stp: number,
		s: number,
	): void => {
		const w = width - (width % stp)
		const h = height - (height % stp)
		const ss = stp * s
		const x = x0 - (stp + ss) * 0.5
		const y = y0 - (stp + ss) * 0.5
		for (let j = y; j <= y + h + 1; j += stp) {
			for (let i = x; i <= x + w + 1; i += stp) p.rect(i, j, ss, ss)
		}
	}

	const gridNoise = (
		x: number,
		y: number,
		width: number,
		height: number,
		stp: number,
	): void => {
		const w = width - (width % stp)
		const h = height - (height % stp)
		for (let j = y; j <= y + h; j += stp) {
			for (let i = x; i <= x + w; i += stp) {
				p.fill(p.random(256), 5)
				p.rect(i, j, stp, stp)
			}
		}
	}

	// Parallel 45-degree lines clipped to the rect, leaning left (0) or right (1)
	const gridDiag = (
		x: number,
		y: number,
		width: number,
		height: number,
		stp: number,
		dir: number,
	): void => {
		const w = width - (width % stp)
		const h = height - (height % stp)
		let xx = x
		let mx = x + w
		if (dir === 0) xx -= h
		else mx += h
		for (let i = xx; i <= mx; i += stp) {
			let x1 = i
			let y1 = y
			let x2 = i + (dir === 0 ? h : -h)
			let y2 = y + h
			if (dir === 1) {
				if (x1 > x + w) {
					const des = x1 - (x + w)
					x1 -= des
					y1 += des
				}
				if (x2 < x) {
					const des = x2 - x
					x2 -= des
					y2 += des
				}
			} else {
				if (x2 > x + w) {
					const des = x2 - (x + w)
					x2 -= des
					y2 -= des
				}
				if (x1 < x) {
					const des = x1 - x
					x1 -= des
					y1 -= des
				}
			}
			p.line(x1, y1, x2, y2)
		}
	}

	// Adds a little grain to every pixel
	const noisee = (n: number): void => {
		if (n === 0) return
		p.loadPixels()
		const px = p.pixels
		for (let i = 0; i < px.length; i += 4) {
			const b = p.random(-n, n)
			px[i] += b
			px[i + 1] += b
			px[i + 2] += b
		}
		p.updatePixels()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "noisegrids",
	})
}

new p5(sketch)
