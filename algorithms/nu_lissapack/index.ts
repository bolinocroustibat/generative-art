import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { type Disc, packDiscs } from "../../helpers/packedTree.ts"
import { paletteToRgb, type Rgb } from "../../helpers/paletteGradient.ts"

// Packed discs, each holding a harmonograph: two damped pendulums per axis, with frequencies
// close to small whole ratios, trace a fine line that spirals inward as it slows down.
// Discs of one area share a family of ratios, so neighbouring figures look related. Each
// disc gets a faint tint and its own ink.

type Pendulum = { f: number; phase: number; amp: number; damp: number }

const RATIOS: [number, number][] = [
	[1, 1],
	[1, 2],
	[2, 3],
	[3, 4],
	[1, 3],
	[3, 5],
	[2, 5],
]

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

	const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11
	const css = (c: Rgb, a = 1): string =>
		`rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const u = p.height / 960
		const sorted = paletteToRgb(p, colors).sort(
			(a, b) => luminance(a) - luminance(b),
		)
		const dark = p.random(1) < 0.35
		const paper = dark ? sorted[0] : sorted[sorted.length - 1]
		const inks = dark ? sorted.slice(1) : sorted.slice(0, -1)
		if (inks.length === 0) inks.push(dark ? [255, 255, 255] : [0, 0, 0])

		ctx.fillStyle = css(paper)
		ctx.fillRect(0, 0, p.width, p.height)

		const det = p.random(0.0015, 0.004) / u
		const maxSize = p.random(220, 380) * u
		const minSize = p.random(24, 40) * u
		// Candidates from the largest to the smallest, so big discs find room first
		const candidates: Disc[] = []
		const tries = p.round(30000 * (p.width / p.height))
		for (let i = 0; i < tries; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const n = p.noise(x * det, y * det)
			const s = minSize + (maxSize - minSize) * n ** 1.5 * p.random(0.3, 1)
			candidates.push({ x, y, s })
		}
		candidates.sort((c1, c2) => c2.s - c1.s)
		let next = 0
		const discs = packDiscs(tries, maxSize, (): Disc => candidates[next++])

		const familyDet = p.random(0.0008, 0.002) / u
		ctx.lineJoin = "round"
		for (const d of discs) {
			const r = d.s * 0.46
			const family = Math.floor(
				p.noise(200 + d.x * familyDet, 200 + d.y * familyDet) *
					RATIOS.length *
					1.5,
			)
			const [a, b] = RATIOS[family % RATIOS.length]
			const ink = p.random(inks)

			ctx.fillStyle = css(ink, dark ? 0.1 : 0.12)
			ctx.beginPath()
			ctx.arc(d.x, d.y, r * 1.04, 0, p.TWO_PI)
			ctx.fill()

			const detune = (): number => p.random(-0.012, 0.012)
			const pend = (f: number): Pendulum => ({
				f: f + detune(),
				phase: p.random(p.TWO_PI),
				amp: p.random(0.3, 0.7),
				damp: p.random(0.0015, 0.004),
			})
			const px = [pend(a), pend(b)]
			const py = [pend(b), pend(a + p.random([0, 1]))]
			// Amplitudes scaled so the figure stays inside the disc
			const sx = r / (px[0].amp + px[1].amp)
			const sy = r / (py[0].amp + py[1].amp)
			const steps = Math.round(p.map(d.s, minSize, maxSize, 800, 5000))
			const dt = 0.06
			ctx.strokeStyle = css(ink, 0.85)
			ctx.lineWidth = Math.max(0.35, 0.5 * u)
			ctx.beginPath()
			for (let i = 0; i <= steps; i++) {
				const t = i * dt
				let x = 0
				let y = 0
				for (const q of px)
					x += q.amp * Math.sin(q.f * t + q.phase) * Math.exp(-q.damp * t)
				for (const q of py)
					y += q.amp * Math.sin(q.f * t + q.phase) * Math.exp(-q.damp * t)
				if (i === 0) ctx.moveTo(d.x + x * sx, d.y + y * sy)
				else ctx.lineTo(d.x + x * sx, d.y + y * sy)
			}
			ctx.stroke()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_lissapack",
	})
}

new p5(sketch)
