import type p5 from "p5"
import { simplexNoise } from "./simplexNoise"

type Point = { x: number; y: number }

// Hex color with an alpha in 0..255, as a CSS rgba() string
export const rgba = (p: p5, color: string, alpha = 255): string => {
	const c = p.color(color)
	return `rgba(${p.red(c)},${p.green(c)},${p.blue(c)},${alpha / 255})`
}

// Filled polygon with a linear gradient running from one point to another
export const gradientQuad = (
	ctx: CanvasRenderingContext2D,
	points: Point[],
	from: Point,
	to: Point,
	color1: string,
	color2: string,
): void => {
	const gradient = ctx.createLinearGradient(from.x, from.y, to.x, to.y)
	gradient.addColorStop(0, color1)
	gradient.addColorStop(1, color2)
	ctx.fillStyle = gradient
	ctx.beginPath()
	ctx.moveTo(points[0].x, points[0].y)
	for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y)
	ctx.closePath()
	ctx.fill()
}

export const midpoint = (a: Point, b: Point): Point => ({
	x: (a.x + b.x) * 0.5,
	y: (a.y + b.y) * 0.5,
})

// Noise displacement field and the shapes drawn through it
export const createWarp = (p: p5, amplitude: number) => {
	let desAng = 0
	let detAng = 0
	let desDes = 0
	let detDes = 0

	const reset = (): void => {
		desAng = p.random(1000)
		detAng = p.random(0.0008)
		desDes = p.random(1000)
		detDes = p.random(0.006, 0.001) * 0.5
	}

	const desform = (x: number, y: number): Point => {
		const ang =
			simplexNoise(desAng + x * detAng, desAng + y * detAng) * p.TAU * 2
		const des =
			simplexNoise(desDes + x * detDes, desDes + y * detDes) * amplitude
		return { x: x + Math.cos(ang) * des, y: y + Math.sin(ang) * des }
	}

	const vline = (x1: number, y1: number, x2: number, y2: number): void => {
		const cc = Math.max(Math.floor(p.dist(x1, y1, x2, y2) * 0.2), 2)
		for (let i = 0; i < cc; i++) {
			const v = i / (cc - 1)
			const q = desform(p.lerp(x1, x2, v), p.lerp(y1, y2, v))
			p.vertex(q.x, q.y)
		}
	}

	const vrect = (x: number, y: number, w: number, h: number): void => {
		const x1 = x - w * 0.5
		const y1 = y - h * 0.5
		const x2 = x + w * 0.5
		const y2 = y + h * 0.5
		p.beginShape()
		vline(x1, y1, x2, y1)
		vline(x2, y1, x2, y2)
		vline(x2, y2, x1, y2)
		vline(x1, y2, x1, y1)
		p.endShape(p.CLOSE)
	}

	// Disc as a fan of warped triangles, each stroked on its own
	const circle = (x: number, y: number, s: number): void => {
		const r = s * 0.5
		const cc = Math.floor(Math.max(8, r * Math.PI))
		const da = p.TAU / cc
		const c = desform(x, y)
		let prev = desform(x + r, y)
		p.beginShape(p.TRIANGLES)
		for (let i = 1; i <= cc; i++) {
			const q = desform(x + Math.cos(da * i) * r, y + Math.sin(da * i) * r)
			p.vertex(q.x, q.y)
			p.vertex(prev.x, prev.y)
			p.vertex(c.x, c.y)
			prev = q
		}
		p.endShape()
	}

	// The noise offsets and scales of the field, for a sketch that moves it
	const field = () => ({ desAng, detAng, desDes, detDes })

	return { reset, desform, vrect, circle, field }
}
