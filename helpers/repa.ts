import type p5 from "p5"
import { gradientColor, type Rgb } from "./paletteGradient.ts"

// Shared by repa and repa_01: marks scattered over a disc of radius 480 (a 960 x 960
// space centered on the origin), cut to a square with a grid of empty lines every 50,
// then pushed around by noise and colored along the palette by noise.

export type RepaMark = {
	x: number
	y: number
	// Distance from the center before displacement
	d: number
	// Value returned by the sketch's size function
	size: number
	color: Rgb
}

export type RepaSampler = () => RepaMark | null

// Each call draws one candidate mark and returns null when it falls outside the square
// or on a grid line. sizeOf runs between the placement and the displacement random
// calls, so each sketch keeps its own sequence of random numbers.
export const createRepaSampler = (
	p: p5,
	colors: readonly Rgb[],
	displacementDetailMax: number,
	sizeOf: (v: number) => number,
): RepaSampler => {
	const space = 960
	const time = p.millis() * 0.001
	const detCol = p.random(0.002)
	const desCol = p.random(10000)
	const detDes = p.random(displacementDetailMax)
	const desDes = p.random(10000)
	const bb = space * 0.42

	return () => {
		const a = p.random(p.TAU) + time * 0.01
		const v = p.random(1)
		const d = Math.sqrt(v) * space * 0.5 * p.random(0.8, 1)
		let xx = Math.cos(a) * d
		let yy = Math.sin(a) * d
		if (Math.abs(xx) > bb || Math.abs(yy) > bb) return null
		if (Math.abs(xx % 50) < 1 || Math.abs(yy % 50) < 1) return null
		const size = sizeOf(v)
		xx +=
			(p.noise(desDes + detDes * xx, desDes + detDes * yy, 999) * 2 - 1) * 300
		yy +=
			(p.noise(desDes + detDes * xx, desDes + detDes * yy, 111) * 2 - 1) * 300
		const color = gradientColor(
			colors,
			v +
				p.noise(desCol + xx * detCol, desCol + yy * detCol) * colors.length * 5,
			0.3,
		)
		return { x: xx, y: yy, d, size, color }
	}
}
