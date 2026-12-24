import type p5 from "p5"

export type Rgb = [number, number, number]

export const hexToRgb = (hex: string): Rgb => {
	const v = Number.parseInt(hex.replace("#", "").slice(0, 6), 16)
	return [(v >> 16) & 255, (v >> 8) & 255, v & 255]
}

export const rgba = (c: Rgb, alpha = 255): string =>
	`rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${alpha / 255})`

export const lerpRgb = (a: Rgb, b: Rgb, t: number): Rgb => [
	a[0] + (b[0] - a[0]) * t,
	a[1] + (b[1] - a[1]) * t,
	a[2] + (b[2] - a[2]) * t,
]

// Ring between diameters s1 and s2 over angles a1..a2, fading from alpha alp1 at s1 to alp2 at s2
export const gradientRing = (
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	s1: number,
	s2: number,
	a1: number,
	a2: number,
	col: Rgb,
	alp1: number,
	alp2: number,
): void => {
	const r1 = Math.abs(s1 * 0.5)
	const r2 = Math.abs(s2 * 0.5)
	const rMin = Math.min(r1, r2)
	const rMax = Math.max(r1, r2)
	if (rMax <= 0) return
	const g = ctx.createRadialGradient(x, y, rMin, x, y, rMax)
	g.addColorStop(0, rgba(col, r1 <= r2 ? alp1 : alp2))
	g.addColorStop(1, rgba(col, r1 <= r2 ? alp2 : alp1))
	ctx.fillStyle = g
	ctx.beginPath()
	ctx.arc(x, y, rMax, a1, a2)
	ctx.arc(x, y, rMin, a2, a1, true)
	ctx.closePath()
	ctx.fill()
}

// A noise-driven wandering path from (x1, y1), rotated and stretched so it ends at (x2, y2)
export const noiseLine = (
	p: p5,
	x1: number,
	y1: number,
	x2: number,
	y2: number,
	det: number,
): [number, number][] => {
	const lar = Math.floor(p.dist(x1, y1, x2, y2))
	const desAng = Math.atan2(y2 - y1, x2 - x1)
	let ix = 0
	let iy = 0
	const des = p.random(1000)
	const points: [number, number][] = [[0, 0]]
	for (let k = 0; k < lar; k++) {
		const ang =
			(p.noise(des + ix * det, des + iy * det) * 2 - 1) * Math.PI * 3.8 + desAng
		ix += Math.cos(ang)
		iy += Math.sin(ang)
		points.push([ix, iy])
	}
	const ang = Math.atan2(iy, ix)
	const dis = Math.hypot(ix, iy)
	const rot = -ang + desAng
	const cos = Math.cos(rot)
	const sin = Math.sin(rot)
	const mul = dis > 0 ? lar / dis : Number.NaN
	return points.map(([px, py]) => [
		x1 + (px * cos - py * sin) * mul,
		y1 + (px * sin + py * cos) * mul,
	])
}

// Fills a polygon in the current color without going through p5 shapes
export const fillPath = (
	ctx: CanvasRenderingContext2D,
	points: [number, number][],
	fill: string,
): void => {
	if (points.length < 3 || !Number.isFinite(points[1][0])) return
	ctx.fillStyle = fill
	ctx.beginPath()
	ctx.moveTo(points[0][0], points[0][1])
	for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1])
	ctx.fill("evenodd")
}

// Uniform scale and centering of a 960 x 960 drawing space on the canvas
export const fit960 = (p: p5): void => {
	const s = Math.min(p.width, p.height) / 960
	p.translate((p.width - 960 * s) / 2, (p.height - 960 * s) / 2)
	p.scale(s)
}
