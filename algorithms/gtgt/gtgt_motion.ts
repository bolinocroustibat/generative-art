import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of gtgt: the same grid of squares, each with a gradient triangle on top. The
// noise that picks the triangle's diagonal is sampled along a small circle, so the triangles
// flip one by one as the field drifts. The grid is drawn twice, once with every triangle on each
// diagonal; a frame copies each tile whose diagonal changed from the matching picture. At time 0
// it is the still's picture; it loops.

// Drawn in a 960 px wide space
const DESIGN_SIZE = 960
// Radius of the circle the noise follows, in noise units
const FLOW = 0.25

type Tile = {
	// The noise point of the tile, and the tile's rectangle in canvas pixels
	nx: number
	ny: number
	x: number
	y: number
	w: number
	h: number
	// The diagonal on screen: 0 or 1, -1 before the first frame
	shown: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let tiles: Tile[] = []
	// The grid with every triangle on its first diagonal, and on its second
	let layers: HTMLCanvasElement[] = []
	let lastPhase = -1
	let ready = false

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		ready = false
		p.randomSeed(seed)
		p.noiseSeed(seed)

		const unit = p.min(p.width, p.height) / DESIGN_SIZE
		const virtualWidth = p.width / unit
		const virtualHeight = p.height / unit

		const div = p.floor(p.random(2, 100))
		const ss = DESIGN_SIZE / div
		const cols = p.ceil(virtualWidth / ss)
		const rows = p.ceil(virtualHeight / ss)

		const det = p.random(0.1)
		const des = p.random(10000)

		layers = [0, 1].map(() => {
			const canvas = document.createElement("canvas")
			canvas.width = p.width
			canvas.height = p.height
			return canvas
		})
		const contexts = layers.map((canvas) => {
			const ctx = canvas.getContext("2d")
			if (!ctx) throw new Error("Canvas 2D is not available")
			ctx.fillStyle = "#000"
			ctx.fillRect(0, 0, p.width, p.height)
			ctx.scale(unit, unit)
			return ctx
		})

		tiles = []
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				const xx = i * ss
				const yy = j * ss
				const c1 = rcol()
				let c2 = rcol()
				while (colors.length > 1 && c1 === c2) c2 = rcol()
				const mid = p.lerpColor(p.color(c2), p.color(c1), 0.5).toString()

				contexts.forEach((ctx, diagonal) => {
					ctx.fillStyle = c1
					ctx.fillRect(xx, yy, ss + 0.5, ss + 0.5)
					// Both triangles share the top edge in c2 and fade to the mix at the bottom
					const gradient = ctx.createLinearGradient(0, yy, 0, yy + ss + 0.5)
					gradient.addColorStop(0, c2)
					gradient.addColorStop(1, mid)
					ctx.fillStyle = gradient
					ctx.beginPath()
					ctx.moveTo(xx, yy)
					ctx.lineTo(xx + ss + 0.5, yy)
					if (diagonal === 0) ctx.lineTo(xx, yy + ss + 0.5)
					else ctx.lineTo(xx + ss + 0.5, yy + ss)
					ctx.closePath()
					ctx.fill()
				})

				// Edges from the tile indices, so that neighbours share them exactly
				const x = Math.floor(i * ss * unit)
				const y = Math.floor(j * ss * unit)
				tiles.push({
					nx: des + xx * det,
					ny: des + yy * det,
					x,
					y,
					w: Math.floor((i + 1) * ss * unit) - x,
					h: Math.floor((j + 1) * ss * unit) - y,
					shown: -1,
				})
			}
		}
		lastPhase = -1
		ready = true
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	p.draw = (): void => {
		if (!ready) return
		const phase = loopPhase(p)
		if (phase === lastPhase) return
		lastPhase = phase
		const dx = FLOW * Math.sin(phase)
		const dz = FLOW * (1 - Math.cos(phase))
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		for (const tile of tiles) {
			const diagonal = p.noise(tile.nx + dx, tile.ny, dz) < 0.5 ? 0 : 1
			if (diagonal === tile.shown) continue
			tile.shown = diagonal
			const { x, y, w, h } = tile
			ctx.drawImage(layers[diagonal], x, y, w, h, x, y, w, h)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "gtgt_motion",
	})
}

new p5(sketch)
