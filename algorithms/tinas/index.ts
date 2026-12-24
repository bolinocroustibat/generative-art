import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { makeFbm } from "../../helpers/tetan.ts"

const { fbm, ridgedMF } = makeFbm({
	amp: 0.44,
	xMul: 2.2,
	yMul: 1.8,
	ampMul: 0.4,
})

const sketch = (p: p5) => {
	let seed: number

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		// Drawn in a space where the short side of the canvas is 960 units
		const unit = p.min(p.width, p.height) / 960
		const w = p.width / unit
		const h = p.height / unit

		const detAng = p.random(0.003, 0.004)
		const desAng = p.random(1000)
		const detDes = p.random(0.0005, 0.001) * 1.2
		const desDes = p.random(1000)

		const dis = (x: number, y: number): [number, number] => {
			const ang =
				fbm(seed + desAng + x * detAng, desAng + y * detAng) * p.PI * 7
			const des =
				ridgedMF(desDes + x * detDes, seed + desDes + y * detDes) * 180
			return [x + Math.cos(ang) * des, y + Math.sin(ang) * des]
		}

		p.resetMatrix()
		p.background(236)
		p.scale(unit)
		p.noStroke()
		p.fill(20, 20, 80, 220)

		const lines = p.floor(20 * (w / 960))
		for (let i = 0; i < lines; i++) {
			const x1 = p.random(w)
			const x2 = p.random(w)
			p.random()
			p.random(4)
			const sub = p.floor(p.random(80, 140)) * 8
			const maxSize = p.random(5, 9) * p.random(0.5, 1.2)
			for (let j = 0; j < sub; j++) {
				const v = j / (sub - 1)
				const xx = p.lerp(x1, x2, v)
				const yy = p.lerp(0, h, v)
				const ss = Math.abs(Math.cos(v * j * 0.2 + xx * 0.2) * maxSize * 0.6)
				const [x, y] = dis(xx, yy)
				p.circle(x, y, ss)
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "tinas",
	})
}

new p5(sketch)
