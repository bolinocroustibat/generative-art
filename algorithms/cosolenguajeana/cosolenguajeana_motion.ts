import p5 from "p5"
import {
	getCanvasDimensions,
	loopPhase,
	packSprites,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of cosolenguajeana: the same grid of tiles of concentric rings. In each tile
// whose rings carry quarter arcs, the arcs make one whole turn per loop, neighbouring tiles
// turning opposite ways like meshed gears. At time 0 it is the still's picture; it loops.

// Drawn in an 800 x 600 space
const BASE_W = 800
const BASE_H = 600

type RGB = [number, number, number]

// A tile that turns: its center, its rings (outermost first) and where its sprite sits in the atlas
type Tile = {
	x: number
	y: number
	dir: number
	rings: { d: number; disc: string; arc: string }[]
	a1: number
	quarters: number
	w: number
	h: number
	page: number
	sx: number
	sy: number
}

const clamp = (v: number, max: number): number => Math.min(Math.max(v, 0), max)

// HSB on a 0-255 scale, each channel clamped
const toHsb = ([r, g, b]: RGB): RGB => {
	const max = Math.max(r, g, b)
	const min = Math.min(r, g, b)
	const d = max - min
	let hue = 0
	if (d > 0) {
		if (max === r) hue = ((g - b) / d) % 6
		else if (max === g) hue = (b - r) / d + 2
		else hue = (r - g) / d + 4
		hue /= 6
		if (hue < 0) hue += 1
	}
	return [hue * 256, max === 0 ? 0 : (d / max) * 256, max]
}

const fromHsb = ([hh, ss, bb]: RGB): RGB => {
	const hue = (clamp(hh, 256) / 256) * 6
	const s = clamp(ss, 256) / 256
	const v = clamp(bb, 256)
	const i = Math.floor(hue) % 6
	const f = hue - Math.floor(hue)
	const pp = v * (1 - s)
	const q = v * (1 - s * f)
	const t = v * (1 - s * (1 - f))
	const table: RGB[] = [
		[v, t, pp],
		[q, v, pp],
		[pp, v, t],
		[pp, q, v],
		[t, pp, v],
		[v, pp, q],
	]
	return table[i].map((c) => clamp(c, 255)) as RGB
}

const css = ([r, g, b]: RGB): string => `rgb(${r},${g},${b})`

const sketch = (p: p5) => {
	let seed: number
	let paleta: RGB[] = []
	let unit = 1
	let tiles: Tile[] = []
	let pages: HTMLCanvasElement[] = []
	let background: HTMLCanvasElement
	let ready = false

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		seed = p.floor(p.random(999999))
		build()
	}

	const comple = (c: RGB): RGB => {
		const [hh, ss, bb] = toHsb(c)
		return fromHsb([hh + 128, ss, bb])
	}

	const oscure = (c: RGB, osc: number): RGB =>
		c.map((v) => clamp(v + osc, 255)) as RGB

	const hueCam = (c: RGB, d: number): RGB => {
		const [hh, ss, bb] = toHsb(c)
		return fromHsb([(hh + d + 256) % 256, ss, bb])
	}

	// A random chain of related colors
	const coloresRand = (): void => {
		paleta = [
			[p.random(256), p.random(256), p.random(256)].map((v) =>
				clamp(Math.floor(v), 255),
			) as RGB,
		]
		const n = p.floor(p.random(3, 20))
		for (let i = 1; i < n; i++) {
			const prev = paleta[i - 1]
			const r = p.floor(p.random(4))
			if (r === 0 || r === 2) paleta.push(oscure(prev, p.random(-50, 50)))
			else if (r === 1) paleta.push(hueCam(prev, p.random(-50, 50)))
			else paleta.push(comple(prev))
		}
	}

	const colrad = (): string => css(paleta[p.floor(p.random(paleta.length))])

	// The still's random calls, in the same order. Tiles that look the same at any angle (squares,
	// plain rings) go to the background; tiles with arcs are stored to turn.
	const build = (): void => {
		ready = false
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width / BASE_W, p.height / BASE_H)
		const w = p.width / unit
		const h = p.height / unit

		background = document.createElement("canvas")
		background.width = p.width
		background.height = p.height
		const bg = background.getContext("2d")
		if (!bg) return
		coloresRand()
		bg.fillStyle = colrad()
		bg.fillRect(0, 0, p.width, p.height)
		bg.setTransform(unit, 0, 0, unit, 0, 0)
		const tam = Math.floor(BASE_W / p.floor(p.random(5, 50)))
		const cols = Math.ceil(w / tam)
		const rows = Math.ceil(h / tam)
		const ccc = 5
		const side = Math.ceil(tam * unit) + 4
		tiles = []
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				const a1 = (p.floor(p.random(8)) * p.PI) / 2
				const a2 = a1 + (p.floor(p.random(1, 9)) * p.PI) / 2
				const x = tam / 2 + i * tam
				const y = tam / 2 + j * tam
				const arcs = p.random(1) < 0.9
				const rects = p.random(1) < 0.2
				p.random(1) // an unused roll
				// Angles are taken modulo a whole turn: four or eight quarters give a full disc
				// (the tile then looks the same at any angle), five to seven give one to three
				const quarters = Math.round((a2 - a1) / p.HALF_PI) % 4
				const tile: Tile = {
					x,
					y,
					dir: (i + j) % 2 === 0 ? 1 : -1,
					rings: [],
					a1,
					quarters,
					w: side,
					h: side,
					page: 0,
					sx: 0,
					sy: 0,
				}
				for (let k = ccc; k > 1; k--) {
					const d = (tam / ccc) * k
					const fill = colrad()
					if (rects) {
						bg.fillStyle = fill
						bg.fillRect(x - d / 2, y - d / 2, d, d)
					} else if (arcs && quarters > 0) {
						tile.rings.push({ d, disc: fill, arc: colrad() })
					} else {
						// A plain ring, or one under a full disc of its arc's color
						bg.fillStyle = arcs ? colrad() : fill
						bg.beginPath()
						bg.arc(x, y, d / 2, 0, p.TWO_PI)
						bg.fill()
					}
				}
				if (tile.rings.length > 0) tiles.push(tile)
			}
		}
		pages = packSprites(tiles)
		paint()
		ready = true
	}

	// Every turning tile drawn once, unturned, centered in its box of the atlas
	const paint = (): void => {
		for (const t of tiles) {
			const ctx = pages[t.page].getContext("2d")
			if (!ctx) continue
			ctx.setTransform(unit, 0, 0, unit, t.sx + t.w / 2, t.sy + t.h / 2)
			for (const ring of t.rings) {
				const r = ring.d / 2
				ctx.fillStyle = ring.disc
				ctx.beginPath()
				ctx.arc(0, 0, r, 0, p.TWO_PI)
				ctx.fill()
				ctx.fillStyle = ring.arc
				ctx.beginPath()
				ctx.moveTo(0, 0)
				ctx.arc(0, 0, r, t.a1, t.a1 + t.quarters * p.HALF_PI)
				ctx.closePath()
				ctx.fill()
			}
		}
	}

	p.draw = (): void => {
		if (!ready) return
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const phase = loopPhase(p)
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(background, 0, 0)
		const c = Math.cos(phase)
		const s = Math.sin(phase)
		for (const t of tiles) {
			ctx.setTransform(c, s * t.dir, -s * t.dir, c, t.x * unit, t.y * unit)
			ctx.drawImage(
				pages[t.page],
				t.sx,
				t.sy,
				t.w,
				t.h,
				-t.w / 2,
				-t.h / 2,
				t.w,
				t.h,
			)
		}
		ctx.setTransform(1, 0, 0, 1, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "cosolenguajeana/cosolenguajeana_motion",
	})
}

new p5(sketch)
