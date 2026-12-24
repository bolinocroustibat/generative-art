import brush01 from "../data/images/brush2020/brush01.png?url"
import brush02 from "../data/images/brush2020/brush02.png?url"
import brush03 from "../data/images/brush2020/brush03.png?url"
import brush04 from "../data/images/brush2020/brush04.png?url"

// Four white paint strokes with soft alpha, shared by the brush sketches
const BRUSH_URLS = [brush01, brush02, brush03, brush04]

export const loadBrushes2020 = (): Promise<HTMLImageElement[]> =>
	Promise.all(
		BRUSH_URLS.map(async (url) => {
			const img = new Image()
			img.src = url
			await img.decode()
			return img
		}),
	)

// Colored copies of white brushes (images or canvases), cached by brush, color and resolution
export const createBrushTinter = (
	brushes: CanvasImageSource[],
	resolution: number,
): ((index: number, r: number, g: number, b: number) => HTMLCanvasElement) => {
	const cache = new Map<string, HTMLCanvasElement>()
	return (index, r, g, b) => {
		const key = `${index},${r | 0},${g | 0},${b | 0}`
		const hit = cache.get(key)
		if (hit) return hit
		const canvas = document.createElement("canvas")
		canvas.width = resolution
		canvas.height = resolution
		const ctx = canvas.getContext("2d")
		if (ctx) {
			ctx.drawImage(brushes[index], 0, 0, resolution, resolution)
			ctx.globalCompositeOperation = "source-in"
			ctx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`
			ctx.fillRect(0, 0, resolution, resolution)
		}
		cache.set(key, canvas)
		return canvas
	}
}
