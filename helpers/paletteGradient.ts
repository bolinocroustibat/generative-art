import type p5 from "p5"

export type Rgb = [number, number, number]

// Palette as RGB triples, for sketches that blend colors by hand
export const paletteToRgb = (p: p5, palette: readonly string[]): Rgb[] =>
	palette.map((hex): Rgb => {
		const c = p.color(hex)
		return [p.red(c), p.green(c), p.blue(c)]
	})

// Color at position v along the palette, wrapping around: the integer part picks two
// neighboring colors and the fractional part, raised to `exponent`, blends them
export const gradientColor = (
	colors: readonly Rgb[],
	value: number,
	exponent: number,
): Rgb => {
	const n = colors.length
	const v = Math.abs(value) % n
	const c1 = colors[Math.floor(v) % n]
	const c2 = colors[Math.floor(v + 1) % n]
	const t = (v % 1) ** exponent
	return [
		c1[0] + (c2[0] - c1[0]) * t,
		c1[1] + (c2[1] - c1[1]) * t,
		c1[2] + (c2[2] - c1[2]) * t,
	]
}
