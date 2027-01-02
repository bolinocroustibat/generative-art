import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of baclares: the same hubs with their halos, light rays and discs. The rays of
// each hub swing slowly back and forth around it, alternate hubs in opposite directions, and the
// two halos breathe in and out by a few percent, each hub at its own phase. The dotted grid is
// painted once on an offscreen canvas. At time 0 it is the still's picture; it loops.

type Rgb = [number, number, number]
type Ray = { a1: number; a2: number; c1: Rgb; c2: Rgb }
type Hub = {
	x: number
	y: number
	halo1: Rgb
	halo2: Rgb
	rays: Ray[]
	discs: [Rgb, Rgb, Rgb]
	swing: number
	swingOffset: number
	pulse: number
	pulseOffset: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let ss = 1
	let hubs: Hub[] = []
	let backdrop: HTMLCanvasElement | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		build()
	}

	// Spends the random calls in the still's order and stores the hubs
	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		hubs = []

		// Drawn in a 960 px wide space; dots and cells follow the canvas width
		const unit = p.width / 960
		const cc = p.floor(prandom(8, p.random(30)))
		ss = p.width / cc
		const rows = p.max(1, p.round(p.height / ss))

		backdrop = document.createElement("canvas")
		backdrop.width = p.width
		backdrop.height = p.height
		const bctx = backdrop.getContext("2d")
		if (bctx) {
			bctx.fillStyle = "#DDD3C9"
			bctx.fillRect(0, 0, p.width, p.height)
			bctx.fillStyle = "rgba(0,0,0,0.0784)"
			for (let j = 0; j <= rows; j++) {
				for (let i = 0; i <= cc; i++) {
					bctx.fillRect(
						i * ss - 2 * unit,
						j * ss - 2 * unit,
						3 * unit,
						3 * unit,
					)
				}
			}
		}

		for (let i = 0; i < cc; i++) {
			const x = p.floor(p.random(cc)) * ss
			const y = p.floor(p.random(rows)) * ss
			const halo1 = rcol()
			const halo2 = rcol()
			const rays: Ray[] = []
			for (let j = 0; j < 3; j++) {
				const a1 = p.random(p.TAU)
				const a2 = a1 + p.random(0.2)
				const c1 = rcol()
				const c2 = rcol()
				rays.push({ a1, a2, c1, c2 })
			}
			const discs: [Rgb, Rgb, Rgb] = [rcol(), rcol(), rcol()]
			hubs.push({
				x,
				y,
				halo1,
				halo2,
				rays,
				discs,
				swing: 0,
				swingOffset: 0,
				pulse: 0,
				pulseOffset: 0,
			})
		}

		// Motion only, after all of the still's random calls
		hubs.forEach((h, n) => {
			h.swing = p.random(0.3, 0.6) * (n % 2 === 0 ? 1 : -1)
			h.swingOffset = p.random(p.TAU)
			h.pulse = p.random(0.03, 0.06)
			h.pulseOffset = p.random(p.TAU)
		})
	}

	p.draw = (): void => {
		if (!backdrop) return
		const phase = loopPhase(p)
		ctx.drawImage(backdrop, 0, 0)
		p.noStroke()
		for (const h of hubs) {
			const { x, y } = h
			const grow =
				1 +
				(Math.sin(phase + h.pulseOffset) - Math.sin(h.pulseOffset)) * h.pulse
			arc2(x, y, ss * 10 * grow, ss * 6 * grow, 0, p.TAU, h.halo1, 20, 0)
			arc2(x, y, ss * 5 * grow, ss * 3 * grow, 0, p.TAU, h.halo2, 40, 0)

			const turn =
				(Math.sin(phase + h.swingOffset) - Math.sin(h.swingOffset)) * h.swing
			for (const r of h.rays) {
				const a1 = r.a1 + turn
				const a2 = r.a2 + turn
				arc2(x, y, ss * 10, 0, a1, a2, r.c1, 240, 80)
				arc2(x, y, ss * 10, 0, a1 - 0.1, a2 + 0.1, r.c2, 40, 120)
			}

			// A nearly invisible stroke on the discs
			p.stroke(0, 2)
			p.fill(withAlpha(h.discs[0], 80))
			p.ellipse(x, y, ss * 3, ss * 3)
			p.fill(withAlpha(h.discs[1], 255))
			p.ellipse(x, y, ss, ss)
			p.fill(withAlpha(h.discs[2], 255))
			p.ellipse(x, y, ss * 0.5, ss * 0.5)
			p.noStroke()
		}
	}

	// Ring sector whose alpha fades from alp1 at diameter s1 to alp2 at diameter s2
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		a1: number,
		a2: number,
		col: Rgb,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const inner = Math.min(r1, r2)
		const outer = Math.max(r1, r2)
		const gradient = ctx.createRadialGradient(x, y, inner, x, y, outer)
		gradient.addColorStop(0, rgba(col, r1 < r2 ? alp1 : alp2))
		gradient.addColorStop(1, rgba(col, r1 < r2 ? alp2 : alp1))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, outer, a1, a2)
		if (inner > 0) ctx.arc(x, y, inner, a2, a1, true)
		else ctx.lineTo(x, y)
		ctx.closePath()
		ctx.fill()
	}

	const rgba = (col: Rgb, alpha: number): string =>
		`rgba(${col[0]},${col[1]},${col[2]},${alpha / 255})`

	const withAlpha = (col: Rgb, alpha: number): p5.Color =>
		p.color(col[0], col[1], col[2], alpha)

	const rcol = (): Rgb => rgbColors[p.floor(p.random(rgbColors.length))]

	// random(low, high) that returns low when high is not above it
	const prandom = (low: number, high: number): number => {
		return low >= high ? low : p.random(low, high)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "baclares/baclares_motion",
	})
}

new p5(sketch)
