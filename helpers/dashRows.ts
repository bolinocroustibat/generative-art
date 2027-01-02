import { type AtlasSprite, packSprites } from "./spriteAtlas.ts"

/** A dash along a row, from `from` to `to` (in the row's units), stroked in `color` */
export type Dash = { from: number; to: number; color: string }

/**
 * A straight row of round-capped dashes: its offset across the rows, its stroke weight, and where
 * it starts and ends along its length. The row repeats with period end − start, so a row shifted
 * along its length wraps its last dashes round to its start.
 */
export type DashRow = {
	offset: number
	weight: number
	start: number
	end: number
	dashes: Dash[]
}

type StoredRow = AtlasSprite & { offset: number; start: number; period: number }

/**
 * Draws the rows on a canvas `width` x `height` pixels (the context in pixels), turned by `angle`
 * about its center: rows run along `angle`, and row `i` is shifted along its length by `shift(i)`.
 */
export type DrawDashRows = (
	ctx: CanvasRenderingContext2D,
	width: number,
	height: number,
	angle: number,
	shift: (i: number) => number,
) => void

// Widest strip an atlas page holds
const MAX_STRIP = 4000

/**
 * Draws each row once into atlas pages, at twice the canvas resolution (`unitPx` canvas pixels per
 * row unit) when a page is wide enough, so that turned and scaled down the rows stay as sharp as
 * strokes drawn at pixel density 2. Each dash is stroked `passes` times with the given composite
 * operation. Returns the function that draws them; only the part of each row inside the canvas
 * is copied.
 */
export const createDashRows = (
	rows: DashRow[],
	unitPx: number,
	passes = 1,
	composite: GlobalCompositeOperation = "source-over",
): DrawDashRows => {
	const longest = Math.max(1, ...rows.map((row) => row.end - row.start))
	const pxPerUnit = Math.min(unitPx * 2, MAX_STRIP / longest)
	const stored: StoredRow[] = rows.map((row) => {
		const pad = Math.ceil((row.weight * pxPerUnit) / 2) + 2
		return {
			w: Math.max(1, Math.round((row.end - row.start) * pxPerUnit)),
			h: pad * 2,
			page: 0,
			sx: 0,
			sy: 0,
			offset: row.offset,
			start: row.start,
			period: 0,
		}
	})
	const pages = packSprites(stored)
	const contexts = pages.map((page) => page.getContext("2d"))
	rows.forEach((row, i) => {
		const s = stored[i]
		const ctx = contexts[s.page]
		if (!ctx) return
		// The period is the strip's whole width, so two copies side by side join without a seam
		s.period = s.w / pxPerUnit
		ctx.save()
		ctx.beginPath()
		ctx.rect(s.sx, s.sy, s.w, s.h)
		ctx.clip()
		ctx.translate(s.sx, s.sy + s.h / 2)
		ctx.scale(pxPerUnit, pxPerUnit)
		ctx.lineCap = "round"
		ctx.lineWidth = row.weight
		ctx.globalCompositeOperation = composite
		for (const dash of row.dashes) {
			const from = dash.from - row.start
			const to = dash.to - row.start
			ctx.strokeStyle = dash.color
			// A dash whose cap crosses an end of the strip is drawn again one period away
			for (const k of [-1, 0, 1]) {
				const a = from + k * s.period
				const b = to + k * s.period
				if (b + row.weight < 0 || a - row.weight > s.period) continue
				for (let pass = 0; pass < passes; pass++) {
					ctx.beginPath()
					ctx.moveTo(a, 0)
					ctx.lineTo(b, 0)
					ctx.stroke()
				}
			}
		}
		ctx.restore()
	})
	// Immutable bitmaps, which the browser uploads to the GPU once rather than at each copy
	const bitmaps = pages.map((page) => {
		const copy = new OffscreenCanvas(page.width, page.height)
		copy.getContext("2d")?.drawImage(page, 0, 0)
		return copy.transferToImageBitmap()
	})

	return (ctx, width, height, angle, shift): void => {
		const k = unitPx / pxPerUnit
		const ux = Math.cos(angle)
		const uy = Math.sin(angle)
		ctx.save()
		ctx.translate(width / 2, height / 2)
		ctx.rotate(angle)
		ctx.scale(k, k)
		stored.forEach((s, i) => {
			const page = bitmaps[s.page]
			// The part of the row inside the canvas, in strip pixels from the canvas center
			const y = s.offset * unitPx
			const margin = (s.h / 2) * k + 2
			let t0 = -Infinity
			let t1 = Infinity
			for (const [u, c, size] of [
				[ux, -uy * y, width],
				[uy, ux * y, height],
			]) {
				if (Math.abs(u) < 1e-9) continue
				const a = (-size / 2 - margin - c) / u
				const b = (size / 2 + margin - c) / u
				t0 = Math.max(t0, Math.min(a, b))
				t1 = Math.min(t1, Math.max(a, b))
			}
			if (t0 >= t1) return
			t0 /= k
			t1 /= k
			const m = (((shift(i) % s.period) + s.period) % s.period) * pxPerUnit
			const x = s.start * pxPerUnit + m
			const top = s.offset * pxPerUnit - s.h / 2
			// The strip and its copy one period to the left, each cut to the visible part
			for (const left of [x, x - s.w]) {
				const from = Math.max(0, Math.floor(t0 - left))
				const to = Math.min(s.w, Math.ceil(t1 - left))
				if (to <= from) continue
				const w = to - from
				ctx.drawImage(page, s.sx + from, s.sy, w, s.h, left + from, top, w, s.h)
			}
		})
		ctx.restore()
	}
}
