import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Two layers of quadtree mosaic tiles colored by noise.
// Drawn in a space whose short side is 960, scaled to the canvas.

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

	const getColor = (value: number): p5.Color => {
		const v = Math.abs(value) % colors.length
		const c1 = p.color(colors[p.floor(v) % colors.length])
		const c2 = p.color(colors[p.floor(v + 1) % colors.length])
		return p.lerpColor(c1, c2, (v % 1) ** 0.5)
	}

	const subdivide = (W: number, H: number, sub: number): Rect[] => {
		const rects: Rect[] = [{ x: 10, y: 10, w: W - 20, h: H - 20 }]
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(
				p.random(rects.length * 0.2, rects.length * p.random(1)) * 0.1,
			)
			const r = rects[ind]
			const mw = r.w * 0.5
			const mh = r.h * 0.5
			rects.push({ x: r.x, y: r.y, w: mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y, w: mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y + mh, w: mw, h: mh })
			rects.push({ x: r.x, y: r.y + mh, w: mw, h: mh })
			rects.splice(ind, 1)
		}
		return rects
	}

	const paint = (rects: Rect[], alphaScale: number): void => {
		const detCol = p.random(0.002, 0.003)
		p.noStroke()
		for (const r of rects) {
			const c = getColor(
				p.noise(r.x * detCol, r.y * detCol) * colors.length * 2,
			)
			c.setAlpha(
				p.random(255 * p.random(1), 255) * p.random(0.5, 1) * alphaScale,
			)
			p.fill(c)
			p.rect(r.x + 1, r.y + 1, r.w - 2, r.h - 2)
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.push()
		p.background(240)
		const k = p.min(p.width, p.height) / 960
		const W = p.width / k
		const H = p.height / k
		p.scale(k)
		paint(subdivide(W, H, 120), 1)
		paint(subdivide(W, H, 20), 0.5)
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "moisai",
	})
}

new p5(sketch)
