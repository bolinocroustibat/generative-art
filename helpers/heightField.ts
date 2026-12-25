// A height function sampled once on a grid, then read anywhere with bilinear interpolation,
// together with its slope. Walking perpendicular to the slope follows a contour line.

export class HeightField {
	readonly cell: number
	readonly columns: number
	readonly rows: number
	private data: Float32Array

	// Covers width x height canvas pixels with cells of `cell` pixels, plus a spare row and
	// column; `height` is called row by row, left to right
	constructor(
		width: number,
		height: number,
		cell: number,
		heightAt: (x: number, y: number) => number,
	) {
		this.cell = cell
		this.columns = Math.ceil(width / cell) + 2
		this.rows = Math.ceil(height / cell) + 2
		this.data = new Float32Array(this.columns * this.rows)
		for (let j = 0; j < this.rows; j++) {
			for (let i = 0; i < this.columns; i++) {
				this.data[j * this.columns + i] = heightAt(i * cell, j * cell)
			}
		}
	}

	// Height and its change across one cell in x and in y, at a canvas position
	sample(x: number, y: number): [number, number, number] {
		const gw = this.columns
		const field = this.data
		const fx = Math.min(gw - 2, Math.max(0, x / this.cell))
		const fy = Math.min(this.rows - 2, Math.max(0, y / this.cell))
		const i = Math.floor(fx)
		const j = Math.floor(fy)
		const tx = fx - i
		const ty = fy - j
		const a = field[j * gw + i]
		const b = field[j * gw + i + 1]
		const c = field[(j + 1) * gw + i]
		const d = field[(j + 1) * gw + i + 1]
		const h = (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty
		const dx = (b - a) * (1 - ty) + (d - c) * ty
		const dy = (c - a) * (1 - tx) + (d - b) * tx
		return [h, dx, dy]
	}
}
