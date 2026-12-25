import p5 from "p5"
import { telaSketch } from "../../helpers/tela.ts"

const sketch = telaSketch({
	name: "telab",
	detail: (p) => p.random(0.0002, 0.0006),
	count: (p) => p.floor(p.random(15, 18) * 20),
	length: (p) => p.random(120),
	pattern: () => (j, k) => Math.trunc((k + j) / 8) % 2,
	alpha: 16,
})

new p5(sketch)
