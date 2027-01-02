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

// Noise-driven wandering walk of res steps, rotated and scaled so it ends at (x2, y2) - (x1, y1)
export const createLine = (
	p: p5,
	x1: number,
	y1: number,
	x2: number,
	y2: number,
	res: number,
	options: LineOptions,
): Point[] => {
	const line: Point[] = []
	let xx = 0
	let yy = 0
	const desAng = p.random(1000)
	const detAng = p.random(options.detMax)
	const amp = p.random(options.ampMin, 1) * options.ampMul
	for (let i = 0; i < res; i++) {
		line.push({ x: xx, y: yy })
		const ang =
			p.noise(desAng + xx * detAng, desAng + yy * detAng) * p.TAU * amp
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
