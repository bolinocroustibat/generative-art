import type p5 from "p5"

// Palette position v blended between two neighbor colors with an easing exponent
export const getPaletteColor = (
	p: p5,
	colors: p5.Color[],
	v: number,
	exponent: number,
): p5.Color => {
	const n = colors.length
	const value = Math.abs(v) % n
	const c1 = colors[Math.floor(value) % n]
	const c2 = colors[Math.floor(value + 1) % n]
	return p.lerpColor(c1, c2, (value % 1) ** exponent)
}

export const loadImages = (p: p5, urls: string[]): Promise<p5.Image[]> =>
	Promise.all(urls.map((url) => p.loadImage(url)))

// Copy of a color with alpha (0-255)
export const withAlpha = (p: p5, c: p5.Color, alpha: number): p5.Color => {
	const copy = p.color(c)
	copy.setAlpha(alpha)
	return copy
}
