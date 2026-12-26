// Shared by momito, momote, monto, mosaic_shards and mosaic_fans: recursive quad subdivision,
// palette interpolation, and the triangulated mosaic drawn over the subdivided rectangles.
import type p5 from "p5"

import { curvePoint } from "./curves.ts"
import { triangulatePoints } from "./delaunay.ts"

export type MosaicRect = { x: number; y: number; w: number; h: number }

// Splits a random rectangle from the first half of the list into four quarters, `steps` times
export const subdivideRects = (
	p: p5,
	start: MosaicRect,
	steps: number,
): MosaicRect[] => {
	const rects: MosaicRect[] = [start]
	for (let i = 0; i < steps; i++) {
		const index = p.floor(p.random(rects.length * 0.5))
		const r = rects[index]
		const mw = r.w * 0.5
		const mh = r.h * 0.5
		rects.push({ x: r.x, y: r.y, w: mw, h: mh })
		rects.push({ x: r.x + mw, y: r.y, w: r.w - mw, h: mh })
		rects.push({ x: r.x + mw, y: r.y + mh, w: r.w - mw, h: r.h - mh })
		rects.push({ x: r.x, y: r.y + mh, w: mw, h: r.h - mh })
		rects.splice(index, 1)
	}
	return rects
}

export const randomPaletteColor = (p: p5, colors: string[]): p5.Color =>
	p.color(colors[p.floor(p.random(colors.length))])

// Interpolated palette color at position v (wraps around the palette)
export const paletteColorAt = (
	p: p5,
	colors: string[],
	v: number,
): p5.Color => {
	const n = colors.length
	const a = Math.abs(v) % n
	const c1 = p.color(colors[Math.floor(a) % n])
	const c2 = p.color(colors[Math.floor(a + 1) % n])
	return p.lerpColor(c1, c2, a % 1)
}

export const withAlpha = (p: p5, c: p5.Color, alpha: number): p5.Color => {
	const out = p.color(c.toString())
	out.setAlpha(alpha)
	return out
}

// Layers of triangles over the centers of the rectangles: a faint wireframe, gradient
// triangles in palette colors, black triangles, interpolated colors, and a dark gradient.
export const drawMosaicTriangles = (
	p: p5,
	colors: string[],
	points: { x: number; y: number }[],
	wire: { alpha: number; weight: number } = { alpha: 2, weight: 0.6 },
): void => {
	const triangles = triangulatePoints(points)

	p.stroke(0, wire.alpha)
	p.strokeWeight(wire.weight)
	p.noFill()
	p.beginShape(p.TRIANGLES)
	for (const [a, b, c] of triangles) {
		p.vertex(a.x, a.y)
		p.vertex(b.x, b.y)
		p.vertex(c.x, c.y)
	}
	p.endShape()

	p.beginShape(p.TRIANGLES)
	for (const [a, b, c] of triangles) {
		if (p.random(1) < 0.2) continue
		p.fill(withAlpha(p, randomPaletteColor(p, colors), 60))
		p.vertex(a.x, a.y)
		p.fill(withAlpha(p, randomPaletteColor(p, colors), 0))
		p.vertex(b.x, b.y)
		p.vertex(c.x, c.y)
	}
	p.endShape()

	p.beginShape(p.TRIANGLES)
	for (const [a, b, c] of triangles) {
		if (p.random(1) < 0.2) continue
		p.fill(0)
		p.vertex(a.x, a.y)
		p.vertex(b.x, b.y)
		p.vertex(c.x, c.y)
	}
	p.endShape()

	p.beginShape(p.TRIANGLES)
	for (const [a, b, c] of triangles) {
		if (p.random(1) < 0.2) continue
		p.fill(paletteColorAt(p, colors, p.random(colors.length)))
		p.vertex(a.x, a.y)
		p.vertex(b.x, b.y)
		p.vertex(c.x, c.y)
	}
	p.endShape()

	p.stroke(0, 80)
	p.beginShape(p.TRIANGLES)
	for (const [a, b, c] of triangles) {
		if (p.random(1) < 0.2) continue
		p.fill(0, 20)
		p.vertex(a.x, a.y)
		p.fill(0, 0)
		p.vertex(b.x, b.y)
		p.vertex(c.x, c.y)
	}
	p.endShape()
}

// Rectangle filled with a vertical fade from alpha 80 to 0
export const drawShadowRect = (p: p5, r: MosaicRect, col: p5.Color): void => {
	p.beginShape()
	p.fill(withAlpha(p, col, 80))
	p.vertex(r.x, r.y)
	p.vertex(r.x + r.w, r.y)
	p.fill(withAlpha(p, col, 0))
	p.vertex(r.x + r.w, r.y + r.h)
	p.vertex(r.x, r.y + r.h)
	p.endShape(p.CLOSE)
}

// Filled ellipse as a polygon, so it keeps its stroke in WEBGL
export const drawDisc = (
	p: p5,
	x: number,
	y: number,
	d: number,
	h: number = d,
): void => {
	const steps = 24
	p.beginShape()
	for (let i = 0; i < steps; i++) {
		const a = (i / steps) * p.TWO_PI
		p.vertex(x + Math.cos(a) * d * 0.5, y + Math.sin(a) * h * 0.5)
	}
	p.endShape(p.CLOSE)
}

type TowerOptions = {
	steps: number
	heightFactor: number
	strokeWeight: number
	wires: boolean
}

// Lit isometric view of thin towers on the centers of the subdivided rectangles, standing on
// a triangulated floor of slivers in one palette color. Drawn in a 960 x 960 space, scaled
// to the canvas. With wires, curves hang between the tops of the towers.
export const drawTowers = (
	p: p5,
	colors: string[],
	options: TowerOptions,
): void => {
	const space = 960
	p.background(240)
	p.ambientLight(120, 120, 120)
	p.directionalLight(10, 20, 30, 0, -0.5, -1)
	p.directionalLight(180, 160, 160, -0.8, 0.5, -1)

	const depth = p.max(p.width, p.height) * 10
	p.ortho(-p.width / 2, p.width / 2, -p.height / 2, p.height / 2, -depth, depth)
	p.push()
	p.rotateX(p.PI * 0.25 + p.random(-0.2, 0.2))
	p.rotateZ(p.PI * (0.25 + p.random(-0.1, 0.1)))
	p.scale((2.2 * p.min(p.width, p.height)) / space)
	p.strokeWeight(options.strokeWeight)

	const rects = subdivideRects(
		p,
		{ x: -space * 0.5, y: -space * 0.5, w: space, h: space },
		options.steps,
	)

	p.noStroke()
	const points: { x: number; y: number }[] = []
	const tops: { x: number; y: number; z: number }[] = []
	for (const r of rects) {
		const h = p.min(r.w, r.h) * 0.08
		points.push({ x: r.x + r.w * 0.5, y: r.y + r.h * 0.5 })
		if (p.random(1) < 0.9) {
			tops.push({
				x: r.x + r.w * 0.5,
				y: r.y + r.h * 0.5,
				z: h * options.heightFactor,
			})
		}
	}

	p.fill(255)
	for (const t of tops) {
		p.push()
		p.translate(t.x, t.y, t.z * 0.5)
		p.rotate(p.HALF_PI * p.floor(p.random(4)))
		p.box(t.z * 0.02, t.z * 0.02, t.z)
		p.pop()
	}

	const wires = triangulatePoints(tops)
	p.noFill()
	if (options.wires) {
		p.stroke(0, 80)
		p.strokeWeight(0.4)
		for (const [a, b, c] of wires) {
			if (p.random(1) < 0.8) continue
			const dist = p.dist(a.x, a.y, a.z, b.x, b.y, b.z) * p.random(0.8, 1) * 0.3
			hangingCurve(p, a, c, dist)
			hangingCurve(p, b, c, dist)
			hangingCurve(p, b, a, dist)
		}
	}

	p.noStroke()
	p.fill(randomPaletteColor(p, colors))
	p.beginShape(p.TRIANGLES)
	for (const [a, b, c] of triangulatePoints(points)) {
		p.vertex(a.x, a.y, 4)
		p.vertex(b.x, b.y, 4)
		p.vertex(c.x, c.y, 0)
		p.vertex(a.x, a.y, 4)
		p.vertex(b.x, b.y, 4)
		p.vertex(b.x, b.y, 0)
		p.vertex(a.x, a.y, 4)
		p.vertex(b.x, b.y, 4)
		p.vertex(a.x, a.y, 0)
	}
	p.endShape()
	p.pop()
}

type Point3 = { x: number; y: number; z: number }

// Catmull-Rom curve from a to b whose control points sit `lift` above each end
const hangingCurve = (p: p5, a: Point3, b: Point3, lift: number): void => {
	const steps = 20
	p.beginShape()
	for (let i = 0; i <= steps; i++) {
		const t = i / steps
		p.vertex(
			curvePoint(a.x, a.x, b.x, b.x, t),
			curvePoint(a.y, a.y, b.y, b.y, t),
			curvePoint(a.z + lift, a.z, b.z, b.z + lift, t),
		)
	}
	p.endShape()
}
