import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

// The original tried 10 000 000 random rects; trying stops once every cell is taken
const ATTEMPTS = 10000000

// The linear congruential generator of p5's random(), inlined: the attempts and the grain draw
// tens of millions of numbers, and p.random() costs several times more per call
const LCG_M = 4294967296
const LCG_A = 1664525
const LCG_C = 1013904223

// A grid packed with non-overlapping rects, each filled with a finer grid of blended colors
const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []
	let state = 0
	// Same sequence as p.random() after p.randomSeed(seed)
	const rand = (): number => {
		state = (LCG_A * state + LCG_C) % LCG_M
		return state / LCG_M
	}
	const randRange = (min: number, max: number): number =>
		rand() * (max - min) + min

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		const colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		state = seed >>> 0
		p.background(240)
		noisee(5)

		// The grid counts sub cells along the short side, and as many as fit along the long one
		const sub = Math.floor(randRange(3, 50))
		const ss = p.min(p.width, p.height) / sub
		const cols = p.ceil(p.width / ss)
		const rows = p.ceil(p.height / ss)
		p.noFill()
		p.strokeWeight(2)
		p.stroke(255, 10)
		p.rect(0, 0, p.width, p.height)
		p.strokeWeight(1)
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				p.rect(i * ss, j * ss, ss, ss)
			}
		}

		const taken = new Uint8Array(cols * rows)
		let free = cols * rows
		const isFree = (x: number, y: number, w: number, h: number): boolean => {
			for (let j = y; j < y + h; j++) {
				for (let i = x; i < x + w; i++) {
					if (taken[j * cols + i]) return false
				}
			}
			return true
		}

		// Hundreds of thousands of cells: filled on the 2D context, without p5's per-call overhead
		const ctx = p.drawingContext as CanvasRenderingContext2D
		// A closed path, as p.rect() draws it: ctx.fillRect() antialiases the edges differently
		const fillRect = (x: number, y: number, w: number, h: number): void => {
			ctx.beginPath()
			ctx.moveTo(x, y)
			ctx.lineTo(x + w, y)
			ctx.lineTo(x + w, y + h)
			ctx.lineTo(x, y + h)
			ctx.closePath()
			ctx.fill()
		}
		for (let c = 0; c < ATTEMPTS && free > 0; c++) {
			const x = Math.floor(rand() * cols)
			const y = Math.floor(rand() * rows)
			const w = Math.floor(randRange(1, cols - x))
			const h = Math.floor(randRange(1, rows - y))
			// random(1, 1) is 1: the last row and column still get 1-cell rects
			const rw = Math.max(1, w)
			const rh = Math.max(1, h)
			if (!isFree(x, y, rw, rh)) continue

			for (let j = y; j < y + rh; j++) {
				for (let i = x; i < x + rw; i++) taken[j * cols + i] = 1
			}
			free -= rw * rh
			// p5 truncates color channels
			const gray = Math.floor(rand() * 256)
			ctx.fillStyle = `rgba(${gray}, ${gray}, ${gray}, ${40 / 255})`
			fillRect(ss * x, ss * y, rw * ss, rh * ss)

			const subb = Math.floor(randRange(3, 10))
			const sss = ss / subb
			for (let j = 0; j < rh * subb; j++) {
				for (let i = 0; i < rw * subb; i++) {
					ctx.fillStyle = getColor(rand() * 4)
					fillRect(ss * x + i * sss, ss * y + j * sss, sss, sss)
				}
			}
		}

		noisee(2)
		noisee(5)
	}

	// Adds a little grain to every pixel
	const noisee = (v: number): void => {
		p.loadPixels()
		const px = p.pixels
		for (let i = 0; i < px.length; i += 4) {
			const bri = randRange(-v, v)
			px[i] += bri
			px[i + 1] += bri
			px[i + 2] += bri
		}
		p.updatePixels()
	}

	// Palette color at a fractional position, blending neighbors; channels truncated, as p5 does
	const getColor = (value: number): string => {
		const n = rgbColors.length
		const v = value % n
		const c1 = rgbColors[Math.floor(v) % n]
		const c2 = rgbColors[Math.floor(v + 1) % n]
		const t = v % 1
		return `rgb(${Math.floor(c1[0] + (c2[0] - c1[0]) * t)}, ${Math.floor(c1[1] + (c2[1] - c1[1]) * t)}, ${Math.floor(c1[2] + (c2[2] - c1[2]) * t)})`
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "quadiiies",
	})
}

new p5(sketch)
