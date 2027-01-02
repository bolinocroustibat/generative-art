import p5 from "p5"
import { createOrdercoMotion } from "../../helpers/orderco.ts"

// Moving version of ordercurveop: the same checkerboard of quads stretched by power curves. The three
// simplex fields that bend them (angle, amplitude, displacement) slide slowly around small
// circles, so the quads drift, turn and stretch. At time 0 it is the still's picture; it loops.

const sketch = createOrdercoMotion({
	algorithmName: "ordercurveop_motion",
	cellScale: 0.5,
	powerRange: 2,
	colorChance: 0.8,
})

new p5(sketch)
