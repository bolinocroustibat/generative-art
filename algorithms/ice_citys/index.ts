import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rect = { x: number; y: number; w: number; h: number }

// The original only uses grays (its palette is declared but never used)
const sketch = (p: p5) => {
	let seed: number
	// Processing sketch was 960 px tall
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.smooth()
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.background(0)
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.height / 960

		const fov = p.PI / p.random(1.01, 1.8)
		const cameraZ = p.height / 2 / p.tan(fov / 2)
		p.perspective(fov, p.width / p.height, cameraZ / 100, cameraZ * 1000)

		p.push()
		p.translate(0, 0, p.random(300, 800) * unit)
		p.rotateX(p.random(-p.HALF_PI * 0.4, p.HALF_PI * 0.4))
		p.rotateY(p.random(-p.HALF_PI * 0.4, p.HALF_PI * 0.4))

		const size = 2000 * unit
		p.strokeWeight(1)
		p.stroke(130)
		p.fill(80)
		p.box(size, size, 5 * unit)

		// 8 x 8 city blocks on the plate
		const sub = 8
		const ss = size / sub
		const dx = size * 0.5 - ss * 0.5
		const dy = size * 0.5 - ss * 0.5
		for (let j = 0; j < sub; j++) {
			for (let i = 0; i < sub; i++) {
				p.push()
				p.translate(i * ss - dx, j * ss - dy, 3 * unit)
				p.box(ss * 0.95, ss * 0.95, unit)
				manzana(ss * 0.9)
				p.pop()
			}
		}
		p.pop()
	}

	// A block split into lots, one building per lot
	const manzana = (s: number): void => {
		const pp = p.floor(p.random(1, p.random(1, p.random(10, 50))))

		const rects: Rect[] = [{ x: 0, y: 0, w: s, h: s }]
		const sub = p.floor(p.random(1, 8))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			const mw = p.random(0.3, 0.7)
			const mh = p.random(0.3, 0.7)
			const w = r.w * 0.5
			const h = r.h * 0.5
			const w1 = r.w * mw
			const h1 = r.h * mh
			const w2 = r.w * (1 - mw)
			const h2 = r.h * (1 - mh)
			rects.push({ x: r.x - w + w1 * 0.5, y: r.y - h + h1 * 0.5, w: w1, h: h1 })
			rects.push({ x: r.x + w - w2 * 0.5, y: r.y - h + h1 * 0.5, w: w2, h: h1 })
			rects.push({ x: r.x + w - w2 * 0.5, y: r.y + h - h2 * 0.5, w: w2, h: h2 })
			rects.push({ x: r.x - w + w1 * 0.5, y: r.y + h - h2 * 0.5, w: w1, h: h2 })
			rects.splice(ind, 1)
		}

		for (const r of rects) {
			p.push()
			p.translate(r.x, r.y)
			edi(r.w, r.h, s * p.random(pp * 0.1, pp * 0.12), pp)
			p.pop()
		}
	}

	// Building: stacked floor slabs, a core, and a grid of fins
	const edi = (w: number, h: number, d: number, pis: number): void => {
		const dd = d / pis

		p.fill(0)
		for (let i = 0; i < pis; i++) {
			p.translate(0, 0, dd)
			p.box(w, h, dd * 0.12)
		}

		p.translate(0, 0, -d * 0.5)
		const cw0 = w * p.random(0.94, 1)
		const ch0 = h * p.random(0.94, 1)
		p.box(cw0, ch0, d)

		const fin = d - 4 * unit
		const cw = p.floor(p.random(2, 10))
		const ww = w / cw
		for (let i = 0; i < cw; i++) {
			p.push()
			p.translate((i - cw * 0.5 + 0.5) * ww, 0, 0)
			p.box(ww * 0.1, h * 0.99, fin)
			p.pop()
		}

		const ch = p.floor(p.random(2, 10))
		const hh = h / ch
		for (let i = 0; i < ch; i++) {
			p.push()
			p.translate(0, (i - ch * 0.5 + 0.5) * hh, 0)
			p.box(w * 0.99, hh * 0.1, fin)
			p.pop()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "ice_citys",
	})
}

new p5(sketch)
