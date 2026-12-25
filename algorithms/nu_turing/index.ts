import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	gradientColor,
	paletteToRgb,
	type Rgb,
} from "../../helpers/paletteGradient.ts"

// Gray-Scott reaction-diffusion. Two chemicals on a wrapping grid: U feeds V, V decays.
// The feed and kill rates come from a preset (spots, worms, coral…) and drift across the
// canvas with noise, so one picture holds several patterns. V starts in small discs spread
// over the canvas and a few strokes. After a few thousand steps its concentration blends the
// background color into a color that changes slowly across the canvas, lit from the top
// left and sampled bilinearly at full resolution. Drawn over frames.

type Preset = { f: number; k: number }

const PRESETS: Preset[] = [
	{ f: 0.0367, k: 0.0649 }, // dividing spots
	{ f: 0.0545, k: 0.062 }, // coral
	{ f: 0.029, k: 0.057 }, // worms and mazes
	{ f: 0.037, k: 0.06 }, // fingerprints
	{ f: 0.039, k: 0.058 }, // holes
	{ f: 0.026, k: 0.051 }, // waves breaking into spots
]

const STEPS_PER_FRAME = 40
// Grid cells simulated beyond each edge of the canvas: patterns line up along the seam where
// the wrapping grid meets itself, and the margin keeps that seam out of the picture
const MARGIN = 24
const DU = 1
const DV = 0.5

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D
	let gw = 0
	let gh = 0
	let u = new Float32Array(0)
	let v = new Float32Array(0)
	let nu = new Float32Array(0)
	let nv = new Float32Array(0)
	let feed = new Float32Array(0)
	let kill = new Float32Array(0)
	let steps = 0
	let totalSteps = 0
	let paper: Rgb = [255, 255, 255]
	let inks: Rgb[] = []
	// Palette position of the pattern's color, per grid cell
	let hue = new Float32Array(0)
	let preview: ImageData | null = null
	let running = false

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		context = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		// One grid cell per few pixels, scaled with the height
		const cell = 2.6 * (p.height / 960)
		gw = Math.ceil(p.width / cell) + 2 * MARGIN
		gh = Math.ceil(p.height / cell) + 2 * MARGIN
		const n = gw * gh
		u = new Float32Array(n).fill(1)
		v = new Float32Array(n)
		nu = new Float32Array(n)
		nv = new Float32Array(n)
		feed = new Float32Array(n)
		kill = new Float32Array(n)

		// Two presets blended by noise
		const a = p.random(PRESETS)
		const b = p.random(PRESETS)
		const det = p.random(0.004, 0.012)
		for (let j = 0; j < gh; j++) {
			for (let i = 0; i < gw; i++) {
				const t = p.constrain((p.noise(i * det, j * det) - 0.35) * 3, 0, 1)
				feed[j * gw + i] = p.lerp(a.f, b.f, t)
				kill[j * gw + i] = p.lerp(a.k, b.k, t)
			}
		}

		// Seeds: discs and strokes of V
		const put = (cx: number, cy: number, r: number): void => {
			for (let y = Math.floor(cy - r); y <= cy + r; y++) {
				for (let x = Math.floor(cx - r); x <= cx + r; x++) {
					if ((x - cx) ** 2 + (y - cy) ** 2 > r * r) continue
					const k = ((y + gh) % gh) * gw + ((x + gw) % gw)
					u[k] = 0.5
					v[k] = 0.25 + p.random(0.05)
				}
			}
		}
		const discs = p.floor(((gw * gh) / 900) * p.random(0.3, 1))
		for (let i = 0; i < discs; i++) {
			put(p.random(gw), p.random(gh), p.random(1.5, 4))
		}
		const strokes = p.floor(p.random(0, 5))
		for (let i = 0; i < strokes; i++) {
			let x = p.random(gw)
			let y = p.random(gh)
			let ang = p.random(p.TWO_PI)
			const len = p.random(40, 300)
			for (let s = 0; s < len; s++) {
				put(x, y, 2)
				ang += p.random(-0.15, 0.15)
				x += Math.cos(ang)
				y += Math.sin(ang)
			}
		}

		// Lightest color as the background, unless the picture is inverted
		const sorted = paletteToRgb(p, colors).sort(
			(c1, c2) => luminance(c2) - luminance(c1),
		)
		if (p.random(1) < 0.3) sorted.reverse()
		paper = sorted[0]
		inks = p.shuffle(sorted.slice(1))
		if (inks.length === 0) inks = [[0, 0, 0]]
		hue = new Float32Array(n)
		const hueDet = p.random(0.003, 0.008)
		for (let j = 0; j < gh; j++) {
			for (let i = 0; i < gw; i++) {
				hue[j * gw + i] =
					p.noise(100 + i * hueDet, 100 + j * hueDet) * inks.length * 2
			}
		}

		steps = 0
		totalSteps = p.floor(p.random(5000, 8000))
		preview = new ImageData(gw, gh)
		context.canvas.dataset.done = "false"
		running = true
		p.loop()
	}

	const step = (): void => {
		const w = gw
		const h = gh
		for (let j = 0; j < h; j++) {
			const jm = ((j - 1 + h) % h) * w
			const j0 = j * w
			const jp = ((j + 1) % h) * w
			for (let i = 0; i < w; i++) {
				const im = (i - 1 + w) % w
				const ip = (i + 1) % w
				const k = j0 + i
				const uu = u[k]
				const vv = v[k]
				const lu =
					0.2 * (u[j0 + im] + u[j0 + ip] + u[jm + i] + u[jp + i]) +
					0.05 * (u[jm + im] + u[jm + ip] + u[jp + im] + u[jp + ip]) -
					uu
				const lv =
					0.2 * (v[j0 + im] + v[j0 + ip] + v[jm + i] + v[jp + i]) +
					0.05 * (v[jm + im] + v[jm + ip] + v[jp + im] + v[jp + ip]) -
					vv
				const r = uu * vv * vv
				nu[k] = uu + DU * lu - r + feed[k] * (1 - uu)
				nv[k] = vv + DV * lv + r - (feed[k] + kill[k]) * vv
			}
		}
		;[u, nu] = [nu, u]
		;[v, nv] = [nv, v]
	}

	// Concentration of V blends the background into the local color, lit by its slope
	const shade = (val: number, h: number, dx: number, dy: number): Rgb => {
		const t = p.constrain((val - 0.08) * 4.5, 0, 1)
		const s = t * t * (3 - 2 * t)
		const c = gradientColor(inks, h, 1.5)
		const light = p.constrain(1 + (dx + dy) * 6, 0.7, 1.25)
		return [
			(paper[0] + (c[0] - paper[0]) * s) * light,
			(paper[1] + (c[1] - paper[1]) * s) * light,
			(paper[2] + (c[2] - paper[2]) * s) * light,
		]
	}

	const drawPreview = (): void => {
		if (!preview) return
		const out = preview.data
		for (let j = 0; j < gh; j++) {
			for (let i = 0; i < gw; i++) {
				const k = j * gw + i
				const c = shade(v[k], hue[k], 0, 0)
				out[k * 4] = c[0]
				out[k * 4 + 1] = c[1]
				out[k * 4 + 2] = c[2]
				out[k * 4 + 3] = 255
			}
		}
		const small = new OffscreenCanvas(gw, gh)
		small.getContext("2d")?.putImageData(preview, 0, 0)
		context.save()
		context.setTransform(1, 0, 0, 1, 0, 0)
		context.imageSmoothingEnabled = true
		context.drawImage(
			small,
			MARGIN,
			MARGIN,
			gw - 2 * MARGIN,
			gh - 2 * MARGIN,
			0,
			0,
			context.canvas.width,
			context.canvas.height,
		)
		context.restore()
	}

	// Full resolution: V sampled bilinearly per device pixel, plus grain
	const drawFinal = (): void => {
		const { width, height } = context.canvas
		const image = context.createImageData(width, height)
		const out = image.data
		const at = (i: number, j: number): number => v[j * gw + i]
		const hueAt = (i: number, j: number): number =>
			hue[Math.min(gh - 1, j) * gw + Math.min(gw - 1, i)]
		for (let y = 0; y < height; y++) {
			const fy = MARGIN + (y / height) * (gh - 2 * MARGIN)
			const j = Math.floor(fy)
			const ty = fy - j
			for (let x = 0; x < width; x++) {
				const fx = MARGIN + (x / width) * (gw - 2 * MARGIN)
				const i = Math.floor(fx)
				const tx = fx - i
				const a = at(i, j)
				const b = at(i + 1, j)
				const c = at(i, j + 1)
				const d = at(i + 1, j + 1)
				const val =
					(a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty
				const dx = (b - a) * (1 - ty) + (d - c) * ty
				const dy = (c - a) * (1 - tx) + (d - b) * tx
				const h =
					(hueAt(i, j) * (1 - tx) + hueAt(i + 1, j) * tx) * (1 - ty) +
					(hueAt(i, j + 1) * (1 - tx) + hueAt(i + 1, j + 1) * tx) * ty
				const col = shade(val, h, -dx, -dy)
				const g = (Math.random() - 0.5) * 14
				const k = (y * width + x) * 4
				out[k] = col[0] + g
				out[k + 1] = col[1] + g
				out[k + 2] = col[2] + g
				out[k + 3] = 255
			}
		}
		context.save()
		context.setTransform(1, 0, 0, 1, 0, 0)
		context.putImageData(image, 0, 0)
		context.restore()
	}

	p.draw = (): void => {
		if (!running) return
		const end = Math.min(totalSteps, steps + STEPS_PER_FRAME)
		for (; steps < end; steps++) step()
		if (steps >= totalSteps) {
			running = false
			drawFinal()
			p.noLoop()
			context.canvas.dataset.done = "true"
		} else if (p.frameCount % 4 === 0) {
			drawPreview()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_turing",
	})
}

new p5(sketch)
