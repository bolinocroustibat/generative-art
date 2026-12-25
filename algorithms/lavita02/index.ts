import p5 from "p5"
import { lavitaSketch, pickColors, randomRegion } from "../../helpers/lavita.ts"

// One field of noise-bent, displaced additive strokes, 50 units from the edges
const sketch = lavitaSketch("lavita02", (p, palette, field, seed) => {
	const colors = pickColors(p, palette)
	const bb = 50
	return [
		randomRegion(
			p,
			colors,
			"deformed",
			[bb, bb, field.width - bb, field.height - bb],
			seed,
		),
	]
})

new p5(sketch)
