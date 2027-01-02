import type p5 from "p5"

// A random corner of a cell: 0 top-left, 1 top-right, 2 bottom-right (arcs) or bottom-left
// (rects), 3 the last one. Spends two random calls.
export const pickCorner = (p: p5): number => {
	const top = p.random(1) < 0.5
	const first = p.random(1) < 0.5
	return top ? (first ? 0 : 1) : first ? 2 : 3
}

// A quarter disc or a rectangle of relative size v, anchored at a random corner of the
// cell (xx, yy, sw, sh): rnd 0 draws arcs, rnd 1 draws rectangles
export const drawCornerShape = (
	p: p5,
	rnd: number,
	xx: number,
	yy: number,
	sw: number,
	sh: number,
	v: number,
): void => {
	const corner = pickCorner(p)
	if (rnd === 0) {
		const w = sw * v * 2
		const h = sh * v * 2
		if (corner === 0) p.arc(xx, yy, w, h, 0, p.HALF_PI)
		else if (corner === 1) p.arc(xx + sw, yy, w, h, p.HALF_PI, p.PI)
		else if (corner === 2) p.arc(xx + sw, yy + sh, w, h, p.PI, p.PI * 1.5)
		else p.arc(xx, yy + sh, w, h, p.PI * 1.5, p.TWO_PI)
		return
	}
	const ww = sw * v
	const hh = sh * v
	const left = corner === 0 || corner === 2
	const upper = corner < 2
	p.rect(left ? xx : xx + sw - ww, upper ? yy : yy + sh - hh, ww, hh)
}

// The same shape as drawCornerShape for a corner picked beforehand, as a new path on a 2D context
export const cornerShapePath = (
	ctx: CanvasRenderingContext2D,
	rnd: number,
	corner: number,
	xx: number,
	yy: number,
	sw: number,
	sh: number,
	v: number,
): void => {
	ctx.beginPath()
	if (rnd === 0) {
		const half = Math.PI / 2
		const cx = corner === 1 || corner === 2 ? xx + sw : xx
		const cy = corner >= 2 ? yy + sh : yy
		const start = corner * half
		ctx.moveTo(cx, cy)
		ctx.ellipse(cx, cy, sw * v, sh * v, 0, start, start + half)
		ctx.closePath()
		return
	}
	const ww = sw * v
	const hh = sh * v
	const left = corner === 0 || corner === 2
	const upper = corner < 2
	ctx.rect(left ? xx : xx + sw - ww, upper ? yy : yy + sh - hh, ww, hh)
}
