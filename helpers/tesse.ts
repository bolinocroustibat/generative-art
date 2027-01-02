import type p5 from "p5"

export type Point = { x: number; y: number }

// Palette color at position v, blending between neighbouring entries
export const paletteColor = (p: p5, colors: string[], v: number): p5.Color => {
	const n = colors.length
	const w = Math.abs(v) % n
	const c1 = p.color(colors[Math.floor(w) % n])
	const c2 = p.color(colors[Math.floor(w + 1) % n])
	return p.lerpColor(c1, c2, w % 1)
}

export type LineOptions = { detMax: number; ampMin: number; ampMul: number }

export type LineParams = { desAng: number; detAng: number; amp: number }

// The random values that shape a line: where its noise starts, how fast it varies and how much it turns
export const lineParams = (p: p5, options: LineOptions): LineParams => {
	const desAng = p.random(1000)
	const detAng = p.random(options.detMax)
	const amp = p.random(options.ampMin, 1) * options.ampMul
	return { desAng, detAng, amp }
}

/**
 * Noise-driven wandering walk of res steps, rotated and scaled so it ends at (x2, y2) - (x1, y1).
 * The noise is sampled at (x + driftX, y, driftZ): a moving version shifts it to get other
 * lines of the same kind to morph towards.
 */
export const walkLine = (
	p: p5,
	params: LineParams,
	x1: number,
	y1: number,
	x2: number,
	y2: number,
	res: number,
	driftX = 0,
	driftZ = 0,
): Point[] => {
	const { desAng, detAng, amp } = params
	const line: Point[] = []
	let xx = 0
	let yy = 0
	for (let i = 0; i < res; i++) {
		line.push({ x: xx, y: yy })
		const ang =
			p.noise(desAng + xx * detAng + driftX, desAng + yy * detAng, driftZ) *
			p.TAU *
			amp
		xx += Math.cos(ang)
		yy += Math.sin(ang)
	}
	const last = line[line.length - 1]
	const ang = Math.atan2(last.y, last.x) - Math.atan2(y2 - y1, x2 - x1)
	const mag = Math.hypot(x2 - x1, y2 - y1) / Math.hypot(last.x, last.y)
	const cos = Math.cos(-ang)
	const sin = Math.sin(-ang)
	return line.map((q) => ({
		x: (q.x * cos - q.y * sin) * mag,
		y: (q.x * sin + q.y * cos) * mag,
	}))
}

// Noise-driven wandering walk of res steps, rotated and scaled so it ends at (x2, y2) - (x1, y1)
export const createLine = (
	p: p5,
	x1: number,
	y1: number,
	x2: number,
	y2: number,
	res: number,
	options: LineOptions,
): Point[] => walkLine(p, lineParams(p, options), x1, y1, x2, y2, res)

// Adds the line's vertices stretched between (x1, y1) and (x2, y2); inv mirrors it, rev walks it backwards
export const vline = (
	p: p5,
	x1: number,
	y1: number,
	x2: number,
	y2: number,
	line: Point[],
	inv: boolean,
	rev: boolean,
): void => {
	const a = line[0]
	const b = line[line.length - 1]
	const lineDis = Math.hypot(b.x - a.x, b.y - a.y)
	const mul = Math.hypot(x2 - x1, y2 - y1) / lineDis
	const ang = Math.atan2(y2 - y1, x2 - x1)
	const cos = Math.cos(ang)
	const sin = Math.sin(ang)
	for (let i = 0; i < line.length; i++) {
		const q = line[rev ? line.length - 1 - i : i]
		const qy = inv ? -q.y : q.y
		p.vertex(
			x1 + (q.x * cos - qy * sin) * mul,
			y1 + (q.x * sin + qy * cos) * mul,
		)
	}
}

// Quad (x1, y1)..(x4, y4) split into subW x subH cells in a checkerboard of c1 and c2
export const grid = (
	p: p5,
	x1: number,
	y1: number,
	x2: number,
	y2: number,
	x3: number,
	y3: number,
	x4: number,
	y4: number,
	subW: number,
	subH: number,
	c1: p5.Color,
	c2: p5.Color,
): void => {
	const ps: Point[][] = []
	for (let i = 0; i <= subW; i++) ps.push([])
	for (let j = 0; j <= subH; j++) {
		const v1 = j / subH
		const nx1 = p.lerp(x1, x2, v1)
		const ny1 = p.lerp(y1, y2, v1)
		const nx2 = p.lerp(x4, x3, v1)
		const ny2 = p.lerp(y4, y3, v1)
		for (let i = 0; i <= subW; i++) {
			const v2 = i / subW
			ps[i][j] = { x: p.lerp(nx1, nx2, v2), y: p.lerp(ny1, ny2, v2) }
		}
	}
	for (let j = 0; j < subH; j++) {
		for (let i = 0; i < subW; i++) {
			p.fill((i + j) % 2 === 0 ? c1 : c2)
			p.quad(
				ps[i][j].x,
				ps[i][j].y,
				ps[i + 1][j].x,
				ps[i + 1][j].y,
				ps[i + 1][j + 1].x,
				ps[i + 1][j + 1].y,
				ps[i][j + 1].x,
				ps[i][j + 1].y,
			)
		}
	}
}

/**
 * Corners of a cell of the woven zigzag layout of the tesse pieces: the w x h cell at (x, y),
 * its corners pushed by dx and dy. Odd columns lean one way, even columns the other, and flip
 * mirrors every other row, so neighbouring cells share their edges for any dx and dy.
 */
export const wovenQuad = (
	x: number,
	y: number,
	w: number,
	h: number,
	dx: number,
	dy: number,
	oddColumn: boolean,
	flip: number,
): [Point, Point, Point, Point] => {
	if (oddColumn) {
		return [
			{ x: x - dx * flip, y: y - dy },
			{ x: x + dx * flip, y: y + h - dy },
			{ x: x + w + dx * flip, y: y + h + dy },
			{ x: x + w - dx * flip, y: y + dy },
		]
	}
	return [
		{ x: x - dx * flip, y: y + dy },
		{ x: x + w - dx * flip, y: y - dy },
		{ x: x + w + dx * flip, y: y + h - dy },
		{ x: x + dx * flip, y: y + h + dy },
	]
}

/**
 * A line that morphs over one loop: it starts at a, and its points go round an ellipse through
 * a, towards b and c, scaled by k (at phase π it is 2k of the way from a to c). Returns a at
 * phase 0 and 2π. The three lines must have as many points.
 */
export const morphLine = (
	a: Point[],
	b: Point[],
	c: Point[],
	phase: number,
	k: number,
): Point[] => {
	const kb = k * Math.sin(phase)
	const kc = k * (1 - Math.cos(phase))
	return a.map((q, i) => ({
		x: q.x + kb * (b[i].x - q.x) + kc * (c[i].x - q.x),
		y: q.y + kb * (b[i].y - q.y) + kc * (c[i].y - q.y),
	}))
}

/**
 * Adds to a path the line's points stretched between (x1, y1) and (x2, y2), as vline does for
 * p5 vertices; inv mirrors it, rev walks it backwards.
 */
export const traceLine = (
	path: Path2D,
	x1: number,
	y1: number,
	x2: number,
	y2: number,
	line: Point[],
	inv: boolean,
	rev: boolean,
): void => {
	const a = line[0]
	const b = line[line.length - 1]
	const mul = Math.hypot(x2 - x1, y2 - y1) / Math.hypot(b.x - a.x, b.y - a.y)
	const ang = Math.atan2(y2 - y1, x2 - x1)
	const cos = Math.cos(ang) * mul
	const sin = Math.sin(ang) * mul
	for (let i = 0; i < line.length; i++) {
		const q = line[rev ? line.length - 1 - i : i]
		const qy = inv ? -q.y : q.y
		path.lineTo(x1 + q.x * cos - qy * sin, y1 + q.x * sin + qy * cos)
	}
}

/**
 * Outline of a w x h cell with its top-left corner at the origin: line1 along the top and the
 * bottom, line2 down both sides, so neighbouring cells fit.
 */
export const mosaicPath = (
	line1: Point[],
	line2: Point[],
	w: number,
	h: number,
): Path2D => {
	const path = new Path2D()
	path.moveTo(line1[0].x, line1[0].y)
	for (const q of line1) path.lineTo(q.x, q.y)
	for (const q of line2) path.lineTo(q.x + w, q.y)
	for (let i = line1.length - 1; i >= 0; i--)
		path.lineTo(line1[i].x, line1[i].y + h)
	for (let i = line2.length - 1; i >= 0; i--)
		path.lineTo(line2[i].x, line2[i].y)
	return path
}
