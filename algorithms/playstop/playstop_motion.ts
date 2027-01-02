import p5 from "p5"
import {
	type AtlasSprite,
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	packSprites,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of playstop: the same cells of dots with soft shadows. Every dot swells and
// shrinks about its center with its shadow, with a phase that runs across the canvas as a slow
// diagonal wave. Dots never outgrow their spacing. At time 0 it is the still's picture; it loops.

// Swing of the dot sizes, as a share of their size
const SWING = 0.12
const MAX_SCALE = 1 + 2 * SWING
// Cells whose dots are smaller than this, in pixels, barely move: they are drawn once
const STILL_BELOW = 5

type Rgb = [number, number, number]

// A dot, or the shadow of the dots of a cell, drawn once at the largest size in an atlas
type Sprite = AtlasSprite & { paint: (g: CanvasRenderingContext2D) => void }

type Dot = { x: number; y: number; offset: number; sprite: Sprite }

type Cell = {
	x: number
	y: number
	s: number
	fill: string
	// The largest scale of its dots: the swing, capped where a dot would fill its spacing
	top: number
	shadow: Sprite
	dots: Dot[]
	moves: boolean
}

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[] = []
	let cells: Cell[] = []
	let pages: HTMLCanvasElement[] = []
	let still: HTMLCanvasElement | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		const hexes = await getColorPalette()
		colors = hexes.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		build()
	}

	const css = (c: Rgb, a = 255): string =>
		`rgba(${c[0]},${c[1]},${c[2]},${p.constrain(a, 0, 255) / 255})`

	const rcol = (): Rgb => colors[p.floor(p.random(colors.length))]

	// A square sprite of diameter d, painted centered
	const sprite = (
		d: number,
		paint: (g: CanvasRenderingContext2D, r: number) => void,
	): Sprite => {
		const side = Math.ceil(d) + 4
		const s: Sprite = {
			w: side,
			h: side,
			page: 0,
			sx: 0,
			sy: 0,
			paint: (g) => paint(g, side * 0.5),
		}
		return s
	}

	// Black ring whose alpha goes from 10 at diameter d to 0 at 1.4 d
	const shadowSprite = (d: number): Sprite =>
		sprite(d * 1.4, (g, c) => {
			const inner = d * 0.5
			const outer = d * 0.7
			const gradient = g.createRadialGradient(c, c, inner, c, c, outer)
			gradient.addColorStop(0, css([0, 0, 0], 10))
			gradient.addColorStop(1, css([0, 0, 0], 0))
			g.fillStyle = gradient
			g.beginPath()
			g.arc(c, c, outer, 0, Math.PI * 2)
			g.arc(c, c, inner, Math.PI * 2, 0, true)
			g.closePath()
			g.fill()
		})

	// A disc of diameter d with a disc of diameter d2 on it
	const dotSprite = (d: number, d2: number, col: Rgb, col2: Rgb): Sprite =>
		sprite(d, (g, c) => {
			g.fillStyle = css(col)
			g.beginPath()
			g.arc(c, c, d * 0.5, 0, Math.PI * 2)
			g.fill()
			g.fillStyle = css(col2)
			g.beginPath()
			g.arc(c, c, d2 * 0.5, 0, Math.PI * 2)
			g.fill()
		})

	const build = (): void => {
		p.randomSeed(seed)

		// Square cells sized on the short side, repeated to cover the canvas
		const cc = p.floor(p.random(2, 17))
		const ss = p.min(p.width, p.height) / cc
		const cols = p.ceil(p.width / ss - 1e-6)
		const rows = p.ceil(p.height / ss - 1e-6)
		const span = p.min(p.width, p.height)

		cells = []
		const sprites: Sprite[] = []
		for (let jj = 0; jj < rows; jj++) {
			for (let ii = 0; ii < cols; ii++) {
				const xx = ii * ss
				const yy = jj * ss
				const fill = css(rcol())

				let c = p.floor(p.random(1, 13))
				const s = ss / c

				const des = p.random(1) < 0.5
				if (des) c += 1
				const off = des ? 0 : 0.5

				const amp = p.random(0.5, 1)
				const col2 = rcol()
				const amp2 = amp * p.random(0.1, 0.9)
				const top = Math.min(MAX_SCALE, 1 / amp)
				const shadow = shadowSprite(s * amp * top)
				sprites.push(shadow)

				// One sprite per inner color
				const byColor = new Map<Rgb, Sprite>()
				const dots: Dot[] = []
				for (let i = 0; i < c; i++) {
					for (let j = 0; j < c; j++) {
						const inner = rcol()
						let dot = byColor.get(inner)
						if (!dot) {
							dot = dotSprite(s * amp * top, s * amp2 * top, col2, inner)
							byColor.set(inner, dot)
							sprites.push(dot)
						}
						const x = xx + s * (i + off)
						const y = yy + s * (j + off)
						const offset = (Math.PI * 2 * (x + y * 0.6)) / span
						dots.push({ x, y, offset, sprite: dot })
					}
				}
				const moves = s * amp >= STILL_BELOW
				cells.push({ x: xx, y: yy, s: ss, fill, top, shadow, dots, moves })
			}
		}

		pages = packSprites(sprites)
		for (const sp of sprites) {
			const g = pages[sp.page].getContext("2d") as CanvasRenderingContext2D
			g.save()
			g.translate(sp.sx, sp.sy)
			sp.paint(g)
			g.restore()
		}

		// The cells that do not move, at time 0
		still = document.createElement("canvas")
		still.width = p.width
		still.height = p.height
		const g = still.getContext("2d") as CanvasRenderingContext2D
		g.fillStyle = "#fff"
		g.fillRect(0, 0, p.width, p.height)
		for (const cell of cells) if (!cell.moves) drawCell(g, cell, 0)
	}

	const blit = (
		ctx: CanvasRenderingContext2D,
		sp: Sprite,
		x: number,
		y: number,
		scale: number,
	): void => {
		const w = sp.w * scale
		ctx.drawImage(
			pages[sp.page],
			sp.sx,
			sp.sy,
			sp.w,
			sp.h,
			x - w * 0.5,
			y - w * 0.5,
			w,
			w,
		)
	}

	// A cell clipped to its square (the dots on its borders are cut in half or in a quarter): its
	// color, the shadows of its dots, then the dots
	const drawCell = (
		ctx: CanvasRenderingContext2D,
		cell: Cell,
		phase: number,
	): void => {
		ctx.save()
		ctx.beginPath()
		ctx.rect(cell.x, cell.y, cell.s, cell.s)
		ctx.clip()
		ctx.fillStyle = cell.fill
		ctx.fillRect(cell.x, cell.y, cell.s, cell.s)
		const scales = cell.dots.map(
			(d) =>
				Math.min(
					cell.top,
					1 + SWING * (Math.sin(phase + d.offset) - Math.sin(d.offset)),
				) / cell.top,
		)
		cell.dots.forEach((d, k) => {
			blit(ctx, cell.shadow, d.x, d.y, scales[k])
		})
		cell.dots.forEach((d, k) => {
			blit(ctx, d.sprite, d.x, d.y, scales[k])
		})
		ctx.restore()
	}

	p.draw = (): void => {
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const phase = loopPhase(p)
		if (still) ctx.drawImage(still, 0, 0)
		for (const cell of cells) if (cell.moves) drawCell(ctx, cell, phase)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "playstop_motion",
	})
}

new p5(sketch)
