import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

// The original tried 10 000 000 random rects; trying stops once every cell is taken
const ATTEMPTS = 10000000

// A grid packed with non-overlapping rects, each filled with a finer grid of blended colors
const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []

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
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(240)
		noisee(5)

		// The grid counts sub cells along the short side, and as many as fit along the long one
		const sub = p.floor(p.random(3, 50))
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

		p.noStroke()
		for (let c = 0; c < ATTEMPTS && free > 0; c++) {
			const x = p.floor(p.random(cols))
			const y = p.floor(p.random(rows))
			const w = p.floor(p.random(1, cols - x))
			const h = p.floor(p.random(1, rows - y))
			// random(1, 1) is 1: the last row and column still get 1-cell rects
			const rw = p.max(1, w)
			const rh = p.max(1, h)
			if (!isFree(x, y, rw, rh)) continue

			for (let j = y; j < y + rh; j++) {
				for (let i = x; i < x + rw; i++) taken[j * cols + i] = 1
			}
			free -= rw * rh
			p.fill(p.random(256), 40)
			p.rect(ss * x, ss * y, rw * ss, rh * ss)

			const subb = p.floor(p.random(3, 10))
			const sss = ss / subb
			for (let j = 0; j < rh * subb; j++) {
				for (let i = 0; i < rw * subb; i++) {
					p.fill(getColor(p.random(4)))
					p.rect(ss * x + i * sss, ss * y + j * sss, sss, sss)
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
			const bri = p.random(-v, v)
			px[i] += bri
			px[i + 1] += bri
			px[i + 2] += bri
		}
		p.updatePixels()
	}

	// Palette color at a fractional position, blending neighbors
	const getColor = (value: number): p5.Color => {
		const n = rgbColors.length
		const v = value % n
		const c1 = rgbColors[Math.floor(v) % n]
		const c2 = rgbColors[Math.floor(v + 1) % n]
		const t = v % 1
		return p.color(
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		)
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
