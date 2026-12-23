import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import fontUrl from "./Chivo-Bold.ttf?url"

// The Processing sketch was 960 x 960 with Chivo Bold at 96 px on a 96 px grid
const DESIGN_SIZE = 960
const CELL = 96
const LETTERS = "ABCDEFGHIJKLMNÑOPQRSTUVWXYZ"

// A grid of letters, each smeared in one of four directions, beside a colored band with the
// seed, all in one random hue (HSB, as in the original), then a paper texture over every pixel.
// The grid grows with the canvas instead of staying 9 x 9.
const sketch = (p: p5) => {
	let seed: number
	let font: p5.Font

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		font = await p.loadFont(fontUrl)
		seed = p.floor(p.random(999999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.min(p.width, p.height) / DESIGN_SIZE
		const designWidth = p.width / unit
		const designHeight = p.height / unit

		p.colorMode(p.HSB, 360, 100, 100, 255)
		const h = p.random(360)
		p.background((h + p.random(30)) % 360, 18, 78)

		p.push()
		p.scale(unit)
		p.noStroke()
		p.fill(h, 60, 100)
		p.rect(0, 0, 40, designHeight)

		p.textFont(font)
		p.push()
		p.translate(22, designHeight / 2)
		p.rotate(p.HALF_PI)
		const label = `Serie: 1   Seed ${p.nf(seed, 9)}`
		p.random(999999999)
		p.textAlign(p.CENTER, p.CENTER)
		p.textSize(32)
		p.fill(h, 18, 78)
		p.text(label, 0, 0)
		p.fill(h, 18, 78, 30)
		for (let j = 0; j < 8; j++) {
			p.text(label, p.random(-2, 2), p.random(-2, 2))
		}
		p.pop()

		p.textSize(96)
		const cols = p.floor((designWidth - 40) / CELL - 0.25)
		const rows = p.floor(designHeight / CELL - 0.5)
		const x0 = 40 + (designWidth - 40 - (cols - 1) * CELL) / 2
		const y0 = (designHeight - (rows - 1) * CELL) / 2
		p.random(p.TWO_PI)
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				const x = x0 + i * CELL
				const y = y0 + j * CELL
				let letter = LETTERS.charAt(p.floor(p.random(LETTERS.length)))
				if (p.random(1) < 0.05) letter = " "
				p.fill(h, 60, 100, p.random(210, 256))
				p.text(letter, x, y)

				p.fill(h, 60, 100, 6)
				const dd = p.random(80)
				const dir = p.floor(p.random(4)) * p.HALF_PI
				for (let k = 1; k < dd; k++) {
					p.text(letter, x + p.cos(dir) * k, y + p.sin(dir) * k)
				}
			}
		}
		p.pop()
		p.colorMode(p.RGB, 255)

		paper(p.random(2.5, 5) * unit * p.pixelDensity())
	}

	// Darkens toward the edge of each d-pixel cell and sprinkles gray noise
	const paper = (d: number): void => {
		const rand = mulberry32(p.floor(p.random(2 ** 31)))
		p.loadPixels()
		const pixels = p.pixels
		const pw = p.width * p.pixelDensity()
		const ph = p.height * p.pixelDensity()
		for (let j = 0; j < ph; j++) {
			for (let i = 0; i < pw; i++) {
				const index = (j * pw + i) * 4
				const v = (Math.max(i % d, j % d) / d) ** 0.9 * 0.05
				const gray = rand() * 255
				const t = rand() * 0.02 * rand()
				for (let c = 0; c < 3; c++) {
					const dark = pixels[index + c] * (1 - v)
					pixels[index + c] = dark + (gray - dark) * t
				}
			}
		}
		p.updatePixels()
	}

	const mulberry32 = (start: number): (() => number) => {
		let state = start
		return (): number => {
			state = (state + 0x6d2b79f5) | 0
			let t = Math.imul(state ^ (state >>> 15), 1 | state)
			t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
			return ((t ^ (t >>> 14)) >>> 0) / 4294967296
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999999))
			generate()
		},
		algorithmName: "texturegridtext",
	})
}

new p5(sketch)
