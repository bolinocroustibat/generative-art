import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rect = { x: number; y: number; w: number; h: number }
type Rgb = [number, number, number]

const ALGORITHM_NAME = "noisub/noisub004"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// WEBGL for the per-vertex colors of gradients and shadows
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)

		p.push()
		// Keep the Processing origin at the top-left
		p.translate(-p.width / 2, -p.height / 2)
		p.background(252)
		p.noiseDetail(2, 0.45)

		// The Processing sketch was 960 x 960
		const unit = p.min(p.width, p.height) / 960

		const desSize = p.random(1000)
		const detSize = (p.random(0.004, 0.006) * 0.8) / unit

		const desDir = p.random(1000)
		const detDir = (p.random(0.004, 0.006) * 0.6) / unit

		const rects: Rect[] = []

		// 5 square cells across the short side, tiled over the whole canvas
		const cc = 5
		const ss = p.min(p.width, p.height) / cc
		const cols = p.ceil(p.width / ss)
		const rows = p.ceil(p.height / ss)
		const ox = (p.width - cols * ss) / 2
		const oy = (p.height - rows * ss) / 2
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				rects.push({ x: ox + i * ss, y: oy + j * ss, w: ss, h: ss })
			}
		}

		// Split cells while they are larger than a noise-driven minimum size
		const sub = 1000000
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]

			const noi = p.noise(
				desSize + (r.x + r.w * 0.5) * detSize,
				desSize + (r.y + r.h * 0.5) * detSize,
			)
			const min = p.map(noi, 0, 1, 2 * unit, ss * 0.5)

			const mw = r.w * 0.5
			const mh = r.w * 0.5
			if (mw < min || mh < min) continue
			// Remove the parent (swap with the last cell, order does not matter)
			rects[ind] = rects[rects.length - 1]
			rects.pop()
			rects.push({ x: r.x, y: r.y, w: mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y, w: mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y + mh, w: mw, h: mh })
			rects.push({ x: r.x, y: r.y + mh, w: mw, h: mh })
		}

		p.noStroke()
		for (const r of rects) {
			const base = rcol()
			const type = p.floor(p.random(3))
			if (type === 0) {
				p.fill(base[0], base[1], base[2])
				p.rect(r.x, r.y, r.w, r.h)
			}
			if (type === 1) {
				// Vertical gradient
				const c1 = rcol()
				const c2 = rcol()
				quad(
					[r.x, r.y, r.x + r.w, r.y],
					[r.x + r.w, r.y + r.h, r.x, r.y + r.h],
					[...c1, 255],
					[...c2, 255],
				)
			}
			if (type === 2) {
				// Horizontal gradient
				const c1 = rcol()
				const c2 = rcol()
				quad(
					[r.x, r.y + r.h, r.x, r.y],
					[r.x + r.w, r.y, r.x + r.w, r.y + r.h],
					[...c1, 255],
					[...c2, 255],
				)
			}

			const alp = p.random(60, 80)
			p.random(4)
			const shw = p.floor(
				p.noise(
					desDir + (r.x + r.w * 0.5) * detDir,
					desDir + (r.y + r.h * 0.5) * detDir,
				) * 4,
			)
			shadow(r, shw, [0, 0, 0], alp)
		}
		p.pop()
	}

	// Quad whose first two vertices take c1 and last two take c2
	const quad = (
		a: [number, number, number, number],
		b: [number, number, number, number],
		c1: [number, number, number, number],
		c2: [number, number, number, number],
	): void => {
		p.beginShape(p.QUADS)
		p.fill(c1[0], c1[1], c1[2], c1[3])
		p.vertex(a[0], a[1])
		p.vertex(a[2], a[3])
		p.fill(c2[0], c2[1], c2[2], c2[3])
		p.vertex(b[0], b[1])
		p.vertex(b[2], b[3])
		p.endShape()
	}

	// Two bands that fade from one or two edges toward the inside of the cell
	const shadow = (r: Rect, dir: number, col: Rgb, alp: number): void => {
		const { x, y, w, h } = r
		const s1 = 0.2
		const s2 = 0.8
		const strong: [number, number, number, number] = [...col, alp]
		const clear: [number, number, number, number] = [...col, 0]

		if (dir === 0) {
			quad(
				[x, y, x + w, y],
				[x + w * s2, y + h * s1, x, y + h * s1],
				strong,
				clear,
			)
			quad(
				[x + w, y, x + w, y + h],
				[x + w * s2, y + h, x + w * s2, y + h * s1],
				strong,
				clear,
			)
		}
		if (dir === 1) {
			quad(
				[x, y, x, y + h],
				[x + w * s1, y + h * s2, x + w * s1, y],
				strong,
				clear,
			)
			quad(
				[x + w, y + h, x, y + h],
				[x + w * s1, y + h * s2, x + w, y + h * s2],
				strong,
				clear,
			)
		}
		if (dir === 2) {
			quad(
				[x, y, x, y + h],
				[x + w * s1, y + h, x + w * s1, y + h * s1],
				strong,
				clear,
			)
			quad(
				[x, y, x + w, y],
				[x + w, y + h * s1, x + w * s1, y + h * s1],
				strong,
				clear,
			)
		}
		if (dir === 3) {
			quad(
				[x, y + h, x + w, y + h],
				[x + w * s2, y + h * s2, x, y + h * s2],
				strong,
				clear,
			)
			quad(
				[x + w, y, x + w, y + h],
				[x + w * s2, y + h * s2, x + w * s2, y],
				strong,
				clear,
			)
		}
	}

	const rcol = (): Rgb => rgbColors[p.floor(p.random(rgbColors.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: ALGORITHM_NAME,
	})
}

new p5(sketch)
