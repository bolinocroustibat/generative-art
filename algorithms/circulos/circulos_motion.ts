import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of circulos: the same paper tiles over a colored ground. The rings drawn across
// the whole canvas drift on small circles, seen through every tile, and each tile's own rings
// swing about the tile's center, clipped to it. At time 0 it is the still's picture; it loops.
const PAPER = "#F2F2EB"

type Ring = {
	x: number
	y: number
	diameter: number
	weight: number
	color: string
	filled: boolean
	echoes: number
	// Motion: radius and phase of the drift, or swing about the tile's center
	drift: number
	offset: number
}

// A tile's own ring sits at an angle and distance from the tile's center
type OwnRing = Ring & { ang: number; dist: number }

type Tile = { x: number; y: number; own: OwnRing[] }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let tiles: Tile[] = []
	let globalRings: Ring[] = []
	let tileSize = 0
	// The ground, the paper and its dots, which stay still
	let base: HTMLCanvasElement | null = null
	// The rings across the whole canvas, redrawn each frame and shown through the tiles
	let layer: HTMLCanvasElement | null = null
	// White grain with a random alpha on every pixel, as on paper
	let grainLayer: HTMLCanvasElement | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const pick = (palette: string[]): string =>
		palette[p.floor(p.random(palette.length))]

	const makeCanvas = (): HTMLCanvasElement => {
		const canvas = document.createElement("canvas")
		canvas.width = p.width
		canvas.height = p.height
		return canvas
	}

	// A ring, sometimes a filled disc, sometimes with thinner concentric echoes inside
	const drawRing = (
		ctx: CanvasRenderingContext2D,
		ring: Ring,
		x: number,
		y: number,
	): void => {
		if (ring.filled) {
			ctx.fillStyle = ring.color
			ctx.beginPath()
			ctx.arc(x, y, ring.diameter / 2, 0, Math.PI * 2)
			ctx.fill()
			return
		}
		ctx.strokeStyle = ring.color
		for (let k = 0; k <= ring.echoes; k++) {
			ctx.lineWidth = ring.weight * (1 - k * 0.25)
			ctx.beginPath()
			ctx.arc(x, y, (ring.diameter * (1 - k * 0.22)) / 2, 0, Math.PI * 2)
			ctx.stroke()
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
		drift: 0,
		offset: 0,
	})

	// The grain as a white layer: each pixel's alpha is the share of white the still mixes in
	const makeGrain = (amount: number): HTMLCanvasElement => {
		const canvas = makeCanvas()
		const ctx = canvas.getContext("2d") as CanvasRenderingContext2D
		const image = ctx.createImageData(canvas.width, canvas.height)
		const data = image.data
		for (let i = 0; i < data.length; i += 4) {
			data[i] = 255
			data[i + 1] = 255
			data[i + 2] = 255
			data[i + 3] = p.random(amount) * p.random(1)
		}
		ctx.putImageData(image, 0, 0)
		return canvas
	}

	// Stores the tiles and rings, spending the still's random calls in its order
	const build = (): void => {
		p.randomSeed(seed)
		base = makeCanvas()
		layer = makeCanvas()
		const ctx = base.getContext("2d") as CanvasRenderingContext2D
		const ground = pick(colors)
		// The rings avoid the ground color when the palette has others
		const inks = colors.length > 1 ? colors.filter((c) => c !== ground) : colors
		ctx.fillStyle = ground
		ctx.fillRect(0, 0, p.width, p.height)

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
		tileSize = tile

		const globalShare = p.random(1) < 0.25 ? 0 : p.random(0.2, 1)
		const fillChance = p.random(1) < 0.6 ? 0 : p.random(0.05, 0.3)
		const echoChance = p.random(1) < 0.5 ? 0 : p.random(0.1, 0.5)
		const ringsPerTile = p.floor(p.random(4, 12))
		const dotsPerTile = p.floor(p.random(10, 30))

		// Rings across the whole canvas, seen through every tile
		const span = p.max(p.width, p.height)
		globalRings = []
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

		tiles = []
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				const x = left + i * (tile + gap)
				const y = top + j * (tile + gap)

				ctx.fillStyle = PAPER
				ctx.fillRect(x, y, tile, tile)
				ctx.save()
				ctx.beginPath()
				ctx.rect(x, y, tile, tile)
				ctx.clip()
				for (let k = 0; k < dotsPerTile; k++) {
					ctx.fillStyle = pick(inks)
					const dx = x + p.random(tile)
					const dy = y + p.random(tile)
					const d = tile * p.random(0.003, 0.012)
					ctx.beginPath()
					ctx.arc(dx, dy, d / 2, 0, Math.PI * 2)
					ctx.fill()
				}
				ctx.restore()

				const own: OwnRing[] = []
				const count = p.round(ringsPerTile * (1 - globalShare))
				for (let k = 0; k < count; k++) {
					const ang = p.random(p.TWO_PI)
					const dist = tile * p.random(0.19, 0.75)
					const ring = makeRing(
						x + tile / 2 + p.cos(ang) * dist,
						y + tile / 2 + p.sin(ang) * dist,
						tile * p.random(0.19, 1),
						tile,
						inks,
						fillChance,
						echoChance,
					)
					own.push({ ...ring, ang, dist })
				}
				tiles.push({ x, y, own })
			}
		}

		grainLayer = makeGrain(22)

		// Motion only: global rings drift on circles a few hundredths of a tile wide, own rings
		// swing by up to a third of a radian about their tile's center
		for (const ring of globalRings) {
			ring.drift = tile * p.random(0.04, 0.1) * (p.random(1) < 0.5 ? -1 : 1)
			ring.offset = p.random(p.TWO_PI)
		}
		for (const t of tiles) {
			for (const ring of t.own) {
				ring.drift = p.random(0.15, 0.35) * (p.random(1) < 0.5 ? -1 : 1)
				ring.offset = p.random(p.TWO_PI)
			}
		}
	}

	p.draw = (): void => {
		if (!base || !layer || !grainLayer) return
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const phase = loopPhase(p)
		const tile = tileSize

		const lctx = layer.getContext("2d") as CanvasRenderingContext2D
		lctx.clearRect(0, 0, layer.width, layer.height)
		for (const ring of globalRings) {
			const a = phase * Math.sign(ring.drift) + ring.offset
			const r = Math.abs(ring.drift)
			drawRing(
				lctx,
				ring,
				ring.x + r * (Math.cos(a) - Math.cos(ring.offset)),
				ring.y + r * (Math.sin(a) - Math.sin(ring.offset)),
			)
		}

		ctx.save()
		ctx.drawImage(base, 0, 0)
		for (const t of tiles) {
			ctx.save()
			ctx.beginPath()
			ctx.rect(t.x, t.y, tile, tile)
			ctx.clip()
			ctx.drawImage(layer, 0, 0)
			const cx = t.x + tile / 2
			const cy = t.y + tile / 2
			for (const ring of t.own) {
				const a =
					ring.ang +
					(Math.sin(phase + ring.offset) - Math.sin(ring.offset)) * ring.drift
				drawRing(
					ctx,
					ring,
					cx + Math.cos(a) * ring.dist,
					cy + Math.sin(a) * ring.dist,
				)
			}
			ctx.restore()
			ctx.strokeStyle = "rgba(0,0,0,0.047)"
			ctx.lineWidth = 1
			ctx.strokeRect(t.x + 0.5, t.y + 0.5, tile, tile)
		}
		ctx.drawImage(grainLayer, 0, 0)
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "circulos_motion",
	})
}

new p5(sketch)
