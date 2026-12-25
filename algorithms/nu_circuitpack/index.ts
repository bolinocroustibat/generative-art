import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { type Disc, packDiscs, spanningTree } from "../../helpers/packedTree.ts"
import { paletteToRgb, type Rgb } from "../../helpers/paletteGradient.ts"

// A circuit board laid out by circle packing. Packed discs become parts: the large ones
// chips (square, with pins on every side, or round), the middle ones pads, the smallest
// surface-mounted resistors. The spanning tree of the chips and pads is routed as copper
// traces that run straight, turn 45 degrees, run diagonally and turn back, in bundles
// between large parts. Vias dot the traces, a silkscreen outlines the parts, and a dot grid
// covers the board.

type Part = Disc & { kind: "chip" | "round" | "pad" | "smd" }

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

	// Straight, then diagonal, then straight: the corners of a 45 degree route from a to b
	const route = (
		ax: number,
		ay: number,
		bx: number,
		by: number,
		share: number,
	): Array<[number, number]> => {
		const dx = bx - ax
		const dy = by - ay
		const d = Math.min(Math.abs(dx), Math.abs(dy))
		const sx = Math.sign(dx)
		const sy = Math.sign(dy)
		const pts: Array<[number, number]> = [[ax, ay]]
		if (Math.abs(dx) >= Math.abs(dy)) {
			const run = (Math.abs(dx) - d) * share
			pts.push([ax + sx * run, ay])
			pts.push([ax + sx * (run + d), by])
		} else {
			const run = (Math.abs(dy) - d) * share
			pts.push([ax, ay + sy * run])
			pts.push([bx, ay + sy * (run + d)])
		}
		pts.push([bx, by])
		return pts
	}

	const polyline = (pts: Array<[number, number]>): void => {
		context.beginPath()
		context.moveTo(pts[0][0], pts[0][1])
		for (let i = 1; i < pts.length; i++) context.lineTo(pts[i][0], pts[i][1])
		context.stroke()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const unit = p.height / 960
		const sorted = paletteToRgb(p, colors).sort(
			(a, b) => luminance(a) - luminance(b),
		)
		const board = sorted[0]
		const silk = sorted[sorted.length - 1]
		const metals = sorted.slice(1, -1)
		if (metals.length === 0) metals.push(silk)
		const copper = p.random(metals)
		const gold = p.random(metals)
		const mask = mix(board, copper, 0.12)
		const chipBody = mix(board, [0, 0, 0], 0.45)

		context.fillStyle = css(board)
		context.fillRect(0, 0, p.width, p.height)
		// Dot grid of the board
		const pitch = p.random([12, 16, 20]) * unit
		context.fillStyle = css(mask)
		for (let y = pitch / 2; y < p.height; y += pitch) {
			for (let x = pitch / 2; x < p.width; x += pitch) {
				context.fillRect(x - unit * 0.6, y - unit * 0.6, unit * 1.2, unit * 1.2)
			}
		}

		// Parts: big sizes are rare, sizes snap to the pitch so traces line up
		const maxSize = p.random(140, 220) * unit
		const margin = 30 * unit
		const discs = packDiscs(
			p.floor(p.random(3000, 6000) * (p.width / p.height)),
			maxSize * 1.6,
			() => {
				const s = Math.max(
					8 * unit,
					maxSize * p.random(1) ** p.random(3, 5) * p.random(0.6, 1),
				)
				return {
					x: Math.round(p.random(margin, p.width - margin) / pitch) * pitch,
					y: Math.round(p.random(margin, p.height - margin) / pitch) * pitch,
					s: s * 1.6,
				}
			},
		)
		const parts: Part[] = discs.map((d) => {
			const s = d.s / 1.6
			const kind =
				s > 60 * unit
					? p.random(1) < 0.75
						? "chip"
						: "round"
					: s > 18 * unit
						? "pad"
						: "smd"
			return { x: d.x, y: d.y, s, kind }
		})

		// Traces along the spanning tree of chips and pads
		const nodes = parts.filter((q) => q.kind !== "smd")
		const nodeDiscs = nodes.map((q) => ({ x: q.x, y: q.y, s: q.s }))
		const edges =
			nodeDiscs.length > 1
				? spanningTree(nodeDiscs, p.floor(p.random(nodeDiscs.length)))
				: []
		const traceWidth = p.random(2, 3.5) * unit
		const vias: Array<[number, number]> = []
		context.lineJoin = "round"
		context.lineCap = "round"
		for (const [a, b] of edges) {
			const bundle = Math.max(
				1,
				Math.min(6, Math.floor(Math.min(a.s, b.s) / (pitch * 1.4))),
			)
			const horizontal = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y)
			const share = p.random([0, 0.5, 1])
			const gap = traceWidth * 2.6
			for (let t = 0; t < bundle; t++) {
				const off = (t - (bundle - 1) / 2) * gap
				const ox = horizontal ? 0 : off
				const oy = horizontal ? off : 0
				const pts = route(a.x + ox, a.y + oy, b.x + ox, b.y + oy, share)
				context.strokeStyle = css(copper)
				context.lineWidth = traceWidth
				polyline(pts)
				if (p.random(1) < 0.35) {
					const k = 1 + p.floor(p.random(pts.length - 2))
					vias.push(pts[k])
				}
			}
		}
		// A few loose traces ending in vias, for the busy look of a real board
		const loose = p.floor(p.random(20, 60) * (p.width / p.height))
		for (let i = 0; i < loose && nodes.length > 0; i++) {
			const a = p.random(nodes)
			const ang = (p.floor(p.random(8)) * p.TWO_PI) / 8
			const len = p.random(40, 160) * unit
			const bx = a.x + Math.cos(ang) * len
			const by = a.y + Math.sin(ang) * len
			const turn = ang + (p.random(1) < 0.5 ? 1 : -1) * p.QUARTER_PI
			const len2 = p.random(20, 80) * unit
			const pts: Array<[number, number]> = [
				[a.x, a.y],
				[bx, by],
				[bx + Math.cos(turn) * len2, by + Math.sin(turn) * len2],
			]
			context.strokeStyle = css(copper)
			context.lineWidth = traceWidth * 0.8
			polyline(pts)
			vias.push(pts[2])
		}
		for (const [x, y] of vias) {
			context.fillStyle = css(gold)
			context.beginPath()
			context.arc(x, y, traceWidth * 1.7, 0, p.TWO_PI)
			context.fill()
			context.fillStyle = css(board)
			context.beginPath()
			context.arc(x, y, traceWidth * 0.7, 0, p.TWO_PI)
			context.fill()
		}

		// Parts on top of the traces
		context.lineWidth = unit * 1.2
		for (const q of parts) {
			if (q.kind === "chip") {
				const side = q.s * 0.62
				const pins = Math.max(3, Math.floor(side / (pitch * 0.5)))
				const pinStep = side / pins
				context.fillStyle = css(gold)
				for (let k = 0; k < pins; k++) {
					const o = -side / 2 + pinStep * (k + 0.5)
					const pl = q.s * 0.1
					const pw = pinStep * 0.45
					context.fillRect(q.x + o - pw / 2, q.y - side / 2 - pl, pw, pl)
					context.fillRect(q.x + o - pw / 2, q.y + side / 2, pw, pl)
					context.fillRect(q.x - side / 2 - pl, q.y + o - pw / 2, pl, pw)
					context.fillRect(q.x + side / 2, q.y + o - pw / 2, pl, pw)
				}
				context.fillStyle = css(chipBody)
				context.fillRect(q.x - side / 2, q.y - side / 2, side, side)
				context.strokeStyle = css(silk, 0.8)
				const f = side / 2 + q.s * 0.14
				context.strokeRect(q.x - f, q.y - f, f * 2, f * 2)
				// Notch and printed label
				context.fillStyle = css(silk, 0.7)
				context.beginPath()
				context.arc(
					q.x - side * 0.36,
					q.y - side * 0.36,
					side * 0.04,
					0,
					p.TWO_PI,
				)
				context.fill()
				const lines = p.floor(p.random(1, 4))
				for (let l = 0; l < lines; l++) {
					const lw = side * p.random(0.3, 0.6)
					context.fillRect(
						q.x - lw / 2,
						q.y - side * 0.12 + l * side * 0.12,
						lw,
						side * 0.05,
					)
				}
			} else if (q.kind === "round") {
				const r = q.s * 0.36
				const pins = Math.max(8, Math.floor((p.TWO_PI * r) / (pitch * 0.5)))
				context.fillStyle = css(gold)
				for (let k = 0; k < pins; k++) {
					const a = (k / pins) * p.TWO_PI
					context.beginPath()
					context.arc(
						q.x + Math.cos(a) * r * 1.12,
						q.y + Math.sin(a) * r * 1.12,
						r * 0.05 + unit,
						0,
						p.TWO_PI,
					)
					context.fill()
				}
				context.fillStyle = css(chipBody)
				context.beginPath()
				context.arc(q.x, q.y, r, 0, p.TWO_PI)
				context.fill()
				context.strokeStyle = css(silk, 0.8)
				context.beginPath()
				context.arc(q.x, q.y, r * 1.3, 0, p.TWO_PI)
				context.stroke()
				context.beginPath()
				context.arc(q.x, q.y, r * 0.55, 0, p.TWO_PI)
				context.stroke()
			} else if (q.kind === "pad") {
				const r = q.s * 0.3
				context.fillStyle = css(gold)
				context.beginPath()
				if (p.random(1) < 0.3) context.rect(q.x - r, q.y - r, r * 2, r * 2)
				else context.arc(q.x, q.y, r, 0, p.TWO_PI)
				context.fill()
				context.fillStyle = css(board)
				context.beginPath()
				context.arc(q.x, q.y, r * 0.4, 0, p.TWO_PI)
				context.fill()
			} else {
				// Resistor: a body between two end caps, lying along x or y
				const l = q.s * 0.9
				const w = q.s * 0.4
				const along = p.random(1) < 0.5
				const bw = along ? l : w
				const bh = along ? w : l
				context.fillStyle = css(gold)
				context.fillRect(q.x - bw / 2, q.y - bh / 2, bw, bh)
				context.fillStyle = css(chipBody)
				context.fillRect(
					q.x - (along ? bw * 0.3 : bw / 2),
					q.y - (along ? bh / 2 : bh * 0.3),
					along ? bw * 0.6 : bw,
					along ? bh : bh * 0.6,
				)
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_circuitpack",
	})
}

new p5(sketch)
