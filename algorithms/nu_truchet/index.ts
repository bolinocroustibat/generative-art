import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Truchet tiles at several scales. The canvas is split into large squares, subdivided as a
// quadtree where the noise is high. Each square is a tile: two quarter-ring bands around
// opposite corners, turned one of two ways, with thin lines following the bands and dots
// in the free corners. Tiles in the same area share colors, so the bands of neighbouring
// tiles join into long ribbons; a thin grout line separates the tiles.

type Tile = { x: number; y: number; s: number; depth: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const u = p.height / 960
		const palette = p.shuffle([...colors])
		const grout = palette[0]
		const inks = palette.length > 2 ? palette.slice(1) : palette

		ctx.fillStyle = grout
		ctx.fillRect(0, 0, p.width, p.height)

		// Quadtree: subdivide where the noise is high, more rarely at each depth
		const rows = p.random([2, 3, 4])
		const size = p.height / rows
		const cols = Math.ceil(p.width / size)
		const offsetX = (p.width - cols * size) / 2
		const det = p.random(0.0015, 0.004) / u
		const maxDepth = p.random([3, 4, 4, 5])
		const tiles: Tile[] = []
		const split = (t: Tile): void => {
			const n = p.noise((t.x + t.s / 2) * det, (t.y + t.s / 2) * det)
			const chance = n * 1.5 - t.depth * 0.18
			const small = t.s / 2 < 24 * u
			if (t.depth < maxDepth && !small && p.random(1) < chance) {
				const h = t.s / 2
				for (const [dx, dy] of [
					[0, 0],
					[h, 0],
					[0, h],
					[h, h],
				]) {
					split({ x: t.x + dx, y: t.y + dy, s: h, depth: t.depth + 1 })
				}
			} else {
				tiles.push(t)
			}
		}
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				split({ x: offsetX + i * size, y: j * size, s: size, depth: 0 })
			}
		}

		// Color pairs by area: a slow noise picks the background, the band takes the next
		const colorDet = p.random(0.0006, 0.0015) / u
		const flipDet = p.random(0.004, 0.012) / u
		for (const t of tiles) {
			const cx = t.x + t.s / 2
			const cy = t.y + t.s / 2
			const k = Math.floor(
				p.noise(100 + cx * colorDet, 100 + cy * colorDet) * inks.length * 2,
			)
			// Inverted colors at odd depths, as in multi-scale Truchet patterns
			const swap = t.depth % 2 === 1
			const bg = inks[(k + (swap ? 1 : 0)) % inks.length]
			const fg = inks[(k + (swap ? 0 : 1)) % inks.length]
			const accent = inks[(k + 2) % inks.length]
			// Orientation: mostly random, in runs where a fast noise is high
			const turn =
				p.noise(200 + cx * flipDet, 200 + cy * flipDet) > 0.5 !==
				p.random(1) < 0.25
			// Grout thinner around small tiles
			const gap = Math.max(0.5, Math.min(2 * u, t.s * 0.02))
			drawTile(ctx, t, bg, fg, accent, turn, gap, u)
		}
	}

	const drawTile = (
		ctx: CanvasRenderingContext2D,
		t: Tile,
		bg: string,
		fg: string,
		accent: string,
		turn: boolean,
		gap: number,
		u: number,
	): void => {
		const x = t.x + gap / 2
		const y = t.y + gap / 2
		const s = t.s - gap
		ctx.save()
		ctx.beginPath()
		ctx.rect(x, y, s, s)
		ctx.clip()
		ctx.fillStyle = bg
		ctx.fillRect(x, y, s, s)

		// The two corners the bands turn around, and the two left free
		const corners: [number, number][] = turn
			? [
					[x, y],
					[x + s, y + s],
				]
			: [
					[x + s, y],
					[x, y + s],
				]
		const free: [number, number][] = turn
			? [
					[x + s, y],
					[x, y + s],
				]
			: [
					[x, y],
					[x + s, y + s],
				]

		const inner = s / 3
		const outer = (2 * s) / 3
		for (const [cx, cy] of corners) {
			ctx.beginPath()
			ctx.arc(cx, cy, outer, 0, p.TWO_PI)
			ctx.arc(cx, cy, inner, 0, p.TWO_PI, true)
			ctx.fillStyle = fg
			ctx.fill()
			// Lines along the band
			const lines = Math.max(1, Math.round(s / (18 * u)))
			ctx.strokeStyle = bg
			ctx.globalAlpha = 0.35
			ctx.lineWidth = Math.max(0.5, s * 0.008)
			for (let i = 1; i <= lines; i++) {
				const r = inner + ((outer - inner) * i) / (lines + 1)
				ctx.beginPath()
				ctx.arc(cx, cy, r, 0, p.TWO_PI)
				ctx.stroke()
			}
			ctx.globalAlpha = 1
			// Small dot where the band's corner was
			ctx.beginPath()
			ctx.arc(cx, cy, s / 9, 0, p.TWO_PI)
			ctx.fillStyle = accent
			ctx.fill()
		}
		for (const [cx, cy] of free) {
			ctx.beginPath()
			ctx.arc(cx, cy, s / 6, 0, p.TWO_PI)
			ctx.fillStyle = fg
			ctx.fill()
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_truchet",
	})
}

new p5(sketch)
