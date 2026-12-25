import p5 from "p5"

import { createOrderco } from "../../helpers/orderco.ts"

const sketch = createOrderco({
	algorithmName: "orderco",
	cellScale: 0.5,
	powerRange: 2,
	colorChance: 0.8,
	seed: 934171,
})

new p5(sketch)
