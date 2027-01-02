import p5 from "p5"
import { createOrdercoMotion } from "../../helpers/orderco.ts"

// Moving version of orderco03: the same scattered checkerboard quads. The three simplex fields
// that bend them (angle, amplitude, displacement) slide slowly around small circles, so the
// quads drift, turn and stretch. At time 0 it is the still's picture; it loops.

const sketch = createOrdercoMotion({
	algorithmName: "orderco03_motion",
	cellScale: 0.8,
	powerRange: 1.2,
	colorChance: 0.5,
})

new p5(sketch)
