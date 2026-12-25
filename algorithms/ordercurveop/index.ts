import p5 from "p5"

import { createOrderco } from "../../helpers/orderco.ts"

const sketch = createOrderco({
	algorithmName: "ordercurveop",
	cellScale: 0.5,
	powerRange: 2,
	colorChance: 0.8,
})

new p5(sketch)
