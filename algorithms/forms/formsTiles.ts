// Shared code for the tile variants of forms: 32 white shapes on transparency
// (two rows of 16 in formsTiles.png), tinted and stretched into strokes.
import type p5 from "p5"
import tilesUrl from "./formsTiles.png?url"

export const SPACE = 960
export const COLUMNS = 16
export const ROWS = 2
export { tilesUrl }

export type Tile = HTMLCanvasElement
export type FormPoint = { x: number; y: number; s: number }

// tileSize sets the resolution of each tile (smaller is faster to tint).
export const loadTiles = async (tileSize = 256): Promise<Tile[]> => {
	const img = new Image()
	img.src = tilesUrl
	await img.decode()
	const size = img.width / COLUMNS
	const tiles: Tile[] = []
	for (let j = 0; j < ROWS; j++) {
		for (let i = 0; i < COLUMNS; i++) {
			const c = document.createElement("canvas")
			c.width = tileSize
			c.height = tileSize
			c.getContext("2d")?.drawImage(
				img,
				i * size,
				j * size,
				size,
				size,
				0,
				0,
				tileSize,
				tileSize,
			)
			tiles.push(c)
		}
	}
	return tiles
}

// Tinted copies: the tile's alpha filled with one color. Few distinct colors are cached.
const tintCache = new Map<string, Tile>()
const scratch = document.createElement("canvas")

const tinted = (
	tile: Tile,
	index: number,
	color: string,
	cache: boolean,
): Tile => {
	const key = `${index}:${color}`
	const hit = tintCache.get(key)
	if (hit) return hit
	const c = cache ? document.createElement("canvas") : scratch
	if (c.width !== tile.width) c.width = tile.width
	if (c.height !== tile.height) c.height = tile.height
	const ctx = c.getContext("2d", {
		willReadFrequently: false,
	}) as CanvasRenderingContext2D
	ctx.globalCompositeOperation = "source-over"
	ctx.clearRect(0, 0, c.width, c.height)
	ctx.fillStyle = color
	ctx.fillRect(0, 0, c.width, c.height)
	ctx.globalCompositeOperation = "destination-in"
	ctx.drawImage(tile, 0, 0)
	if (cache && tintCache.size < 1024) tintCache.set(key, c)
	return c
}

export const clearTintCache = (): void => tintCache.clear()

// Draws a tile centered at (x, y), rotated by a, w x h, tinted with color at alpha / 255.
export const drawTile = (
	p: p5,
	tiles: Tile[],
	index: number,
	color: p5.Color | string,
	alpha: number,
	x: number,
	y: number,
	a: number,
	w: number,
	h: number,
	cache = true,
): void => {
	const ctx = p.drawingContext as CanvasRenderingContext2D
	const hex =
		typeof color === "string"
			? color
			: `rgb(${Math.round(p.red(color))},${Math.round(p.green(color))},${Math.round(p.blue(color))})`
	const img = tinted(tiles[index], index, hex, cache)
	ctx.save()
	ctx.globalAlpha = alpha / 255
	ctx.translate(x, y)
	if (a !== 0) ctx.rotate(a)
	ctx.drawImage(img, -w / 2, -h / 2, w, h)
	ctx.restore()
}

// Keeps a candidate only if no kept point lies closer than (s + other.s) * factor.
export class PointSet {
	points: FormPoint[] = []
	private grid = new Map<number, FormPoint[]>()
	private cell: number

	constructor(
		private factor: number,
		maxSize: number,
	) {
		this.cell = Math.max(1, maxSize * 2 * factor)
	}

	add(x: number, y: number, s: number): void {
		const pt = { x, y, s }
		if (this.factor <= 0) {
			this.points.push(pt)
			return
		}
		const cx = Math.floor(x / this.cell)
		const cy = Math.floor(y / this.cell)
		for (let j = cy - 1; j <= cy + 1; j++) {
			for (let i = cx - 1; i <= cx + 1; i++) {
				const bucket = this.grid.get(i * 100003 + j)
				if (!bucket) continue
				for (const o of bucket) {
					const r = (s + o.s) * this.factor
					const dx = x - o.x
					const dy = y - o.y
					if (dx * dx + dy * dy < r * r) return
				}
			}
		}
		const key = cx * 100003 + cy
		const bucket = this.grid.get(key)
		if (bucket) bucket.push(pt)
		else this.grid.set(key, [pt])
		this.points.push(pt)
	}
}

// Scales the 960 x 960 drawing space to cover the canvas, centered.
export const fitSpace = (p: p5): void => {
	const u = Math.max(p.width, p.height) / SPACE
	p.translate((p.width - SPACE * u) / 2, (p.height - SPACE * u) / 2)
	p.scale(u)
}

export const rcol = (p: p5, colors: string[]): p5.Color =>
	p.color(colors[p.floor(p.random(colors.length))])

// One of four colors: c1 or c2 half of the time, c3 or c4 otherwise.
export const pickOfFour = <T>(p: p5, c: T[]): T => {
	if (p.random(1) < 0.5) return p.random(1) < 0.5 ? c[0] : c[1]
	return p.random(1) < 0.5 ? c[2] : c[3]
}

// Plain RGB math for per-shape colors, much faster than color objects.
export type RGB = [number, number, number]

export const hexToRgb = (hex: string): RGB => {
	const v = Number.parseInt(hex.replace("#", "").slice(0, 6), 16)
	return [(v >> 16) & 255, (v >> 8) & 255, v & 255]
}

export const lerpRgb = (a: RGB, b: RGB, t: number): RGB => [
	a[0] + (b[0] - a[0]) * t,
	a[1] + (b[1] - a[1]) * t,
	a[2] + (b[2] - a[2]) * t,
]

export const getRgb = (palette: RGB[], v: number): RGB => {
	const n = palette.length
	const w = Math.abs(v) % n
	return lerpRgb(
		palette[Math.floor(w) % n],
		palette[Math.floor(w + 1) % n],
		w % 1,
	)
}
