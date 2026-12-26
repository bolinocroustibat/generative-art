/// <reference types="vite/client" />

// Palettes live in data/palettes/: the shared ones in files at its root (art.ts, films.ts…), each
// algorithm's own in data/palettes/algorithms/<folder>.ts.
type Palettes = Record<string, string[]>

const sharedFiles = import.meta.glob<Palettes>("../data/palettes/*.ts", {
	eager: true,
	import: "default",
})

const algorithmFiles = import.meta.glob<Palettes>(
	"../data/palettes/algorithms/*.ts",
	{ eager: true, import: "default" },
)

// Each algorithm's own palettes, keyed by its folder name
export const algorithmPalettes: Record<string, Palettes> = Object.fromEntries(
	Object.entries(algorithmFiles).map(([file, palettes]) => [
		file.replace(/^.*\//, "").replace(/\.ts$/, ""),
		palettes,
	]),
)

// Every palette by name: the shared ones, then each algorithm's under its id ("halftone" for the
// folder's palette, "word/halftone" for a variant's), so that two folders cannot hide each
// other's palettes
export const colorPalettes: Palettes = {
	...Object.assign({}, ...Object.values(sharedFiles)),
	...Object.fromEntries(
		Object.entries(algorithmPalettes).flatMap(([folder, palettes]) =>
			Object.entries(palettes).map(([key, colors]) => [
				key === folder ? folder : `${folder}/${key}`,
				colors,
			]),
		),
	),
}
