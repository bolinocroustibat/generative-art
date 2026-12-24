import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to the canvas, in perspective.
// A 900 x 900 picture made of noise, streaks, labels, grid lines and row shifts is
// shown as a mosaic of lit tiles, painted into a texture on one tilted plane.
const SPACE = 960
const CELLS = 900
const TEXELS = 3
const FRAME_BUDGET = 40
const LABEL_FONT = '12px "Courier New", monospace'

type Rgb = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let rgb: Rgb[] = []
	let field: p5.Graphics | null = null
	let screen: p5.Graphics | null = null
	let job: Generator<void, void, void> | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		const colors = await getColorPalette()
		rgb = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): Rgb => rgb[Math.floor(p.random(rgb.length))]

	// Blend exponent changes on every call
	const getColor = (value: number): Rgb => {
		const v = Math.abs(value) % rgb.length
		const c1 = rgb[Math.floor(v) % rgb.length]
		const c2 = rgb[Math.floor(v + 1) % rgb.length]
		const t = (v % 1) ** p.random(1.4, 2.4)
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	// Read by scripts/smoke.ts: "false" while drawing, "true" when finished
	const setDone = (value: "true" | "false"): void => {
		const canvas = (p.drawingContext as WebGLRenderingContext).canvas
		if (canvas instanceof HTMLCanvasElement) canvas.dataset.done = value
	}

	const generate = (): void => {
		job = build()
		setDone("false")
		p.loop()
	}

	p.draw = (): void => {
		if (!job) return
		const start = performance.now()
		while (performance.now() - start < FRAME_BUDGET) {
			if (job.next().done) {
				job = null
				p.noLoop()
				setDone("true")
				return
			}
		}
	}

	function* build(): Generator<void, void, void> {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		const lrx = p.random(-0.1, 0.1)
		const lry = p.random(-0.1, 0.1)
		const lrz = -1
		const tilt = p.HALF_PI * p.random(0.08)
		const turn = p.HALF_PI * p.random(0.5, 2)
		// Lambert term of the tiles: their normal is tilted by the X rotation
		const len = Math.hypot(lrx, lry, lrz)
		const lambert = Math.max(0, (lry * Math.sin(tilt) + Math.cos(tilt)) / len)
		const light: Rgb = [
			(40 + 255 * lambert) / 255,
			(30 + 240 * lambert) / 255,
			(40 + 245 * lambert) / 255,
		]

		const cc = CELLS
		const size = SPACE * 1.41
		const ss = size / cc
		const labels: { x: number; y: number }[] = []
		for (let i = 0; i < 10; i++) {
			const x = Math.floor(p.random(cc / 50)) * 50 - cc / 2
			const y = Math.floor(p.random(cc / 50)) * 50 - cc / 2
			labels.push({ x, y })
		}

		const detCol = p.random(0.02, 0.026) * 0.04
		const desCol = p.random(1000)
		const detSize = p.random(0.02, 0.03) * 0.4
		const desSize = p.random(1000)
		const detAmp = p.random(0.02, 0.03)
		const desAmp = p.random(1000)

		const px = new Uint8ClampedArray(cc * cc * 4)
		const set = (x: number, y: number, c: Rgb): void => {
			if (x < 0 || y < 0 || x >= cc || y >= cc) return
			const idx = (y * cc + x) * 4
			px[idx] = c[0]
			px[idx + 1] = c[1]
			px[idx + 2] = c[2]
			px[idx + 3] = 255
		}
		const get = (x: number, y: number): Rgb => {
			const idx = (y * cc + x) * 4
			return [px[idx], px[idx + 1], px[idx + 2]]
		}

		p.noiseDetail(9, 0.5)
		for (let j = 0; j < cc; j++) {
			for (let i = 0; i < cc; i++) {
				rcol()
				const amp =
					8 +
					2.2 *
						Math.max(
							0,
							p.noise(desAmp + i * detAmp, desAmp + j * detAmp) ** 9.4 - 0.4,
						)
				const val =
					p.noise(
						desCol + j * detCol,
						desCol + i * detCol,
						p.noise(desCol + i * detCol, desCol + j * detCol) * 8,
					) * amp
				set(i, j, getColor(val ** 1.2 * 2))
			}
			yield
		}
		p.noiseDetail(8, 0.5)

		// Short streaks of blended colors
		for (let i = 0; i < 400; i++) {
			const xx = Math.floor(p.random(cc))
			const yy = Math.floor(p.random(cc))
			const ic = p.random(10)
			const dc = p.random(0.1) * p.random(1)
			set(xx, yy, rcol())
			for (let j = 1; j < p.random(80); j++)
				set(xx + j, yy, getColor(ic + dc * j))
		}

		// Small labels
		const g = screen ?? p.createGraphics(cc, cc)
		screen = g
		g.pixelDensity(1)
		const sctx = g.drawingContext as CanvasRenderingContext2D
		for (const label of labels) {
			const x = Math.floor(label.x / ss)
			const y = Math.floor(label.y / ss)
			set(x, y, [240, 240, 240])
			set(x, y - 1, [40, 40, 40])
		}
		sctx.putImageData(new ImageData(px, cc, cc), 0, 0)
		sctx.font = LABEL_FONT
		sctx.fillStyle = "#ffffff"
		for (const label of labels) {
			sctx.fillText("ABC", Math.floor(label.x / ss), Math.floor(label.y / ss))
		}
		px.set(sctx.getImageData(0, 0, cc, cc).data)

		// Light grid lines every 50 pixels
		for (let j = 0; j < cc; j += 50) {
			for (let i = 0; i < cc; i++) {
				const a = get(i, j)
				set(i, j, [
					a[0] + (255 - a[0]) * 0.1,
					a[1] + (255 - a[1]) * 0.1,
					a[2] + (255 - a[2]) * 0.1,
				])
				const b = get(j, i)
				set(j, i, [
					b[0] + (255 - b[0]) * 0.1,
					b[1] + (255 - b[1]) * 0.1,
					b[2] + (255 - b[2]) * 0.1,
				])
			}
		}

		// Rows and columns shifted by a few pixels
		for (let j = 0; j < 20; j++) {
			if (p.random(1) < 0.5) {
				const yy = Math.floor(p.random(cc))
				const dg = Math.floor(p.random(1, 5))
				for (let i = cc - 1; i > dg; i--) set(i, yy, get(i - dg, yy))
			} else {
				const xx = Math.floor(p.random(cc))
				const dg = Math.floor(p.random(1, 5))
				for (let i = cc - 1; i > dg; i--) set(xx, i, get(xx, i - dg))
			}
		}
		yield

		// Tiles, lit, slightly smaller than their cell
		const scale = TEXELS / ss
		const f = field ?? p.createGraphics(cc * TEXELS, cc * TEXELS)
		field = f
		f.pixelDensity(1)
		f.clear()
		const fctx = f.drawingContext as CanvasRenderingContext2D
		for (let j = 0; j < cc; j++) {
			for (let i = 0; i < cc; i++) {
				const noi =
					0.8 +
					p.noise(desSize + i * detSize, desSize + j * detSize) ** 0.8 * 0.2
				const s = ss * p.random(0.98, 1) * noi * scale
				const c = get(i, j)
				fctx.fillStyle = `rgb(${c[0] * light[0]}, ${c[1] * light[1]}, ${c[2] * light[2]})`
				const cx = (i + 0.5) * TEXELS
				const cy = (j + 0.5) * TEXELS
				fctx.fillRect(cx - s / 2, cy - s / 2, s, s)
			}
			yield
		}

		const k = p.min(p.width, p.height) / SPACE
		const eyeZ = SPACE / 2 / Math.tan(Math.PI / 6)
		p.perspective(
			Math.PI / 3,
			p.width / p.height,
			(eyeZ * k) / 10,
			eyeZ * k * 10,
		)
		p.camera(0, 0, eyeZ * k, 0, 0, 0, 0, 1, 0)
		p.background(0)
		p.noStroke()
		p.push()
		p.scale(k)
		p.translate(0, 0, 200)
		p.rotateX(tilt)
		p.rotateZ(turn)
		p.translate(-ss / 2, -ss / 2, 0)
		p.texture(f)
		p.plane(size, size)
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "dondon003",
	})
}

new p5(sketch)
