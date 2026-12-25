import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers"

// A grid of paper tiles over a colored ground. Each tile shows rings of its own, and windows
// onto rings drawn across the whole canvas: the share of the two changes with the seed.
const PAPER = "#F2F2EB"

type Ring = {
	x: number
	y: number
	diameter: number
	weight: number
	color: string
	filled: boolean
	echoes: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const pick = (palette: string[]): string =>
		palette[p.floor(p.random(palette.length))]

	// A ring, sometimes a filled disc, sometimes with thinner concentric echoes inside
	const drawRing = (ring: Ring): void => {
		if (ring.filled) {
			p.noStroke()
			p.fill(ring.color)
			p.circle(ring.x, ring.y, ring.diameter)
			return
		}
		p.noFill()
		p.stroke(ring.color)
		for (let k = 0; k <= ring.echoes; k++) {
			p.strokeWeight(ring.weight * (1 - k * 0.25))
			p.circle(ring.x, ring.y, ring.diameter * (1 - k * 0.22))
		}
	}

	const makeRing = (
		x: number,
		y: number,
		diameter: number,
		scale: number,
		palette: string[],
		fillChance: number,
		echoChance: number,
	): Ring => ({
		x,
		y,
		diameter,
		weight: scale * p.random(0.02, 0.05),
		color: pick(palette),
		filled: p.random(1) < fillChance,
		echoes: p.random(1) < echoChance ? p.floor(p.random(1, 4)) : 0,
	})

	// White grain with a random alpha on every pixel, as on paper
	const grain = (amount: number): void => {
		const image = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height)
		const data = image.data
		for (let i = 0; i < data.length; i += 4) {
			const a = (p.random(amount) * p.random(1)) / 255
			data[i] += (255 - data[i]) * a
			data[i + 1] += (255 - data[i + 1]) * a
			data[i + 2] += (255 - data[i + 2]) * a
		}
		ctx.putImageData(image, 0, 0)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		const ground = pick(colors)
		// The rings avoid the ground color when the palette has others
		const inks = colors.length > 1 ? colors.filter((c) => c !== ground) : colors
		p.background(ground)

		// The grid: square tiles with gaps an eighth of their size, centered on the canvas
		const cols = p.floor(p.random(2, 8))
		const margin = p.min(p.width, p.height) * p.random(0.04, 0.08)
		const tile = (p.width - 2 * margin) / (cols + (cols - 1) / 8)
		const gap = tile / 8
		const rows = p.max(1, p.floor((p.height - 2 * margin + gap) / (tile + gap)))
		const gridW = cols * tile + (cols - 1) * gap
		const gridH = rows * tile + (rows - 1) * gap
		const left = (p.width - gridW) / 2
		const top = (p.height - gridH) / 2

		const globalShare = p.random(1) < 0.25 ? 0 : p.random(0.2, 1)
		const fillChance = p.random(1) < 0.6 ? 0 : p.random(0.05, 0.3)
		const echoChance = p.random(1) < 0.5 ? 0 : p.random(0.1, 0.5)
		const ringsPerTile = p.floor(p.random(4, 12))
		const dotsPerTile = p.floor(p.random(10, 30))

		// Rings across the whole canvas, seen through every tile
		const span = p.max(p.width, p.height)
		const globalRings: Ring[] = []
		const globalCount = p.floor(cols * rows * ringsPerTile * globalShare * 0.5)
		for (let i = 0; i < globalCount; i++) {
			globalRings.push(
				makeRing(
					p.random(p.width),
					p.random(p.height),
					span * p.random(0.05, 0.6),
					tile,
					inks,
					fillChance,
					echoChance,
				),
			)
		}

		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				const x = left + i * (tile + gap)
				const y = top + j * (tile + gap)

				p.noStroke()
				p.fill(PAPER)
				p.rect(x, y, tile, tile)

				ctx.save()
				ctx.beginPath()
				ctx.rect(x, y, tile, tile)
				ctx.clip()

				p.noStroke()
				for (let k = 0; k < dotsPerTile; k++) {
					p.fill(pick(inks))
					p.circle(
						x + p.random(tile),
						y + p.random(tile),
						tile * p.random(0.003, 0.012),
					)
				}
				for (const ring of globalRings) drawRing(ring)
				const own = p.round(ringsPerTile * (1 - globalShare))
				for (let k = 0; k < own; k++) {
					const ang = p.random(p.TWO_PI)
					const dist = tile * p.random(0.19, 0.75)
					drawRing(
						makeRing(
							x + tile / 2 + p.cos(ang) * dist,
							y + tile / 2 + p.sin(ang) * dist,
							tile * p.random(0.19, 1),
							tile,
							inks,
							fillChance,
							echoChance,
						),
					)
				}
				ctx.restore()

				p.noFill()
				p.stroke(0, 12)
				p.strokeWeight(1)
				p.rect(x + 0.5, y + 0.5, tile, tile)
			}
		}

		grain(22)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "circulos",
	})
}

new p5(sketch)
