import type p5 from "p5"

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
	// Corner: 0 top-left, 1 top-right, 2 bottom-right (arcs) or bottom-left (rects), 3 the last one
	const top = p.random(1) < 0.5
	const first = p.random(1) < 0.5
	const corner = top ? (first ? 0 : 1) : first ? 2 : 3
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
