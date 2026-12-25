import p5 from "p5"
import brush01 from "../../data/images/brush/brush01.png?url"
import brush02 from "../../data/images/brush/brush02.png?url"
import brush03 from "../../data/images/brush/brush03.png?url"
import brush04 from "../../data/images/brush/brush04.png?url"
import { createBrushTinter } from "../../helpers/brush2020.ts"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SPACE = 960

const loadBrushes = (): Promise<HTMLImageElement[]> =>
	Promise.all(
		[brush01, brush02, brush03, brush04].map(async (url) => {
			const img = new Image()
			img.src = url
			await img.decode()
			return img
		}),
	)

const sketch = (p: p5) => {
	let seed: number
	let brushes: HTMLImageElement[] = []
	let large: ReturnType<typeof createBrushTinter>
	let small: ReturnType<typeof createBrushTinter>
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		brushes = await loadBrushes()
		large = createBrushTinter(brushes, 512)
		small = createBrushTinter(brushes, 64)
		seed = p.floor(p.random(999999))
		generate()
	}

	const pickBrush = (): number => p.floor(p.random(brushes.length))

	// Gray-tinted brush centered on (x, y), rotated by a
	const stamp = (
		gray: number,
		alpha: number,
		x: number,
		y: number,
		a: number,
		w: number,
		h: number,
		index: number,
		times = 1,
	): void => {
		const g = Math.max(0, Math.min(255, gray))
		const img =
			Math.max(w, h) > 64 ? large(index, g, g, g) : small(index, g, g, g)
		ctx.save()
		ctx.globalAlpha = Math.max(0, Math.min(1, alpha / 255))
		ctx.translate(x, y)
		ctx.rotate(a)
		for (let t = 0; t < times; t++) ctx.drawImage(img, -w / 2, -h / 2, w, h)
		ctx.restore()
	}

	// Black brush stretched over a tapering quad from (ax, ay) to (nx, ny)
	const texturedQuad = (index: number, q: [number, number][]): void => {
		const img = large(index, 0, 0, 0)
		ctx.save()
		ctx.beginPath()
		ctx.moveTo(q[0][0], q[0][1])
		for (let i = 1; i < 4; i++) ctx.lineTo(q[i][0], q[i][1])
		ctx.closePath()
		ctx.clip()
		// Affine map of the unit square onto corners 0, 1 and 3
		ctx.transform(
			q[1][0] - q[0][0],
			q[1][1] - q[0][1],
			q[3][0] - q[0][0],
			q[3][1] - q[0][1],
			q[0][0],
			q[0][1],
		)
		ctx.drawImage(img, 0, 0, 1, 1)
		ctx.restore()
	}

	const rama = (
		x: number,
		y: number,
		w: number,
		h: number,
		a: number,
		iteIn: number,
	): void => {
		const ite = iteIn - 1
		if (ite > 0) {
			const nx = x + p.cos(a) * h
			const ny = y + p.sin(a) * h
			const mw1 = w * 0.8
			const mw2 = w * 0.1
			const cc = p.floor(p.random(1, ite))
			for (let i = 0; i < cc; i++) {
				texturedQuad(pickBrush(), [
					[x + p.cos(a - p.HALF_PI) * mw1, y + p.sin(a - p.HALF_PI) * mw1],
					[x + p.cos(a + p.HALF_PI) * mw1, y + p.sin(a + p.HALF_PI) * mw1],
					[nx + p.cos(a + p.HALF_PI) * mw2, ny + p.sin(a + p.HALF_PI) * mw2],
					[nx + p.cos(a - p.HALF_PI) * mw2, ny + p.sin(a - p.HALF_PI) * mw2],
				])
			}
			const branches = p.floor(p.random(2, 4))
			for (let k = 0; k < branches; k++) {
				const v = p.random(0.3, 1)
				const aa =
					a +
					(p.random(-0.9, 0.9) + p.random(-0.6, 0.6)) * p.random(p.random(1), 1)
				rama(
					p.lerp(x, nx, v),
					p.lerp(y, ny, v),
					w * p.random(0.6, 0.8) * 0.8,
					h * p.random(0.6, 0.8) * 0.8,
					aa,
					ite - p.floor(p.random(1.1)),
				)
			}
		} else {
			// Leaves: three gray brush blots around the tip
			for (let i = 0; i < 3; i++) {
				const rot = p.random(p.TWO_PI)
				const index = pickBrush()
				const gray = p.random(256)
				const ang = p.random(p.TWO_PI)
				const ddd = p.random(w * 10)
				const sca = p.random(1, 4) * p.random(0.4, 1)
				ctx.save()
				ctx.translate(x, y)
				ctx.rotate(rot)
				stamp(
					gray,
					200,
					p.cos(ang) * ddd,
					p.sin(ang) * ddd,
					0,
					w * 16 * sca,
					w * 16 * sca,
					index,
				)
				ctx.restore()
			}
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(240)
		ctx.save()
		const s = p.max(p.width, p.height) / SPACE
		ctx.translate((p.width - SPACE * s) / 2, (p.height - SPACE * s) / 2)
		ctx.scale(s, s)
		const w = SPACE
		const h = SPACE

		// Pale fog
		for (let i = 0; i < 20; i++) {
			const gray = p.random(210, 250)
			const alpha = p.random(100, 200)
			const x = p.random(w)
			const y = p.random(h)
			const a = p.random(p.TWO_PI)
			const sca = w * p.random(0.5, 1.2)
			stamp(gray, alpha, x, y, a, sca, sca, pickBrush())
		}
		// Darker clouds in the upper part
		for (let i = 0; i < 20; i++) {
			const gray = p.random(210, 250) * 0.4
			const alpha = p.random(100, 200) * 0.4
			const x = p.random(w)
			const y = p.random(h * p.random(0.6))
			const a = p.random(p.TWO_PI)
			const sca = w * p.random(0.5, 1.2) * 0.4
			stamp(gray, alpha, x, y, a, sca, sca, pickBrush())
		}
		// Birds: tiny dark specks
		for (let i = 0; i < 200; i++) {
			const gray = p.random(210, 250) * 0.05
			const alpha = p.random(100, 200) * 1.4
			const x = p.random(w)
			const y = p.random(h * p.random(0.6))
			const a = p.random(p.TWO_PI)
			const sca = w * p.random(0.5, 1.2) * 0.2 * p.random(0.05)
			stamp(gray, alpha, x, y, a, sca, sca, pickBrush(), 3)
		}
		// Grass: thin upright strokes toward the bottom
		for (let i = 0; i < 200000; i++) {
			const gray = p.random(210, 250) * 0.01
			const alpha = p.random(100, 200) * 0.5
			const x = p.random(w)
			const y = h * p.random(p.random(0.5, 1), 1)
			const a = p.HALF_PI + p.random(p.TWO_PI) * p.random(-0.2, 0.2)
			const sca = w * p.random(0.5, 1.2) * p.random(0.05) * 0.4
			const index = pickBrush()
			stamp(gray, alpha, x, y, a, sca, sca * p.random(0.3), index)
		}

		const aa = p.random(-0.2, 0.2) * p.random(1)
		rama(
			w * p.random(0.48, 0.52),
			h * 0.9,
			w * 0.04,
			h * 0.4,
			p.PI * 1.5 + aa,
			7,
		)
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "shatree",
	})
}

new p5(sketch)
