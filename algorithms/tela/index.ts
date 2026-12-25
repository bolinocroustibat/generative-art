import p5 from "p5"
import { telaSketch } from "../../helpers/tela.ts"

const sketch = telaSketch({
	name: "tela",
	detail: (p) => p.random(0.0002, 0.0003) * 0.4,
	count: (p) => p.floor(p.random(16, 18) * 20),
	length: (p) => p.random(60, 80),
	pattern: (p) => {
		const trame = p.floor(p.random(8, 20))
		return (j, k) =>
			(Math.trunc((k + j) / trame) % 2) + (Math.trunc(j / trame) % 3)
	},
	alpha: 12,
})

new p5(sketch)
