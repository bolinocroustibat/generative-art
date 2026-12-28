import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space whose stripes are one unit wide, scaled to cover the canvas
const DESIGN_SIZE = 960
// Background gray where no stripe falls
const BACKGROUND = 90

type Square = { x: number; y: number; s: number }

type Stripe = {
	square: number
	k: number
	// Horizontal run: a vertical bar at column k; otherwise a horizontal bar at row k
	hor: boolean
}

type StripedSquare = {
	ic: number
	ddc: number
	// Motion: the wave's phase, how fast it changes along the stripes, and its strength
	phase: number
	slope: number
	amp: number
}

// Moving version of dricula: the same ten layers of striped quadtree squares, with a slow wave of
// color running across the stripes of each square, each at its own pace and direction, so the
// gradients seem to slide. The picture is kept as the stripe that shows at each pixel: a frame only
// recolors the visible stripes and copies them into the canvas. The wave is zero at time 0, so it
// starts on the still's picture, and it loops over 8 s.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgb: number[][] = []
	let squares: StripedSquare[] = []
	// The visible stripes, and for each pixel the index of its stripe (-1: background)
	let visible: Stripe[] = []
	let owner: Int32Array = new Int32Array(0)
	let stripeColors: Uint32Array = new Uint32Array(0)
	let image: ImageData | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		rgb = colors.map((c) => {
			const color = p.color(c)
			return [p.red(color), p.green(color), p.blue(color)]
		})
		seed = p.floor(p.random(999999))
		build()
	}

	// Spends the random calls in the still's order and rasterizes its stripes, in drawing order,
	// into one owner per pixel (sampled at the pixel's center)
	const build = (): void => {
		p.randomSeed(seed)
		const width = p.width
		const height = p.height
		const size = p.max(width, height)
		const unit = size / DESIGN_SIZE

		const stripes: Stripe[] = []
		owner = new Int32Array(width * height).fill(-1)
		squares = []

		const fillRect = (
			x: number,
			y: number,
			w: number,
			h: number,
			id: number,
		): void => {
			const x0 = Math.max(0, Math.ceil(x - 0.5))
			const x1 = Math.min(width, Math.ceil(x + w - 0.5))
			const y0 = Math.max(0, Math.ceil(y - 0.5))
			const y1 = Math.min(height, Math.ceil(y + h - 0.5))
			for (let py = y0; py < y1; py++) {
				owner.fill(id, py * width + x0, py * width + x1)
			}
		}

		for (let j = 0; j < 10; j++) {
			const rects: Square[] = [{ x: 0, y: 0, s: size }]
			const sub = p.floor(p.random(200) * p.random(1))
			for (let i = 0; i < sub; i++) {
				const ind = p.floor(p.random(rects.length))
				const r = rects[ind]
				const ss = r.s * 0.5
				rects.push({ x: r.x, y: r.y, s: ss })
				rects.push({ x: r.x + ss, y: r.y, s: ss })
				rects.push({ x: r.x + ss, y: r.y + ss, s: ss })
				rects.push({ x: r.x, y: r.y + ss, s: ss })
				rects.splice(ind, 1)
			}

			p.random(1)
			for (const r of rects) {
				p.random(colors.length)
				if (p.random(1) < 0.0) continue
				if (p.random(1) < 0.8) {
					const ic = p.random(colors.length)
					const ddc =
						p.random(colors.length) *
						p.random(1) *
						p.random(1) *
						p.random(12) *
						p.random(0.1)
					let hor = p.random(1) < 0.5
					const pr = p.random(-0.1, 0.2)
					const lines = r.s / unit
					const square = squares.length
					squares.push({ ic, ddc, phase: 0, slope: 0, amp: 0 })
					for (let k = 0; k < lines; k++) {
						const id = stripes.length
						stripes.push({ square, k, hor })
						if (hor) fillRect(r.x + k * unit, r.y, unit, r.s, id)
						else fillRect(r.x, r.y + k * unit, r.s, unit, id)
						if (p.random(1) < pr) hor = !hor
					}
				}
			}
		}

		// Motion-only values, drawn after all of the still's
		for (const square of squares) {
			square.phase = p.random(p.TWO_PI)
			square.slope = p.random(0.01, 0.05) * (p.random(1) < 0.5 ? -1 : 1)
			square.amp = p.random(0.15, 0.35)
		}

		// Keep only the stripes that show, renumbered
		const remap = new Int32Array(stripes.length).fill(-1)
		visible = []
		for (let i = 0; i < owner.length; i++) {
			const id = owner[i]
			if (id < 0) continue
			if (remap[id] < 0) {
				remap[id] = visible.length
				visible.push(stripes[id])
			}
			owner[i] = remap[id]
		}
		stripeColors = new Uint32Array(visible.length)
		image = new ImageData(width, height)
	}

	// The palette color at a position along it, packed as little-endian RGBA
	const packColor = (value: number): number => {
		const n = rgb.length
		const v = Math.abs(value) % n
		const c1 = rgb[Math.floor(v % n)]
		const c2 = rgb[Math.floor((v + 1) % n)]
		const t = v % 1
		const r = Math.round(c1[0] + (c2[0] - c1[0]) * t)
		const g = Math.round(c1[1] + (c2[1] - c1[1]) * t)
		const b = Math.round(c1[2] + (c2[2] - c1[2]) * t)
		return (0xff000000 | (b << 16) | (g << 8) | r) >>> 0
	}

	p.draw = (): void => {
		if (!image) return
		const loop = loopPhase(p)

		for (let i = 0; i < visible.length; i++) {
			const stripe = visible[i]
			const square = squares[stripe.square]
			const at = square.phase - stripe.k * square.slope
			const wave = (Math.sin(loop + at) - Math.sin(at)) * square.amp
			stripeColors[i] = packColor(square.ic + square.ddc * stripe.k + wave)
		}

		const pixels = new Uint32Array(image.data.buffer)
		const back =
			(0xff000000 | (BACKGROUND << 16) | (BACKGROUND << 8) | BACKGROUND) >>> 0
		for (let i = 0; i < owner.length; i++) {
			const id = owner[i]
			pixels[i] = id < 0 ? back : stripeColors[id]
		}
		const context = p.drawingContext as CanvasRenderingContext2D
		context.putImageData(image, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "dricula/dricula_motion",
	})
}

new p5(sketch)
