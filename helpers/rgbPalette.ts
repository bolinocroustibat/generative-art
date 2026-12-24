import type p5 from "p5"

export type Rgb = [number, number, number]

// Palette hex strings as RGB triples
export const toRgb = (p: p5, colors: string[]): Rgb[] =>
	colors.map((hex): Rgb => {
		const c = p.color(hex)
		return [p.red(c), p.green(c), p.blue(c)]
	})

// Linear blend of two colors
export const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb => [
	a[0] + (b[0] - a[0]) * t,
	a[1] + (b[1] - a[1]) * t,
	a[2] + (b[2] - a[2]) * t,
]

// Palette position v blended between two neighbor colors with an easing exponent
export const paletteRgb = (rgb: Rgb[], v: number, exponent: number): Rgb => {
	const n = rgb.length
	const value = Math.abs(v) % n
	const c1 = rgb[Math.floor(value) % n]
	const c2 = rgb[Math.floor(value + 1) % n]
	return mixRgb(c1, c2, (value % 1) ** exponent)
}

// CSS color string; alpha in 0-255
export const rgbaString = (c: Rgb, alpha = 255): string =>
	`rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${Math.max(0, Math.min(1, alpha / 255))})`
