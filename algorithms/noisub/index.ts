import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rect = { x: number; y: number; w: number; h: number; sub: number }
type Rgb = [number, number, number]

const ALGORITHM_NAME = "noisub"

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

		const desSizeX = p.random(1000)
		const detSizeX = (p.random(0.004, 0.006) * 0.8) / unit
		p.random(1000)
		p.random(0.004, 0.006)
		// The Processing sketch overwrote the Y field with the X one
		const desSizeY = desSizeX
		const detSizeY = detSizeX

		const desDir = p.random(1000)
		const detDir = (p.random(0.004, 0.006) * 0.6) / unit

		const rects: Rect[] = []

		// 3 square cells across the short side, tiled over the whole canvas
		const cc = 3
		const ss = p.min(p.width, p.height) / cc
		const cols = p.ceil(p.width / ss)
		const rows = p.ceil(p.height / ss)
		const ox = (p.width - cols * ss) / 2
		const oy = (p.height - rows * ss) / 2
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				rects.push({ x: ox + i * ss, y: oy + j * ss, w: ss, h: ss, sub: 1 })
			}
		}

		// Each pick splits a cell in two or four, or only bumps its level when it is small enough
		const sub = 1000000
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]

			const xx = r.x + r.w * 0.5
			const yy = r.y + r.h * 0.5

			const noiX = p.noise(desSizeX + xx * detSizeX, desSizeX + yy * detSizeX)
			const minW = p.map(noiX ** 2, 0, 1, 2 * unit, ss)

			const noiY = p.noise(desSizeY + xx * detSizeY, desSizeY + yy * detSizeY)
			const minH = p.map(noiY ** 2, 0, 1, 2 * unit, ss)

			const cw = r.w < minW ? 1 : 2
			const ch = r.h < minH ? 1 : 2

			// Remove the parent (swap with the last cell, order does not matter)
			rects[ind] = rects[rects.length - 1]
			rects.pop()
			const mw = r.w / cw
			const mh = r.h / ch
			for (let dy = 0; dy < ch; dy++) {
				for (let dx = 0; dx < cw; dx++) {
					rects.push({
						x: r.x + dx * mw,
						y: r.y + dy * mh,
						w: mw,
						h: mh,
						sub: r.sub + 1,
					})
				}
			}
		}

		const desColor = p.random(1000)
		const detColor = (p.random(0.004, 0.006) * 0.14) / unit

		p.random(1000)
		p.random(0.004, 0.006)

		p.noStroke()
		for (const r of rects) {
			p.random(3)

			const x = r.x + r.w * 0.5
			const y = r.y + r.h * 0.5

			// Noise frequency grows with the number of times the cell was picked
			const dd = detColor * r.sub * 0.02
			const col = getColor(
				p.noise(desColor + x * dd, desColor + y * dd) * rgbColors.length,
			)
			p.fill(col[0], col[1], col[2])
			p.rect(r.x, r.y, r.w, r.h)

			p.random(4)
			const shw = p.floor(p.noise(desDir + x * detDir, desDir + y * detDir) * 4)

			const dark: Rgb = [col[0] * 0.6, col[1] * 0.6, col[2] * 0.6]
			shadow(r, shw, dark, 20)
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

	const getColor = (v: number): Rgb => {
		const value = Math.abs(v) % rgbColors.length
		const c1 = rgbColors[p.floor(value) % rgbColors.length]
		const c2 = rgbColors[p.floor(value + 1) % rgbColors.length]
		const t = value % 1
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: ALGORITHM_NAME,
	})
}

new p5(sketch)
