import p5 from "p5"
import { GRAY_SCOTT_PRESETS, GrayScott } from "../../helpers/grayScott.ts"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import {
	gradientColor,
	paletteToRgb,
	type Rgb,
} from "../../helpers/paletteGradient.ts"
import { SplatBuffer } from "../../helpers/sandsea.ts"

// Reaction-diffusion poured in sand. A Gray-Scott grid runs a few thousand steps, its feed
// and kill rates blending two presets across the canvas. Then grains land at random, mostly
// where V is high, and walk along the contour of V they landed on, swayed by a noise warp,
// dropping faint points: the sand settles into the spots and worms of the pattern, in colors
// that follow V along the palette. Simulated, then poured, over frames.

const DENSITY = 2
const STEPS_PER_FRAME = 60
const GRAINS_PER_FRAME = 4000
const WALK = 26

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D
	let sim: GrayScott | null = null
	let buffer: SplatBuffer | null = null
	let scale = 4
	let steps = 0
	let stepped = 0
	let grains = 0
	let poured = 0
	let maxV = 1
	let inks: Rgb[] = []
	let paper: Rgb = [0, 0, 0]
	let shift = 0
	let warp = 0
	let det = 0
	let ox = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(DENSITY)
		context = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.height / 960
		scale = p.random(3.5, 5) * unit
		const gw = Math.ceil(p.width / scale)
		const gh = Math.ceil(p.height / scale)
		sim = new GrayScott(gw, gh)
		const a = p.random(GRAY_SCOTT_PRESETS)
		const b = p.random(GRAY_SCOTT_PRESETS)
		const nx = p.random(1000)
		const nd = p.random(0.004, 0.012)
		for (let j = 0; j < gh; j++) {
			for (let i = 0; i < gw; i++) {
				const t = p.constrain(
					simplexNoise(nx + i * nd, nx + j * nd) + 0.5,
					0,
					1,
				)
				sim.feed[j * gw + i] = a.f + (b.f - a.f) * t
				sim.kill[j * gw + i] = a.k + (b.k - a.k) * t
			}
		}
		const seeds = p.floor(((gw * gh) / 200) * p.random(0.5, 1))
		for (let s = 0; s < seeds; s++) {
			const cx = p.floor(p.random(gw))
			const cy = p.floor(p.random(gh))
			const r = p.random(1.5, 4)
			for (let y = Math.floor(cy - r); y <= cy + r; y++) {
				for (let x = Math.floor(cx - r); x <= cx + r; x++) {
					if ((x - cx) ** 2 + (y - cy) ** 2 > r * r) continue
					const k = ((y + gh) % gh) * gw + ((x + gw) % gw)
					sim.u[k] = 0.5
					sim.v[k] = 0.25 + p.random(0.05)
				}
			}
		}
		steps = p.floor(p.random(3000, 4500))
		stepped = 0

		const sorted = paletteToRgb(p, colors).sort(
			(c1, c2) => luminance(c1) - luminance(c2),
		)
		// Dark or light ground
		const darkGround = p.random(1) < 0.6
		paper = darkGround ? sorted[0] : sorted[sorted.length - 1]
		inks = darkGround ? sorted.slice(1) : sorted.slice(0, -1).reverse()
		if (inks.length === 0) inks = [sorted[0]]
		shift = p.random(inks.length)
		warp = p.random(4, 14) * unit
		det = p.random(0.004, 0.01) / unit
		ox = p.random(1000)

		buffer = new SplatBuffer(p.width * DENSITY, p.height * DENSITY, 0)
		buffer.point(
			(p.width * DENSITY) / 2,
			(p.height * DENSITY) / 2,
			Math.max(p.width, p.height) * DENSITY,
			paper[0],
			paper[1],
			paper[2],
			1,
			false,
		)
		buffer.flush(context)
		grains = Math.round(260000 * (p.width / p.height))
		poured = 0
		context.canvas.dataset.done = "false"
		p.loop()
	}

	// V at a canvas position, bilinear on the wrapping grid
	const sampleV = (x: number, y: number): number => {
		if (!sim) return 0
		const gw = sim.width
		const gh = sim.height
		const fx = x / scale
		const fy = y / scale
		const i = Math.floor(fx)
		const j = Math.floor(fy)
		const tx = fx - i
		const ty = fy - j
		const i0 = ((i % gw) + gw) % gw
		const j0 = ((j % gh) + gh) % gh
		const i1 = (i0 + 1) % gw
		const j1 = (j0 + 1) % gh
		const v = sim.v
		return (
			(v[j0 * gw + i0] * (1 - tx) + v[j0 * gw + i1] * tx) * (1 - ty) +
			(v[j1 * gw + i0] * (1 - tx) + v[j1 * gw + i1] * tx) * ty
		)
	}

	const grain = (): void => {
		if (!buffer) return
		let x = p.random(p.width)
		let y = p.random(p.height)
		const v0 = sampleV(x, y) / maxV
		// Mostly where V is high, a light dusting elsewhere
		if (p.random(1) > v0 ** 1.5 * 1.2 + 0.04) return
		const c = gradientColor(inks, shift + v0 * (inks.length - 1) * 0.9, 1.5)
		const alpha = 0.04 + v0 * 0.06
		const size = p.random(0.6, 1.4) * DENSITY
		const dir = p.random(1) < 0.5 ? 1 : -1
		const e = scale * 0.5
		for (let s = 0; s < WALK; s++) {
			const gx = sampleV(x + e, y) - sampleV(x - e, y)
			const gy = sampleV(x, y + e) - sampleV(x, y - e)
			const m = Math.hypot(gx, gy) || 1
			const n = simplexNoise(ox + x * det, ox + y * det) * p.TWO_PI
			x += (-gy / m) * dir * 0.9 + Math.cos(n) * 0.25 + p.random(-0.3, 0.3)
			y += (gx / m) * dir * 0.9 + Math.sin(n) * 0.25 + p.random(-0.3, 0.3)
			const wx = x + simplexNoise(ox + y * det, x * det) * warp
			const wy = y + simplexNoise(x * det, ox + y * det) * warp
			buffer.point(
				wx * DENSITY,
				wy * DENSITY,
				size,
				c[0],
				c[1],
				c[2],
				alpha,
				false,
			)
		}
	}

	p.draw = (): void => {
		if (!sim || !buffer) return
		if (stepped < steps) {
			const end = Math.min(steps, stepped + STEPS_PER_FRAME)
			for (; stepped < end; stepped++) sim.step()
			if (stepped >= steps) {
				maxV = 0
				for (let k = 0; k < sim.v.length; k++) maxV = Math.max(maxV, sim.v[k])
				maxV = maxV || 1
			}
			return
		}
		const end = Math.min(grains, poured + GRAINS_PER_FRAME)
		for (; poured < end; poured++) grain()
		buffer.flush(context)
		if (poured >= grains) {
			p.noLoop()
			context.canvas.dataset.done = "true"
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_sandturing",
	})
}

new p5(sketch)
