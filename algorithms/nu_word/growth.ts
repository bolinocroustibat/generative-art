import p5 from "p5"
import { simplexNoise } from "../../helpers/index.ts"
import {
	css,
	FRAME_BUDGET_MS,
	type Step,
	type WordScene,
	wordSketch,
} from "./wordField.ts"

// Differential growth from an invented word (see wordField.ts), alone, in lines or scattered.
// The letters' outlines become closed chains of points: each point is drawn toward the middle
// of its two neighbors and pushed away from every point nearby, and a new point splits any link
// that grows too long, more often where a noise field says so. The outlines fold and crowd into
// coral or brain-like convolutions until a point budget is spent. Along the way they are traced
// as growth rings, or the final shapes are filled.

type Chain = { x: number[]; y: number[] }

// Marching squares on a grid of `cell` pixels: closed outlines where the field crosses `level`
const outlines = (scene: WordScene, cell: number, level: number): Chain[] => {
	const { w, h, field } = scene
	const gw = Math.floor((w - 1) / cell) + 1
	const gh = Math.floor((h - 1) / cell) + 1
	const value = (i: number, j: number): number => {
		// Outside along the border, so every outline closes
		if (i === 0 || j === 0 || i >= gw - 1 || j >= gh - 1) return 1
		return field[j * cell * w + i * cell] - level
	}
	// A crossing point per grid edge: key 2 * (j * gw + i), +1 for the vertical edge
	const points = new Map<number, [number, number]>()
	const links = new Map<number, number[]>()
	const edgePoint = (key: number): void => {
		if (points.has(key)) return
		const index = key >> 1
		const i = index % gw
		const j = Math.floor(index / gw)
		const i2 = key & 1 ? i : i + 1
		const j2 = key & 1 ? j + 1 : j
		const a = value(i, j)
		const b = value(i2, j2)
		const t = a / (a - b)
		points.set(key, [(i + (i2 - i) * t) * cell, (j + (j2 - j) * t) * cell])
	}
	const link = (k1: number, k2: number): void => {
		edgePoint(k1)
		edgePoint(k2)
		links.set(k1, [...(links.get(k1) ?? []), k2])
		links.set(k2, [...(links.get(k2) ?? []), k1])
	}
	for (let j = 0; j < gh - 1; j++) {
		for (let i = 0; i < gw - 1; i++) {
			const a = value(i, j) < 0 ? 8 : 0
			const b = value(i + 1, j) < 0 ? 4 : 0
			const c = value(i + 1, j + 1) < 0 ? 2 : 0
			const d = value(i, j + 1) < 0 ? 1 : 0
			const top = 2 * (j * gw + i)
			const right = 2 * (j * gw + i + 1) + 1
			const bottom = 2 * ((j + 1) * gw + i)
			const left = 2 * (j * gw + i) + 1
			const pairs: [number, number][][] = [
				[],
				[[left, bottom]],
				[[bottom, right]],
				[[left, right]],
				[[top, right]],
				[
					[top, right],
					[left, bottom],
				],
				[[top, bottom]],
				[[top, left]],
				[[top, left]],
				[[top, bottom]],
				[
					[top, left],
					[bottom, right],
				],
				[[top, right]],
				[[left, right]],
				[[right, bottom]],
				[[left, bottom]],
				[],
			]
			for (const [k1, k2] of pairs[a | b | c | d]) link(k1, k2)
		}
	}
	// Walk each loop
	const seen = new Set<number>()
	const chains: Chain[] = []
	for (const start of links.keys()) {
		if (seen.has(start)) continue
		const chain: Chain = { x: [], y: [] }
		let previous = -1
		let current = start
		while (!seen.has(current)) {
			seen.add(current)
			const point = points.get(current)
			if (point) {
				chain.x.push(point[0])
				chain.y.push(point[1])
			}
			const next = (links.get(current) ?? []).find(
				(k) => k !== previous && !seen.has(k),
			)
			if (next === undefined) break
			previous = current
			current = next
		}
		if (chain.x.length >= 4) chains.push(chain)
	}
	return chains
}

const draw = (scene: WordScene): Step => {
	const { p, context, w, h, size, inks } = scene
	const rings = p.random(1) < 0.55
	// Whole pixels: the outlines read the field on a grid of this step
	const spacing = Math.round(p.constrain(size * p.random(0.02, 0.05), 3, 9))
	const level = p.random(1) < 0.5 ? 0 : size * p.random(0.02, 0.12)
	const chains = outlines(scene, spacing, level)
	const radius = spacing * p.random(1.6, 2.6)
	const maxLink = spacing * 1.6
	const maxMove = spacing * 0.4
	const attraction = p.random(0.2, 0.5)
	const repulsion = p.random(0.3, 0.6)
	const initial = chains.reduce((sum, c) => sum + c.x.length, 0)
	const budget = Math.max(p.floor(p.random(12000, 30000)), initial * 2)
	const noiseScale = p.random(0.002, 0.008)
	const growthRate = p.random(0.004, 0.03)
	const ox = p.random(1000)
	const ringEvery = p.floor(p.random(6, 20))
	const ringAlpha = p.random(0.25, 0.8)
	const weight = p.random(0.5, 1.5)
	const margin = spacing * 2
	const paper = inks[0]
	const cols = Math.ceil(w / radius) + 1
	const rows = Math.ceil(h / radius) + 1
	let iteration = 0

	context.fillStyle = css(paper)
	context.fillRect(0, 0, w, h)

	const total = (): number => chains.reduce((sum, c) => sum + c.x.length, 0)

	const relax = (): void => {
		const n = total()
		const xs = new Float32Array(n)
		const ys = new Float32Array(n)
		let k = 0
		for (const c of chains) {
			for (let i = 0; i < c.x.length; i++) {
				xs[k] = c.x[i]
				ys[k] = c.y[i]
				k++
			}
		}
		// Points sorted into cells of `radius`
		const cellOf = (x: number, y: number): number =>
			Math.min(rows - 1, Math.max(0, Math.floor(y / radius))) * cols +
			Math.min(cols - 1, Math.max(0, Math.floor(x / radius)))
		const start = new Int32Array(cols * rows + 1)
		for (let i = 0; i < n; i++) start[cellOf(xs[i], ys[i]) + 1]++
		for (let i = 0; i < cols * rows; i++) start[i + 1] += start[i]
		const fillAt = start.slice()
		const items = new Int32Array(n)
		for (let i = 0; i < n; i++) items[fillAt[cellOf(xs[i], ys[i])]++] = i
		k = 0
		for (const c of chains) {
			const m = c.x.length
			for (let i = 0; i < m; i++) {
				const x = xs[k]
				const y = ys[k]
				const prev = k - i + ((i - 1 + m) % m)
				const next = k - i + ((i + 1) % m)
				// Smoothing toward the neighbors' middle, and springs toward the rest length
				let dx = ((xs[prev] + xs[next]) / 2 - x) * attraction
				let dy = ((ys[prev] + ys[next]) / 2 - y) * attraction
				for (const o of [prev, next]) {
					const ex = xs[o] - x
					const ey = ys[o] - y
					const d = Math.hypot(ex, ey) || 1
					const pull = ((d - spacing) / d) * 0.3
					dx += ex * pull
					dy += ey * pull
				}
				const ci = Math.floor(x / radius)
				const cj = Math.floor(y / radius)
				for (let gj = cj - 1; gj <= cj + 1; gj++) {
					if (gj < 0 || gj >= rows) continue
					for (let gi = ci - 1; gi <= ci + 1; gi++) {
						if (gi < 0 || gi >= cols) continue
						const cell = gj * cols + gi
						for (let s = start[cell]; s < start[cell + 1]; s++) {
							const o = items[s]
							if (o === k || o === prev || o === next) continue
							const ex = x - xs[o]
							const ey = y - ys[o]
							const d2 = ex * ex + ey * ey
							if (d2 >= radius * radius || d2 === 0) continue
							const d = Math.sqrt(d2)
							const push = ((radius - d) / radius) * repulsion
							dx += (ex / d) * push * spacing
							dy += (ey / d) * push * spacing
						}
					}
				}
				const move = Math.hypot(dx, dy)
				if (move > maxMove) {
					dx *= maxMove / move
					dy *= maxMove / move
				}
				c.x[i] = Math.min(w - margin, Math.max(margin, x + dx))
				c.y[i] = Math.min(h - margin, Math.max(margin, y + dy))
				k++
			}
		}
	}

	const split = (): void => {
		for (const c of chains) {
			const x: number[] = []
			const y: number[] = []
			const m = c.x.length
			for (let i = 0; i < m; i++) {
				const j = (i + 1) % m
				x.push(c.x[i])
				y.push(c.y[i])
				const length = Math.hypot(c.x[j] - c.x[i], c.y[j] - c.y[i])
				const bias =
					0.5 +
					0.5 * simplexNoise(ox + c.x[i] * noiseScale, c.y[i] * noiseScale)
				if (length > maxLink || p.random(1) < growthRate * bias ** 3) {
					x.push((c.x[i] + c.x[j]) / 2)
					y.push((c.y[i] + c.y[j]) / 2)
				}
			}
			c.x = x
			c.y = y
		}
	}

	const trace = (color: string, lineWidth: number): void => {
		context.strokeStyle = color
		context.lineWidth = lineWidth
		context.lineJoin = "round"
		context.beginPath()
		for (const c of chains) {
			context.moveTo(c.x[0], c.y[0])
			for (let i = 1; i < c.x.length; i++) context.lineTo(c.x[i], c.y[i])
			context.closePath()
		}
		context.stroke()
	}

	const finish = (): void => {
		if (rings) {
			trace(css(inks[1]), weight * 2)
			return
		}
		context.fillStyle = css(paper)
		context.fillRect(0, 0, w, h)
		context.beginPath()
		for (const c of chains) {
			context.moveTo(c.x[0], c.y[0])
			for (let i = 1; i < c.x.length; i++) context.lineTo(c.x[i], c.y[i])
			context.closePath()
		}
		context.fillStyle = css(inks[1])
		context.fill("evenodd")
		trace(css(inks[2 % inks.length]), weight)
	}

	return (): boolean => {
		const began = performance.now()
		while (performance.now() - began < FRAME_BUDGET_MS) {
			relax()
			split()
			iteration++
			if (rings && iteration % ringEvery === 0) {
				const stage = Math.floor(iteration / ringEvery)
				const ink = inks[1 + (stage % (inks.length - 1))]
				trace(css(ink, ringAlpha), weight)
			}
			if (total() >= budget || iteration > 900) {
				finish()
				return true
			}
		}
		if (!rings) {
			context.fillStyle = css(paper)
			context.fillRect(0, 0, w, h)
			trace(css(inks[1]), weight)
		}
		return false
	}
}

const sketch = wordSketch("nu_word/growth", draw, [
	"single",
	"rows",
	"scatter",
	"scatter",
])

new p5(sketch)
