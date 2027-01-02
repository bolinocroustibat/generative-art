import type p5 from "p5"
import * as settings from "../settings.ts"
import { algorithmFile, isMotionId, stillOf } from "./algorithmId.ts"
import { getMoviePalette } from "./moviesPalettesApi"
import { pageAlgorithm } from "./outputPath.ts"
import { algorithmPalettes, colorPalettes } from "./palettes.ts"

export const rgbToHex = (rgb: [number, number, number]): string => {
	return `#${rgb
		.map((x) => {
			const hex = Math.round(Math.max(0, Math.min(255, x))).toString(16)
			return hex.length === 1 ? `0${hex}` : hex
		})
		.join("")}`
}

// ?palette=own asks for the algorithm's own palette, even when settings.ts sets COLOR_PALETTE
export const OWN_PALETTE = "own"

// ?palette= in the URL (set by the explorer), then COLOR_PALETTE in settings.ts, which is
// optional: commented out, each algorithm uses its own palette
const configuredPalette = (): string | undefined => {
	if (typeof window !== "undefined") {
		const query = new URLSearchParams(window.location.search).get("palette")
		if (query === OWN_PALETTE) return undefined
		if (query) return query
	}
	const value = (settings as { COLOR_PALETTE?: string }).COLOR_PALETTE
	return value || undefined
}

// The palette of the algorithm on screen: data/palettes/algorithms/<folder>.ts, under the variant's
// file name for a variant, else under the folder name. A moving version takes its still's
// palette: tesse/tesse_5_motion draws with the tesse_5 key, spiral_motion with the spiral key.
const algorithmPalette = (): string[] | undefined => {
	const id = pageAlgorithm()
	const { folder, stem } = algorithmFile(isMotionId(id) ? stillOf(id) : id)
	const palettes = folder ? algorithmPalettes[folder] : undefined
	if (!palettes) return undefined
	return (stem === "index" ? undefined : palettes[stem]) ?? palettes[folder]
}

/**
 * Returns the palette to draw with, in this order: the name passed in, ?palette= in the URL,
 * COLOR_PALETTE from settings.ts, the palette of the algorithm on screen, then the "default"
 * palette. ?palette=own skips COLOR_PALETTE.
 * A name that is not a local palette is looked up in the movies palettes API.
 * @throws Error if a named palette is neither local nor in the movies API
 */
export const getColorPalette = async (
	paletteName?: string,
): Promise<string[]> => {
	const name = paletteName || configuredPalette()
	if (!name) {
		const own = algorithmPalette()
		if (own) return own
		console.log('No palette for this algorithm, using "default"')
		return colorPalettes.default
	}

	if (colorPalettes[name]) {
		console.log(`Using local color palette: "${name}"`)
		return colorPalettes[name]
	}

	console.log(`Local palette "${name}" not found, trying movies API...`)
	try {
		return await getMoviePalette(name)
	} catch {
		throw new Error(
			`Color palette "${name}" not found locally or in movies API. Available local palettes: ${Object.keys(colorPalettes).join(", ")}`,
		)
	}
}

/**
 * Returns a random color from the palette
 * @param p - The p5 instance
 * @param colors - Array of color strings
 * @returns A p5.Color object
 */
export const getRandomColor = (p: p5, colors: string[]): p5.Color => {
	return p.color(colors[p.floor(p.random(colors.length))])
}

/**
 * Returns an interpolated color based on a random position in the palette
 * @param p - The p5 instance
 * @param colors - Array of color strings
 * @returns A p5.Color object
 */
export const getInterpolatedRandomColor = (
	p: p5,
	colors: string[],
): p5.Color => {
	return getInterpolatedColor(p, colors, p.random(colors.length))
}

/**
 * Returns an interpolated color between two adjacent colors in the palette
 * @param p - The p5 instance
 * @param colors - Array of color strings
 * @param position - Position in the color palette (can be fractional)
 * @returns A p5.Color object
 */
export const getInterpolatedColor = (
	p: p5,
	colors: string[],
	position: number,
): p5.Color => {
	position = p.abs(position)
	position = position % colors.length
	const c1 = colors[p.floor(position % colors.length)]
	const c2 = colors[p.floor((position + 1) % colors.length)]
	return p.lerpColor(p.color(c1), p.color(c2), position % 1)
}

/**
 * Returns a color with random alpha value
 * @param p - The p5 instance
 * @param color - Base color (string or p5.Color)
 * @param minAlpha - Minimum alpha value (0-255)
 * @param maxAlpha - Maximum alpha value (0-255)
 * @returns A p5.Color object
 */
export const getColorWithRandomAlpha = (
	p: p5,
	color: string | p5.Color,
	minAlpha = 100,
	maxAlpha = 255,
): p5.Color => {
	const c = typeof color === "string" ? p.color(color) : color
	const alpha = p.random(minAlpha, maxAlpha)
	c.setAlpha(alpha)
	return c
}

/**
 * Returns a slightly varied version of the input color
 * @param p - The p5 instance
 * @param color - Base color (string or p5.Color)
 * @param amount - Maximum amount of variation (0-255)
 * @returns A p5.Color object
 */
export const getVariedColor = (
	p: p5,
	color: string | p5.Color,
	amount = 20,
): p5.Color => {
	const c = typeof color === "string" ? p.color(color) : color
	const r = p.red(c) + p.random(-amount, amount)
	const g = p.green(c) + p.random(-amount, amount)
	const b = p.blue(c) + p.random(-amount, amount)
	return p.color(r, g, b)
}
