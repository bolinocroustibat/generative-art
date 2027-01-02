import type p5 from "p5"

import { paletteRgb, type Rgb } from "./rgbPalette.ts"

// Shared by llgg_motion and moisai_motion: the palette color of a mosaic tile whose noise point
// (x, y) moves along a loop circle. At phase 0 it is p5's noise(x, y), so the tile keeps the
// still's color; `flow` is the circle's radius in noise units.
export const flowingTileColor = (
	p: p5,
	rgb: Rgb[],
	x: number,
	y: number,
	phase: number,
	flow: number,
): Rgb =>
	paletteRgb(
		rgb,
		p.noise(x + flow * Math.sin(phase), y, flow * (1 - Math.cos(phase))) *
			rgb.length *
			2,
		0.5,
	)
