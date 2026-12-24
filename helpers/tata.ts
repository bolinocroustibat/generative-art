import type p5 from "p5"
import { simplexNoise } from "./simplexNoise.ts"

// Grid of overlapping square tiles shared by the tata sketches. Each tile is drawn twice,
// fading from a palette color at its top edge to transparent at its bottom edge, once
// colored by column and once by row. Tiles sit at a small noise-driven depth, so the depth
// test decides which overlapping tile shows, even through transparent parts.

export type TataLayer = {
	cc: number
	ic1: number
	ic2: number
	dc: number
	det: number
	depth: number
	alpha: number
}

// Palette color at position v, blending neighbors linearly
const tataColor = (
	p: p5,
	colors: string[],
	value: number,
	alpha: number,
): p5.Color => {
	const n = colors.length
	const v = Math.abs(value) % n
	const c = p.lerpColor(
		p.color(colors[Math.floor(v) % n]),
		p.color(colors[Math.floor(v + 1) % n]),
		v % 1,
	)
	c.setAlpha(alpha)
	return c
}

// Draws one layer in a size x size space whose origin is the current top-left corner
export const drawTataLayer = (
	p: p5,
	colors: string[],
	size: number,
	layer: TataLayer,
): void => {
	const { cc, ic1, ic2, dc, det, depth, alpha } = layer
	const dd = size / (cc + 1)
	const ww = dd * 1.2
	p.noStroke()
	for (let j = 0; j <= cc; j++) {
		// One shape per row keeps the vertex buffers small
		p.beginShape(p.TRIANGLES)
		for (let i = 0; i <= cc; i++) {
			const xx = i * dd
			const yy = j * dd
			const z = simplexNoise(xx * det, yy * det) * depth
			for (const k of [i, j]) {
				const top = tataColor(p, colors, ic1 + dc * k, alpha)
				const bottom = tataColor(p, colors, ic2 + dc * k, 0)
				p.fill(top)
				p.vertex(xx, yy, z)
				p.vertex(xx + ww, yy, z)
				p.fill(bottom)
				p.vertex(xx + ww, yy + ww, z)
				p.fill(top)
				p.vertex(xx, yy, z)
				p.fill(bottom)
				p.vertex(xx + ww, yy + ww, z)
				p.vertex(xx, yy + ww, z)
			}
		}
		p.endShape()
	}
}
