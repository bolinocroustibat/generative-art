import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const sketch = (p: p5) => {
	let seed: number

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
	}

	// Redrawn every frame like the original, which orbits with PeasyCam
	p.draw = (): void => {
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(80)
		// PeasyCam looked at the origin from 1000 units away
		p.perspective(p.PI / 3, p.width / p.height, 10, 10000)
		p.camera(0, 0, 1000, 0, 0, 0, 0, 1, 0)
		// Processing keeps P3D strokes one pixel wide at any depth
		p.linePerspective(false)
		p.orbitControl()

		p.stroke(200)
		p.noFill()
		p.translate(0, 0, -200)
		cactus(8, 50, 80)
	}

	// Stack of ribbed rings along the z axis
	const cactus = (sub: number, div: number, r: number): void => {
		const da = p.TWO_PI / sub
		for (let k = 0; k < 40; k++) {
			const h = p.map(k, 0, 40, 0, r * 20)
			p.beginShape()
			for (let i = 0; i < sub; i++) {
				let ang = i * da
				for (let j = 0; j < div; j++) {
					const rr = p.map(p.sin((j / div) * p.PI) ** 4, 0, 1, r * 0.7, r)
					p.vertex(p.cos(ang) * rr, p.sin(ang) * rr, h)
					ang += da / div
				}
			}
			p.endShape(p.CLOSE)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "cactus",
	})
}

new p5(sketch)
