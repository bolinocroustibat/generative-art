import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// WEBGL for per-vertex fill gradients, like Processing's P2D
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(rcol())

		p.push()
		p.translate(-p.width / 2, -p.height / 2)

		for (let j = 0; j < 5; j++) {
			const cx = p.width * p.random(0.3, 0.7)
			const cy = p.height * p.random(0.3, 0.7)

			const div = p.floor(p.random(2, 10))
			const seg = 20
			const r = p.max(p.width, p.height) * 0.9
			const a = p.random(p.TWO_PI)

			const cc = div * seg
			const da = p.TWO_PI / cc
			const amp = (p.TWO_PI / cc) * 0.5

			p.noStroke()
			rcol() // fill(rcol()) in the original, overridden per vertex
			const c1 = rcol()
			const c2 = p.lerpColor(c1, rcol(), 0.2)
			const ap = p.random(0.1, 0.9)
			for (let i = 0; i < cc; i++) {
				const aa = p.sin(p.map(i % seg, 0, seg, 0, p.PI)) * ap
				const a1 = a + da * i - amp * aa
				const a2 = a + da * i + amp * aa
				p.beginShape()
				p.fill(c1)
				p.vertex(cx, cy)
				p.fill(c2)
				p.vertex(cx + p.cos(a1) * r, cy + p.sin(a1) * r)
				p.vertex(cx + p.cos(a2) * r, cy + p.sin(a2) * r)
				p.endShape(p.CLOSE)
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "moley",
	})
}

new p5(sketch)
