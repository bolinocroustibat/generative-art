import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Each seed fetches a random photo, shaped like the canvas, and redraws it as
// crossing pen hatches: dots are packed tighter where the photo is dark, and
// every stroke stops where the brightness changes, so edges survive.

type Dot = { x: number; y: number; s: number }

// Time spent drawing hatches per frame, in milliseconds
const FRAME_BUDGET = 50
// Side of the squares used to find close dots
const GRID = 10
// Retries when looking for a segment end of similar brightness
const MAX_TRIES = 200

// Pixel area of the photo, whatever the canvas's shape
const PHOTO_AREA = 960 * 960

// A random photo from Lorem Picsum, the same one for a given seed
const loadPhoto = async (
	seed: number,
	width: number,
	height: number,
): Promise<HTMLImageElement> => {
	const img = new Image()
	img.crossOrigin = "anonymous"
	img.src = `https://picsum.photos/seed/${seed}/${width}/${height}`
	await img.decode()
	return img
}

// Drawn when no photo can be loaded (offline): soft blobs of light and shade
const fallbackPhoto = (
	p: p5,
	ctx: CanvasRenderingContext2D,
	width: number,
	height: number,
): void => {
	ctx.fillStyle = "#808080"
	ctx.fillRect(0, 0, width, height)
	for (let i = 0; i < 40; i++) {
		const x = p.random(width)
		const y = p.random(height)
		const r = p.random(0.1, 0.5) * Math.max(width, height)
		const v = Math.floor(p.random(255))
		const g = ctx.createRadialGradient(x, y, 0, x, y, r)
		g.addColorStop(0, `rgba(${v},${v},${v},0.6)`)
		g.addColorStop(1, `rgba(${v},${v},${v},0)`)
		ctx.fillStyle = g
		ctx.fillRect(0, 0, width, height)
	}
}

const sketch = (p: p5) => {
	let seed: number
	let ctx: CanvasRenderingContext2D
	let iw = 0
	let ih = 0
	// HSB brightness (0-255) of every pixel of the photo
	let bright = new Float32Array(0)
	let dots: Dot[] = []
	let cursor = 0
	// The drawing transform, set again each frame because the frame resets it
	let view = new DOMMatrix()
	// Counts generate calls, so a photo that arrives late is dropped
	let generation = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.canvas.dataset.done = "false"

		seed = p.floor(p.random(999999))
		void generate()
	}

	// Loads the seed's photo, shaped like the canvas, and reads its brightness
	const loadBrightness = async (): Promise<void> => {
		iw = Math.round(Math.sqrt((PHOTO_AREA * p.width) / p.height))
		ih = Math.round(PHOTO_AREA / iw)
		const off = document.createElement("canvas")
		off.width = iw
		off.height = ih
		const offCtx = off.getContext("2d")
		if (!offCtx) return
		try {
			offCtx.drawImage(await loadPhoto(seed, iw, ih), 0, 0, iw, ih)
		} catch {
			fallbackPhoto(p, offCtx, iw, ih)
		}
		const data = offCtx.getImageData(0, 0, iw, ih).data
		bright = new Float32Array(iw * ih)
		for (let i = 0; i < iw * ih; i++) {
			bright[i] = Math.max(data[i * 4], data[i * 4 + 1], data[i * 4 + 2])
		}
		// Stretched so the 2nd to 98th percentiles span 0-255: dull photos keep
		// their shapes
		const sorted = bright.slice().sort()
		const lo = sorted[Math.floor(sorted.length * 0.02)]
		const hi = sorted[Math.floor(sorted.length * 0.98)]
		if (hi - lo > 8) {
			const k = 255 / (hi - lo)
			for (let i = 0; i < bright.length; i++) {
				bright[i] = Math.min(255, Math.max(0, (bright[i] - lo) * k))
			}
		}
	}

	// Pixels outside the photo read as black
	const bri = (x: number, y: number): number => {
		const ix = Math.floor(x)
		const iy = Math.floor(y)
		if (ix < 0 || iy < 0 || ix >= iw || iy >= ih) return 0
		return bright[iy * iw + ix]
	}

	const generate = async (): Promise<void> => {
		const run = ++generation
		p.noLoop()
		ctx.canvas.dataset.done = "false"
		p.randomSeed(seed)
		await loadBrightness()
		// A newer seed was asked for while this photo loaded
		if (run !== generation) return
		p.randomSeed(seed)
		p.noiseSeed(seed)

		// Drawn in the photo's pixel space, which has the canvas's shape
		const unit = Math.min(p.width / iw, p.height / ih)
		const density = ctx.canvas.width / p.width
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.fillStyle = "#faf9f7"
		ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
		ctx.setTransform(
			unit * density,
			0,
			0,
			unit * density,
			((p.width - iw * unit) / 2) * density,
			((p.height - ih * unit) / 2) * density,
		)
		view = ctx.getTransform()
		ctx.lineWidth = 1
		ctx.strokeStyle = "rgba(0,0,0,0.549)"

		// Dots packed tighter where the photo is dark
		const detSca = 0.01
		dots = []
		const cols = Math.ceil(iw / GRID)
		const rows = Math.ceil(ih / GRID)
		const grid: Dot[][] = Array.from({ length: cols * rows }, () => [])
		for (let i = 0; i < 1400000; i++) {
			const x = p.random(iw)
			const y = p.random(ih)
			let s = p.noise(x * detSca, y * detSca) ** 2.2 * 40 + 40
			s *= p.map(bri(x, y) / 255, 0, 1, 0.07, 0.12)
			const gx = Math.min(cols - 1, Math.floor(x / GRID))
			const gy = Math.min(rows - 1, Math.floor(y / GRID))
			let add = true
			search: for (
				let ny = Math.max(0, gy - 1);
				ny <= Math.min(rows - 1, gy + 1);
				ny++
			) {
				for (
					let nx = Math.max(0, gx - 1);
					nx <= Math.min(cols - 1, gx + 1);
					nx++
				) {
					for (const o of grid[ny * cols + nx]) {
						const r = (s + o.s) * 0.5
						const dx = x - o.x
						const dy = y - o.y
						if (dx * dx + dy * dy < r * r) {
							add = false
							break search
						}
					}
				}
			}
			if (add) {
				const d = { x, y, s }
				dots.push(d)
				grid[gy * cols + gx].push(d)
			}
		}

		// Kept for the random sequence: these offsets are not used by the hatching
		p.random(1000)
		p.random(1000)
		p.random(1000)
		p.random(1000)

		cursor = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	// Parallel strokes across a dot, each end pulled in until it lands on a
	// pixel of similar brightness
	const lines = (
		x: number,
		y: number,
		s: number,
		c: number,
		a: number,
	): void => {
		let r = s * 0.5
		const a2 = a + p.HALF_PI
		const er = r * 0.08
		const dd = 0.5 * ((c + 1) % 2)
		const b = bri(x, y)
		r = p.map(b, 0, 255, r * 1.1, r * 0.8)
		for (let i = 0; i < c; i++) {
			let r1 = r
			let x1 = x
			let y1 = y
			let tries = 0
			do {
				r1 *= p.random(0.5, 0.9)
				x1 = x + Math.cos(a + Math.PI) * r1 + p.random(-er, er)
				y1 = y + Math.sin(a + Math.PI) * r1 + p.random(-er, er)
			} while (Math.abs(b - bri(x1, y1)) > 30 && ++tries < MAX_TRIES)
			let r2 = r
			let x2 = x
			let y2 = y
			tries = 0
			do {
				r2 *= p.random(0.5, 0.9)
				x2 = x + Math.cos(a) * r2 + p.random(-er, er)
				y2 = y + Math.sin(a) * r2 + p.random(-er, er)
			} while (Math.abs(b - bri(x2, y2)) > 30 && ++tries < MAX_TRIES)
			const off = (s * (i - c / 2 + dd)) / c
			const dx = Math.cos(a2) * off
			const dy = Math.sin(a2) * off
			ctx.beginPath()
			ctx.moveTo(dx + x1, dy + y1)
			ctx.lineTo(dx + x2, dy + y2)
			ctx.stroke()
		}
	}

	// Up to three crossing hatches per dot, more of them where the photo is dark
	const hatch = (d: Dot): void => {
		const detAng = 0.002
		const b = bri(d.x, d.y)
		const sep = 0.6 + (b / 256) ** 1.7 * 4.5
		const c = Math.floor(d.s / sep)
		const a = p.noise(d.x * detAng, d.y * detAng) * p.TAU * 2
		const ss = d.s * 1.8
		const er1 = 0.5
		const er2 = 0.5
		if (b < 250) {
			lines(d.x + p.random(-er1, er1), d.y + p.random(-er1, er1), ss, c, a)
		}
		if (b < 240) {
			lines(
				d.x + p.random(-er1, er1),
				d.y + p.random(-er1, er1),
				ss,
				c,
				a - p.TAU * (2 / 3) + p.random(-er2, er2),
			)
		}
		if (b < 230) {
			lines(
				d.x + p.random(-er1, er1),
				d.y + p.random(-er1, er1),
				ss,
				c,
				a + p.TAU * (2 / 3) + p.random(-er2, er2),
			)
		}
	}

	p.draw = (): void => {
		if (cursor >= dots.length) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		ctx.setTransform(view)
		ctx.lineWidth = 1
		ctx.strokeStyle = "rgba(0,0,0,0.549)"
		const start = performance.now()
		while (cursor < dots.length && performance.now() - start < FRAME_BUDGET) {
			const end = Math.min(dots.length, cursor + 200)
			for (; cursor < end; cursor++) hatch(dots[cursor])
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			void generate()
		},
		algorithmName: "photohatch",
	})
}

new p5(sketch)
