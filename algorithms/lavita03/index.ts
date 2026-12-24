import p5 from "p5"
import {
	type LavitaRegion,
	lavitaSketch,
	pickColors,
	randomRegion,
} from "../../helpers/lavita.ts"

type Rect = { x: number; y: number; w: number; h: number }

// The canvas is split 400 times into jittered rectangles; each gets its own stroke field
new p5(
	lavitaSketch("lavita03", (p, palette, field, seed) => {
		const rects: Rect[] = [{ x: 0, y: 0, w: field.width, h: field.height }]
		for (let i = 0; i < 400; i++) {
			const ind = p.floor(
				p.random(rects.length * p.random(0.5, 1) * p.random(0.01)),
			)
			const r = rects[ind]
			r.x += p.random(-10, 10) * p.random(1)
			r.y += p.random(-10, 10) * p.random(1)
			if (p.random(1) < 0.5) {
				const mw = r.w * p.random(0.2, 0.8)
				rects.push({ x: r.x, y: r.y, w: mw, h: r.h })
				rects.push({ x: r.x + mw, y: r.y, w: r.w - mw, h: r.h })
			} else {
				const mh = r.h * p.random(0.2, 0.8)
				rects.push({ x: r.x, y: r.y, w: r.w, h: mh })
				rects.push({ x: r.x, y: r.y + mh, w: r.w, h: r.h - mh })
			}
			rects.splice(ind, 1)
		}
		const regions: LavitaRegion[] = []
		for (const r of rects) {
			// Draws the random picks the field parameters follow; all fields share the full palette
			pickColors(p, palette)
			const x1 = Math.trunc(r.x)
			const y1 = Math.trunc(r.y)
			const bounds: [number, number, number, number] = [
				x1,
				y1,
				Math.trunc(r.x + r.w),
				Math.trunc(r.y + r.h),
			]
			regions.push(randomRegion(p, palette, "deformed", bounds, seed))
		}
		return regions
	}),
)
