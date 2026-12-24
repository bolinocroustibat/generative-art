import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to the canvas, in perspective.
// A field of 500 x 500 thin boxes seen from above: their lit tops are painted into a
// texture laid on a single tilted plane.
const SPACE = 960
const CELLS = 500
const TEXELS = 4
const FRAME_BUDGET = 40

type Rgb = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let rgb: Rgb[] = []
	let field: p5.Graphics | null = null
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

	const getColor = (value: number): Rgb => {
		const v = Math.abs(value) % rgb.length
		const c1 = rgb[Math.floor(v) % rgb.length]
		const c2 = rgb[Math.floor(v + 1) % rgb.length]
		const t = (v % 1) ** 1.6
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	const generate = (): void => {
		job = build()
		setDone("false")
		p.loop()
	}

	// The field is painted a row at a time over several frames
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

	// Read by scripts/smoke.ts: "false" while drawing, "true" when finished
	const setDone = (value: "true" | "false"): void => {
		const canvas = (p.drawingContext as WebGLRenderingContext).canvas
		if (canvas instanceof HTMLCanvasElement) canvas.dataset.done = value
	}

	function* build(): Generator<void, void, void> {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.noiseDetail(4, 0.5)

		const lrx = p.random(-0.1, 0.1)
		const lry = p.random(-0.1, 0.1)
		const lrz = -1
		const tilt = p.HALF_PI * 0.2
		const turn = p.HALF_PI * 0.5
		// Lambert term of the box tops: their normal is tilted by the X rotation
		const len = Math.hypot(lrx, lry, lrz)
		const lambert = Math.max(0, (lry * Math.sin(tilt) + Math.cos(tilt)) / len)
		const light: Rgb = [
			(255 / 255) * lambert,
			(240 / 255) * lambert,
			(245 / 255) * lambert,
		]

		const cc = CELLS
		const size = SPACE * 1.4
		const ss = size / cc
		// Only whether a cell was hit matters: a hit cell holds one box
		const values = new Uint8Array(cc * cc)
		p.random(0.004)
		p.random(1000)
		const detCol = p.random(0.02, 0.03) * 0.12
		const desCol = p.random(1000)
		const detSize = p.random(0.02, 0.03) * 0.4
		const desSize = p.random(1000)
		for (let i = 0; i < 2200000; i++) {
			const x = Math.floor(p.random(cc))
			const y = Math.floor(p.random(cc))
			values[x * cc + y] = 1
		}

		p.noiseDetail(2, 0.5)
		const scale = TEXELS / ss
		const g = field ?? p.createGraphics(cc * TEXELS, cc * TEXELS)
		field = g
		g.pixelDensity(1)
		g.clear()
		const ctx = g.drawingContext as CanvasRenderingContext2D
		ctx.lineWidth = 0.5 * scale
		ctx.strokeStyle = "rgba(0, 0, 0, 0.16)"
		for (let j = 0; j < cc; j++) {
			for (let i = 0; i < cc; i++) {
				const col =
					p.noise(
						desCol + j * detCol,
						desCol + i * detCol,
						p.noise(desCol + i * detCol, desCol + j * detCol) * 40,
					) * 16
				const base = getColor(col)
				if (values[i * cc + j] <= 0) continue
				const noi =
					0.6 +
					p.noise(desSize + i * detSize, desSize + j * detSize) ** 0.8 * 0.4
				const s = ss * 1.01 * p.random(0.9, 1) * noi * scale
				const r = (base[0] + (255 - base[0]) * 0.2) * light[0]
				const gg = (base[1] + (255 - base[1]) * 0.2) * light[1]
				const b = (base[2] + (255 - base[2]) * 0.2) * light[2]
				ctx.fillStyle = `rgb(${r}, ${gg}, ${b})`
				const cx = (i + 0.5) * TEXELS
				const cy = (j + 0.5) * TEXELS
				ctx.fillRect(cx - s / 2, cy - s / 2, s, s)
				ctx.strokeRect(cx - s / 2, cy - s / 2, s, s)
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
		p.background(3)
		p.noStroke()
		p.push()
		p.scale(k)
		p.translate(0, 0, 200)
		p.rotateX(tilt)
		p.rotateZ(turn)
		// Box tops stand about half a cell above the ground
		p.translate(-ss / 2, -ss / 2, ss * 0.4)
		p.texture(g)
		p.plane(size, size)
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "dondon",
	})
}

new p5(sketch)
