import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of gradients: the same horizontal bands of stepped gradients. Each band's colour
// offset goes out by a fifth to two fifths of a colour, with its own amount and direction, and
// comes back by the end of the loop, so the stripes drift slowly sideways and return. At time 0
// it is the still's picture; it loops.

type Rgb = [number, number, number]

type Band = {
	cw: number
	ic: number
	dc: number
	palette: Rgb[]
	// How far the colour offset goes, in colours, at mid-loop (its sign gives the direction)
	swing: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let bands: Band[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	// Fisher-Yates shuffle driven by p.random
	const shuffleArray = <T>(array: T[]): void => {
		for (let i = array.length; i > 1; i--) {
			const j = p.floor(p.random(i))
			const tmp = array[j]
			array[j] = array[i - 1]
			array[i - 1] = tmp
		}
	}

	const build = (): void => {
		p.randomSeed(seed)
		const palette = colors.slice()
		const ch = p.floor(p.random(3, 10))
		bands = []
		for (let j = 0; j < ch; j++) {
			const cw = p.floor(p.random(30, 100))
			const ic = p.random(palette.length)
			const dc = p.random(palette.length) * p.random(1) * p.random(1)
			shuffleArray(palette)
			bands.push({
				cw,
				ic,
				dc,
				palette: palette.map((hex): Rgb => {
					const c = p.color(hex)
					return [p.red(c), p.green(c), p.blue(c)]
				}),
				swing: 0,
			})
		}
		// Motion only, after every random call of the still
		for (const band of bands) {
			band.swing = p.random(0.2, 0.4) * (p.random(1) < 0.5 ? -1 : 1)
		}
	}

	// Colour at a fractional palette index, blended between its two neighbours
	const getColor = (palette: Rgb[], value: number): string => {
		const n = palette.length
		const v = Math.abs(value) % n
		const c1 = palette[Math.floor(v) % n]
		const c2 = palette[Math.floor(v + 1) % n]
		const t = v % 1
		const r = Math.round(c1[0] + (c2[0] - c1[0]) * t)
		const g = Math.round(c1[1] + (c2[1] - c1[1]) * t)
		const b = Math.round(c1[2] + (c2[2] - c1[2]) * t)
		return `rgb(${r},${g},${b})`
	}

	p.draw = (): void => {
		if (bands.length === 0) return
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const loop = loopPhase(p)
		ctx.fillStyle = "#000"
		ctx.fillRect(0, 0, p.width, p.height)
		const sh = p.height / bands.length
		for (let j = 0; j < bands.length; j++) {
			const band = bands[j]
			// n is added so the index stays positive
			const n = band.palette.length
			const offset = band.ic + n + ((1 - Math.cos(loop)) / 2) * band.swing
			const sw = p.width / band.cw
			for (let i = 0; i < band.cw; i++) {
				ctx.fillStyle = getColor(band.palette, offset + band.dc * i)
				// A hair wider than the cell, so antialiasing leaves no seams
				ctx.fillRect(i * sw, j * sh, sw + 0.5, sh + 0.5)
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "gradients_motion",
	})
}

new p5(sketch)
