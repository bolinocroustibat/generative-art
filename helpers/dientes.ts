import type p5 from "p5"

// Side of the square tooth brush, in a 960 x 960 drawing space
export const DIENTE_SIZE = 300

// Tooth outline (crown and two roots) in a unit box centered on the origin
const toothPath = (): Path2D => {
	const path = new Path2D()
	path.moveTo(-0.38, -0.3)
	path.bezierCurveTo(-0.46, -0.5, -0.2, -0.52, -0.1, -0.42)
	path.bezierCurveTo(-0.04, -0.38, 0.04, -0.38, 0.1, -0.42)
	path.bezierCurveTo(0.2, -0.52, 0.46, -0.5, 0.38, -0.3)
	path.bezierCurveTo(0.34, -0.12, 0.3, 0.0, 0.24, 0.2)
	path.bezierCurveTo(0.2, 0.36, 0.16, 0.48, 0.1, 0.44)
	path.bezierCurveTo(0.06, 0.4, 0.06, 0.1, 0.0, 0.06)
	path.bezierCurveTo(-0.06, 0.1, -0.06, 0.4, -0.1, 0.44)
	path.bezierCurveTo(-0.16, 0.48, -0.2, 0.36, -0.24, 0.2)
	path.bezierCurveTo(-0.3, 0.0, -0.34, -0.12, -0.38, -0.3)
	path.closePath()
	return path
}

let cachedPath: Path2D | null = null

// Draws a tooth of side w x h at the current origin, filled with color and alpha (0-255)
export const drawDiente = (
	p: p5,
	w: number,
	h: number,
	color: p5.Color,
	alpha: number,
	add: boolean,
): void => {
	if (!cachedPath) cachedPath = toothPath()
	const ctx = p.drawingContext as CanvasRenderingContext2D
	ctx.save()
	ctx.globalCompositeOperation = add ? "lighter" : "source-over"
	ctx.scale(w, h)
	ctx.fillStyle = `rgba(${p.red(color)}, ${p.green(color)}, ${p.blue(color)}, ${alpha / 255})`
	ctx.fill(cachedPath)
	ctx.restore()
}

// Palette position v blended between two neighbor colors with an easing exponent
export const getDienteColor = (
	p: p5,
	colors: string[],
	v: number,
	exponent: number,
): p5.Color => {
	const n = colors.length
	const value = Math.abs(v) % n
	const c1 = p.color(colors[Math.floor(value) % n])
	const c2 = p.color(colors[Math.floor(value + 1) % n])
	return p.lerpColor(c1, c2, (value % 1) ** exponent)
}
