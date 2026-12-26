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
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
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

		// The original canvas was 960 px: keep its noise scale and step length
		const unit = p.min(p.width, p.height) / 960

		const cc = 80
		const ss = p.height / cc
		const steps = (p.width / unit) * 0.2

		let det = p.random(0.01)
		for (let i = 0; i < cc; i++) {
			const mountain: [number, number][] = []
			let lx = 0
			let ly = (i + 0.5) * ss
			det *= p.random(0.99, 1.01)
			const vel =
				(0.5 + p.noise((lx / unit) * det, (ly / unit) * det) * 0.8) *
				p.random(3, 5) *
				unit
			for (let j = 0; j <= steps; j++) {
				const ang = p.map(
					p.noise((lx / unit) * det, (ly / unit) * det),
					0,
					1,
					p.PI * 1.5,
					p.PI * 2.5,
				)
				mountain.push([lx, ly])
				lx += p.cos(ang) * vel
				ly += p.sin(ang) * vel
			}
			p.stroke(rcol())
			p.strokeWeight(p.random(0.5, 2) * unit)
			p.fill(rcol())
			const segments = p.random(1) >= 0.9
			if (segments) p.beginShape(p.LINES)
			else p.beginShape()
			p.vertex(0, p.height)
			for (let j = 0; j < mountain.length - 1; j++) {
				const [x, y] = mountain[j]
				p.vertex(x, p.constrain(y, 0, p.height))
			}
			// LINES pairs its vertices: an odd last one makes endShape throw
			if (!segments || mountain.length % 2 === 1) p.vertex(p.width, p.height)
			p.endShape()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "mountain2",
	})
}

new p5(sketch)
