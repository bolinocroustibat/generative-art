import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { paletteToRgb, type Rgb } from "../../helpers/paletteGradient.ts"

// Pipework laid by wave function collapse. Square tiles carry a socket on each side: none,
// a thin pipe or a thick pipe. Every cell starts with all tiles possible; the cell with the
// lowest entropy collapses to a weighted random tile and the sockets it shows prune its
// neighbours, wave after wave, until the grid is settled (it starts over on a
// contradiction). The pipes are drawn as shaded tubes over a dark board: straights with a
// gradient across their width, bends as shaded quarter rings, hubs on tees and caps on
// ends, one pipe bridging the other at crossings, and flanges at some joints.

type Shape = "empty" | "straight" | "corner" | "end" | "tee" | "cross" | "mixed"

type Tile = {
	sockets: [number, number, number, number]
	weight: number
	shape: Shape
}

// Sides: 0 north, 1 east, 2 south, 3 west
const DX = [0, 1, 0, -1]
const DY = [-1, 0, 1, 0]

const buildTiles = (thickFactor: number, emptyWeight: number): Tile[] => {
	const tiles: Tile[] = [
		{ sockets: [0, 0, 0, 0], weight: emptyWeight, shape: "empty" },
	]
	for (const kind of [1, 2]) {
		const factor = kind === 2 ? thickFactor : 1
		for (let mask = 1; mask < 16; mask++) {
			const sockets: [number, number, number, number] = [0, 0, 0, 0]
			let count = 0
			for (let d = 0; d < 4; d++) {
				if (mask & (1 << d)) {
					sockets[d] = kind
					count++
				}
			}
			let shape: Shape = "end"
			let weight = 0.1
			if (count === 2 && (mask === 5 || mask === 10)) {
				shape = "straight"
				weight = 4
			} else if (count === 2) {
				shape = "corner"
				weight = 1.5
			} else if (count === 3) {
				shape = "tee"
				weight = 0.28
			} else if (count === 4) {
				shape = "cross"
				weight = 0.25
			}
			tiles.push({ sockets, weight: weight * factor, shape })
		}
	}
	tiles.push({ sockets: [1, 2, 1, 2], weight: 0.3, shape: "mixed" })
	tiles.push({ sockets: [2, 1, 2, 1], weight: 0.3, shape: "mixed" })
	return tiles
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		context = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11
	const css = (c: Rgb, a = 1): string =>
		`rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`
	const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
		a[0] + (b[0] - a[0]) * t,
		a[1] + (b[1] - a[1]) * t,
		a[2] + (b[2] - a[2]) * t,
	]
	const BLACK: Rgb = [0, 0, 0]
	const WHITE: Rgb = [255, 255, 255]

	// Wave function collapse on a cols x rows grid; returns a tile index per cell, or null
	// on a contradiction
	const collapse = (
		tiles: Tile[],
		cols: number,
		rows: number,
	): Int16Array | null => {
		const T = tiles.length
		const N = cols * rows
		const possible = new Uint8Array(N * T).fill(1)
		const count = new Int32Array(N).fill(T)
		const entropy = new Float64Array(N)
		const weightLog = tiles.map((t) => t.weight * Math.log(t.weight))
		const updateEntropy = (c: number): void => {
			let sum = 0
			let sumLog = 0
			for (let t = 0; t < T; t++) {
				if (possible[c * T + t]) {
					sum += tiles[t].weight
					sumLog += weightLog[t]
				}
			}
			entropy[c] = Math.log(sum) - sumLog / sum + p.random(0.0001)
		}
		for (let c = 0; c < N; c++) updateEntropy(c)

		const queue: number[] = []
		const propagate = (): boolean => {
			while (queue.length > 0) {
				const c = queue.pop() as number
				const cx = c % cols
				const cy = (c - cx) / cols
				for (let d = 0; d < 4; d++) {
					const nx = cx + DX[d]
					const ny = cy + DY[d]
					if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue
					const n = ny * cols + nx
					let allowed = 0
					for (let t = 0; t < T; t++) {
						if (possible[c * T + t]) allowed |= 1 << tiles[t].sockets[d]
					}
					const o = (d + 2) % 4
					let changed = false
					for (let t = 0; t < T; t++) {
						if (
							possible[n * T + t] &&
							!((allowed >> tiles[t].sockets[o]) & 1)
						) {
							possible[n * T + t] = 0
							count[n]--
							changed = true
						}
					}
					if (changed) {
						if (count[n] === 0) return false
						updateEntropy(n)
						queue.push(n)
					}
				}
			}
			return true
		}

		for (;;) {
			let best = -1
			let bestEntropy = Number.POSITIVE_INFINITY
			for (let c = 0; c < N; c++) {
				if (count[c] > 1 && entropy[c] < bestEntropy) {
					bestEntropy = entropy[c]
					best = c
				}
			}
			if (best < 0) break
			let sum = 0
			for (let t = 0; t < T; t++) {
				if (possible[best * T + t]) sum += tiles[t].weight
			}
			let r = p.random(sum)
			let pick = -1
			for (let t = 0; t < T; t++) {
				if (!possible[best * T + t]) continue
				pick = t
				r -= tiles[t].weight
				if (r <= 0) break
			}
			for (let t = 0; t < T; t++) possible[best * T + t] = t === pick ? 1 : 0
			count[best] = 1
			queue.push(best)
			if (!propagate()) return null
		}

		const result = new Int16Array(N)
		for (let c = 0; c < N; c++) {
			for (let t = 0; t < T; t++) {
				if (possible[c * T + t]) {
					result[c] = t
					break
				}
			}
		}
		return result
	}

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.height / 960

		const sorted = paletteToRgb(p, colors).sort(
			(a, b) => luminance(a) - luminance(b),
		)
		const darkest = sorted[0]
		const board = mix(darkest, BLACK, luminance(darkest) > 70 ? 0.75 : 0.35)
		const shadowColor = mix(board, BLACK, 0.55)
		const metals = sorted.length > 2 ? sorted.slice(1) : sorted
		const shuffled = p.shuffle(metals) as Rgb[]
		const thinColor = shuffled[0]
		let thickColor = shuffled[shuffled.length > 1 ? 1 : 0]
		if (Math.abs(luminance(thickColor) - luminance(thinColor)) < 8) {
			thickColor = mix(thickColor, WHITE, 0.25)
		}

		// Grid sized for the canvas: 30 to 60 columns along the longer side
		const across = p.floor(p.random(30, 60))
		const size = Math.max(p.width, p.height) / across
		const cols = Math.ceil(p.width / size)
		const rows = Math.ceil(p.height / size)
		const ox = (p.width - cols * size) / 2
		const oy = (p.height - rows * size) / 2

		const tiles = buildTiles(p.random(0.4, 1), p.random(5, 11))
		let grid: Int16Array | null = null
		for (let attempt = 0; attempt < 12 && !grid; attempt++) {
			grid = collapse(tiles, cols, rows)
		}

		// Board and its faint grid
		context.fillStyle = css(board)
		context.fillRect(0, 0, p.width, p.height)
		context.strokeStyle = css(WHITE, 0.045)
		context.lineWidth = Math.max(0.5, unit * 0.7)
		context.beginPath()
		for (let i = 0; i <= cols; i++) {
			context.moveTo(ox + i * size, 0)
			context.lineTo(ox + i * size, p.height)
		}
		for (let j = 0; j <= rows; j++) {
			context.moveTo(0, oy + j * size)
			context.lineTo(p.width, oy + j * size)
		}
		context.stroke()
		context.fillStyle = css(WHITE, 0.09)
		for (let i = 0; i <= cols; i++) {
			for (let j = 0; j <= rows; j++) {
				context.fillRect(
					ox + i * size - unit,
					oy + j * size - unit,
					2 * unit,
					2 * unit,
				)
			}
		}
		if (!grid) return

		const half = size / 2
		const widthOf = (kind: number): number =>
			kind === 2 ? size * 0.5 : size * 0.26
		const colorOf = (kind: number): Rgb => (kind === 2 ? thickColor : thinColor)

		// Gradient across a tube of width w, from a to b (dark, light, highlight, dark)
		const tubeGradient = (
			ax: number,
			ay: number,
			bx: number,
			by: number,
			c: Rgb,
		): CanvasGradient => {
			const g = context.createLinearGradient(ax, ay, bx, by)
			g.addColorStop(0, css(mix(c, BLACK, 0.65)))
			g.addColorStop(0.3, css(c))
			g.addColorStop(0.42, css(mix(c, WHITE, 0.55)))
			g.addColorStop(0.6, css(c))
			g.addColorStop(1, css(mix(c, BLACK, 0.7)))
			return g
		}

		// Straight run from the cell centre (t0 = 0) or the far side (t0 = -half) to side d
		const segment = (
			d: number,
			from: number,
			kind: number,
			shadow: boolean,
		): void => {
			const w = widthOf(kind)
			const len = half - from
			const s = shadow ? size * 0.08 : 0
			if (d === 0 || d === 2) {
				const y0 = d === 0 ? -half : from
				if (shadow) {
					context.fillStyle = css(shadowColor)
				} else {
					context.fillStyle = tubeGradient(-w / 2, 0, w / 2, 0, colorOf(kind))
				}
				context.fillRect(-w / 2 + s, y0 + s, w, len)
			} else {
				const x0 = d === 3 ? -half : from
				if (shadow) {
					context.fillStyle = css(shadowColor)
				} else {
					context.fillStyle = tubeGradient(0, -w / 2, 0, w / 2, colorOf(kind))
				}
				context.fillRect(x0 + s, -w / 2 + s, len, w)
			}
		}

		const corner = (
			a: number,
			b: number,
			kind: number,
			shadow: boolean,
		): void => {
			const w = widthOf(kind)
			const c = colorOf(kind)
			const cx = (a === 1 || b === 1 ? 1 : -1) * half
			const cy = (a === 0 || b === 0 ? -1 : 1) * half
			const facing = Math.atan2(-cy, -cx)
			const s = shadow ? size * 0.08 : 0
			context.lineWidth = w
			context.lineCap = "butt"
			if (shadow) {
				context.strokeStyle = css(shadowColor)
			} else {
				const g = context.createRadialGradient(
					cx,
					cy,
					half - w / 2,
					cx,
					cy,
					half + w / 2,
				)
				g.addColorStop(0, css(mix(c, BLACK, 0.65)))
				g.addColorStop(0.3, css(c))
				g.addColorStop(0.42, css(mix(c, WHITE, 0.55)))
				g.addColorStop(0.6, css(c))
				g.addColorStop(1, css(mix(c, BLACK, 0.7)))
				context.strokeStyle = g
			}
			context.beginPath()
			context.arc(
				cx + s,
				cy + s,
				half,
				facing - Math.PI / 4 - 0.01,
				facing + Math.PI / 4 + 0.01,
			)
			context.stroke()
		}

		const hub = (r: number, kind: number, shadow: boolean): void => {
			const c = colorOf(kind)
			const s = shadow ? size * 0.08 : 0
			context.beginPath()
			context.arc(s, s, r, 0, Math.PI * 2)
			if (shadow) {
				context.fillStyle = css(shadowColor)
			} else {
				const g = context.createRadialGradient(
					-r * 0.35,
					-r * 0.35,
					r * 0.05,
					0,
					0,
					r,
				)
				g.addColorStop(0, css(mix(c, WHITE, 0.6)))
				g.addColorStop(0.45, css(c))
				g.addColorStop(1, css(mix(c, BLACK, 0.65)))
				context.fillStyle = g
			}
			context.fill()
			if (!shadow) {
				context.strokeStyle = css(mix(c, BLACK, 0.75), 0.8)
				context.lineWidth = Math.max(0.6, unit * 0.8)
				context.stroke()
			}
		}

		const drawTile = (tile: Tile, overAxis: number, shadow: boolean): void => {
			const sk = tile.sockets
			const sides = [0, 1, 2, 3].filter((d) => sk[d] > 0)
			const kind = sk[sides[0]] ?? 0
			switch (tile.shape) {
				case "empty":
					return
				case "straight":
					segment(sides[0], -half, kind, shadow)
					return
				case "corner":
					corner(sides[0], sides[1], kind, shadow)
					return
				case "end": {
					const w = widthOf(kind)
					segment(sides[0], 0, kind, shadow)
					hub(w * 0.72, kind, shadow)
					if (!shadow) hub(w * 0.3, kind, false)
					return
				}
				case "tee": {
					const w = widthOf(kind)
					for (const d of sides) segment(d, 0, kind, shadow)
					hub(w * 0.8, kind, shadow)
					return
				}
				case "cross":
				case "mixed": {
					// Under axis, then the over axis bridging it with a soft shadow
					const under = overAxis === 0 ? 1 : 0
					segment(under, -half, sk[under], shadow)
					if (shadow) {
						segment(overAxis, -half, sk[overAxis], true)
						return
					}
					const over = overAxis
					const w = widthOf(sk[over])
					context.fillStyle = css(BLACK, 0.35)
					if (over === 0) {
						context.fillRect(-w / 2 + size * 0.06, -half, w + size * 0.05, size)
					} else {
						context.fillRect(-half, -w / 2 + size * 0.06, size, w + size * 0.05)
					}
					segment(over, -half, sk[over], false)
					return
				}
			}
		}

		// Flange: a short wider band across the pipe at the edge between two cells
		const flange = (vertical: boolean, kind: number): void => {
			const w = widthOf(kind) * 1.45
			const l = size * 0.16
			const c = colorOf(kind)
			const s = size * 0.06
			context.fillStyle = css(shadowColor)
			if (vertical) {
				context.fillRect(-w / 2 + s, -l / 2 + s, w, l)
				context.fillStyle = tubeGradient(-w / 2, 0, w / 2, 0, c)
				context.fillRect(-w / 2, -l / 2, w, l)
			} else {
				context.fillRect(-l / 2 + s, -w / 2 + s, l, w)
				context.fillStyle = tubeGradient(0, -w / 2, 0, w / 2, c)
				context.fillRect(-l / 2, -w / 2, l, w)
			}
			context.strokeStyle = css(mix(c, BLACK, 0.75), 0.7)
			context.lineWidth = Math.max(0.5, unit * 0.7)
			if (vertical) context.strokeRect(-w / 2, -l / 2, w, l)
			else context.strokeRect(-l / 2, -w / 2, l, w)
			// Two bolts
			context.fillStyle = css(mix(c, BLACK, 0.55))
			const b = Math.max(0.8, size * 0.035)
			for (const side of [-1, 1]) {
				context.beginPath()
				if (vertical) context.arc(side * w * 0.38, 0, b, 0, Math.PI * 2)
				else context.arc(0, side * w * 0.38, b, 0, Math.PI * 2)
				context.fill()
			}
		}

		const over = new Uint8Array(cols * rows)
		for (let c = 0; c < cols * rows; c++) over[c] = p.random(1) < 0.5 ? 0 : 1
		const flangeChance = p.random(0.08, 0.3)

		for (const shadow of [true, false]) {
			for (let j = 0; j < rows; j++) {
				for (let i = 0; i < cols; i++) {
					const c = j * cols + i
					context.save()
					context.translate(ox + (i + 0.5) * size, oy + (j + 0.5) * size)
					drawTile(tiles[grid[c]], over[c], shadow)
					context.restore()
				}
			}
		}

		// Flanges on east and south edges, after every tube so neighbours don't cover them
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				const t = tiles[grid[j * cols + i]]
				for (const d of [1, 2]) {
					const kind = t.sockets[d]
					if (kind === 0 || p.random(1) > flangeChance) continue
					const x = ox + (i + 0.5) * size + DX[d] * half
					const y = oy + (j + 0.5) * size + DY[d] * half
					context.save()
					context.translate(x, y)
					flange(d === 2, kind)
					context.restore()
				}
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_wfcpipes",
	})
}

new p5(sketch)
