import type p5 from "p5"
import { type Rgb, rgbaString } from "./rgbPalette.ts"

// Shared pieces of the layered mountain landscapes: tree packing, round trees and birds.
// Everything draws on the 2D context in a 960 x 960 space.

export type ScapePoint = { x: number; y: number; s: number }

// Points kept apart by (s + other.s) * factor; a grid keeps the lookups local
export class PointPacker {
	readonly points: ScapePoint[] = []
	private cells = new Map<string, ScapePoint[]>()
	private maxS = 0
	private readonly cell = 16

	constructor(private readonly factor: number) {}

	tryAdd(x: number, y: number, s: number): boolean {
		const reach = (s + this.maxS) * this.factor
		const c0 = Math.floor((x - reach) / this.cell)
		const c1 = Math.floor((x + reach) / this.cell)
		const r0 = Math.floor((y - reach) / this.cell)
		const r1 = Math.floor((y + reach) / this.cell)
		for (let cx = c0; cx <= c1; cx++) {
			for (let cy = r0; cy <= r1; cy++) {
				const list = this.cells.get(`${cx},${cy}`)
				if (!list) continue
				for (const o of list) {
					if (Math.hypot(x - o.x, y - o.y) < (s + o.s) * this.factor)
						return false
				}
			}
		}
		const point = { x, y, s }
		this.points.push(point)
		const key = `${Math.floor(x / this.cell)},${Math.floor(y / this.cell)}`
		const list = this.cells.get(key)
		if (list) list.push(point)
		else this.cells.set(key, [point])
		this.maxS = Math.max(this.maxS, s)
		return true
	}

	// Back to front: by the bottom of each tree
	sorted(): ScapePoint[] {
		return [...this.points].sort((a, b) => a.y + a.s * 0.5 - (b.y + b.s * 0.5))
	}
}

export type TreeStyle = {
	// Crown color from the random state and the palette position
	crown: (val: number) => [Rgb, number]
	// Leaf speck color and alpha (0-255)
	speck: (val: number, va: number) => [Rgb, number]
	// Spread of the speck radius
	spread: number
	// Light side of the trunk and the branches
	light: () => Rgb
}

const fillEllipse = (
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	w: number,
	h: number,
): void => {
	ctx.beginPath()
	ctx.ellipse(x, y, Math.abs(w) / 2, Math.abs(h) / 2, 0, 0, Math.PI * 2)
	ctx.fill()
}

const triangle = (ctx: CanvasRenderingContext2D, pts: number[]): void => {
	ctx.beginPath()
	ctx.moveTo(pts[0], pts[1])
	ctx.lineTo(pts[2], pts[3])
	ctx.lineTo(pts[4], pts[5])
	ctx.fill()
}

const TRUNK_DARK: Rgb = [0x00, 0x49, 0x7c]

// Round tree: a crown sprinkled with specks, a two-tone trunk and a few side branches
export const drawTree = (
	p: p5,
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	w: number,
	h: number,
	val: number,
	style: TreeStyle,
): void => {
	const [crown, crownAlpha] = style.crown(val)
	ctx.fillStyle = rgbaString(crown, crownAlpha)
	fillEllipse(ctx, x, y, w - 1, h - 1)
	const cc = Math.trunc(
		Math.PI * w * h * p.random(0.06, p.random(0.08, 0.1)) * 0.8,
	)
	for (let i = 0; i < cc; i++) {
		const dd =
			Math.sqrt(p.random(p.random(0.05, 0.8), 1) * p.random(style.spread, 1)) *
			0.5
		const va = p.random(1)
		const ang = p.lerp(
			p.random(p.TWO_PI),
			p.lerp(p.PI, p.TWO_PI, va),
			p.random(p.random(0.4), 1),
		)
		const sw = p.random(1, 1.8)
		const [c, a] = style.speck(val, va)
		ctx.globalCompositeOperation =
			p.random(1) < 0.1 + va * 0.5 ? "lighter" : "source-over"
		ctx.fillStyle = rgbaString(c, a)
		ctx.fillRect(
			x + Math.cos(ang) * dd * w - sw / 2,
			y + Math.sin(ang) * dd * h - sw / 2,
			sw,
			sw,
		)
	}
	ctx.globalCompositeOperation = "source-over"
	const mh = h * p.random(0.6, 0.85)
	const gros = w * p.random(0.02, 0.04) * p.random(0.8, 1.2)
	const dx = gros * p.random(-1, 1) * p.random(0.8)
	const light = style.light()
	const px = x + gros * p.random(-1.5, 1.5) * p.random(1)
	const py = y - mh * p.random(0.3)
	const ax = x + dx
	const ay = y + mh
	ctx.fillStyle = rgbaString(light)
	triangle(ctx, [px, py, ax + gros * 0.2, ay, ax + gros, ay])
	ctx.fillStyle = rgbaString(TRUNK_DARK)
	triangle(ctx, [px, py, ax - gros, ay, ax + gros * 0.2, ay])
	const c = Math.trunc(p.random(1, 4))
	const dd = p.dist(px, py, ax, ay)
	ctx.fillStyle = rgbaString(style.light())
	const ddd = Math.trunc(p.random(2))
	for (let i = 0; i < c; i++) {
		const v = p.random(0.2, 0.3) + i * 0.12
		const ox = p.lerp(px, ax, v)
		const oy = p.lerp(py, ay, v)
		const g = gros * v * 0.6
		const a =
			p.PI * 1.5 +
			p.random(p.random(0.2, 0.8), 1) *
				p.HALF_PI *
				((i + ddd) % 2 === 0 ? -1 : 1)
		const d = dd * p.random(0.2, 0.4) * (0.5 + (1 - v) * 0.5) * 0.6
		triangle(ctx, [
			ox + Math.cos(a) * d,
			oy + Math.sin(a) * d,
			ox + Math.cos(a - p.HALF_PI) * g,
			oy + Math.sin(a - p.HALF_PI) * g,
			ox + Math.cos(a + p.HALF_PI) * g,
			oy + Math.sin(a + p.HALF_PI) * g,
		])
	}
}

// Black gull silhouettes where a noise field is high
export const drawBirds = (
	p: p5,
	ctx: CanvasRenderingContext2D,
	size: number,
): void => {
	ctx.fillStyle = "#000"
	const des = p.random(10000)
	const det = p.random(0.01)
	for (let k = 0; k < 100; k++) {
		const x = p.random(size)
		const vy = p.random(1)
		const y = size * vy
		if (p.noise(des + x * det, des + y * det) < 0.6) continue
		const r = p.random(3, 5) * p.random(0.5, p.lerp(1, 3, vy))
		const ang = p.random(-0.3, 0.3)
		const hdx = Math.cos(ang) * r
		const hdy = Math.sin(ang) * r
		const vdx = Math.cos(ang + p.HALF_PI) * r
		const vdy = Math.sin(ang + p.HALF_PI) * r
		const dy = p.random(-0.2, 0.2)
		ctx.beginPath()
		ctx.moveTo(x - hdx, y - hdy)
		ctx.lineTo(x - hdx * 0.5, y - hdy * 0.5)
		ctx.lineTo(x + vdx * (0.15 + dy), y + vdy * (0.15 + dy))
		ctx.lineTo(x + hdx * 0.5, y + hdy * 0.5)
		ctx.lineTo(x + hdx, y + hdy)
		ctx.lineTo(x + hdx * 0.5 + vdx * 0.05, y + hdy * 0.5 + vdy * 0.05)
		ctx.lineTo(x + vdx * (0.3 + dy), y + vdy * (0.3 + dy))
		ctx.lineTo(x - hdx * 0.5 + vdx * 0.05, y - hdy * 0.5 + vdy * 0.05)
		ctx.closePath()
		ctx.fill()
	}
}

// Triangle fading from color at the apex to nothing along the far side
export const fadeFan = (
	ctx: CanvasRenderingContext2D,
	ax: number,
	ay: number,
	bx: number,
	by: number,
	cx: number,
	cy: number,
	color: Rgb,
	alpha: number,
): void => {
	// Foot of the perpendicular from the apex onto the far side
	const ex = cx - bx
	const ey = cy - by
	const len2 = ex * ex + ey * ey || 1
	const t = ((ax - bx) * ex + (ay - by) * ey) / len2
	const fx = bx + ex * t
	const fy = by + ey * t
	const g = ctx.createLinearGradient(ax, ay, fx, fy)
	g.addColorStop(0, rgbaString(color, alpha))
	g.addColorStop(1, rgbaString(color, 0))
	ctx.fillStyle = g
	ctx.beginPath()
	ctx.moveTo(ax, ay)
	ctx.lineTo(bx, by)
	ctx.lineTo(cx, cy)
	ctx.fill()
}

// Vertical band fading from alpha1 at y1 to alpha2 at y2
export const fadeBand = (
	ctx: CanvasRenderingContext2D,
	size: number,
	y1: number,
	y2: number,
	color: Rgb,
	alpha1: number,
	alpha2: number,
): void => {
	const g = ctx.createLinearGradient(0, y1, 0, y2)
	g.addColorStop(0, rgbaString(color, alpha1))
	g.addColorStop(1, rgbaString(color, alpha2))
	ctx.fillStyle = g
	ctx.fillRect(0, y1, size, y2 - y1)
}
