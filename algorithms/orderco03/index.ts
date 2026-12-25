import p5 from "p5"

import { createOrderco } from "../../helpers/orderco.ts"

const sketch = createOrderco({
	algorithmName: "orderco03",
	cellScale: 0.8,
	powerRange: 1.2,
	colorChance: 0.5,
})

new p5(sketch)
