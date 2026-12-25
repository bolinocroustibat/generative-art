import p5 from "p5"
import { lavitaSketch, pickColors, randomRegion } from "../../helpers/lavita.ts"

// One field of short additive strokes over the whole canvas, 20 units from the edges
const sketch = lavitaSketch("lavita", (p, palette, field, seed) => {
	const colors = pickColors(p, palette)
	const bb = 20
	return [
		randomRegion(
			p,
			colors,
			"plain",
			[bb, bb, field.width - bb, field.height - bb],
			seed,
		),
	]
})

new p5(sketch)
