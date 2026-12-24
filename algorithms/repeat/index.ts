import p5 from "p5"
import {
	applyProcessingFilter,
	createProcessingFilter,
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import repeatSource from "./repeat.frag?raw"

// Gray checkerboards drift, spin and pulse; the shader then shows the top-left quarter of the
// frame, doubled and flipped upside down. The next frame paints over that result, so the image
// feeds back into itself. The original builds a hue-shifted palette but draws only grays.
const sketch = (p: p5) => {
	let seed: number
	let repeat: p5.Shader

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		repeat = createProcessingFilter(p, repeatSource)
		seed = p.floor(p.random(999999999))
	}

	p.draw = (): void => {
		const time = p.millis() * 0.001
		p.randomSeed(seed)

		p.push()
		// Processing's 2D origin at the top-left
		p.translate(-p.width / 2, -p.height / 2)
		p.noStroke()
		p.fill(p.map(p.cos(time * p.random(100)), -1, 1, 0, 256), 250)
		p.rect(0, 0, p.width, p.height)
		for (let k = 0; k < 12; k++) {
			const x =
				p.random(p.width) * 0.5 + p.cos(time * p.random(3)) * p.width * 0.5
			const y =
				p.random(p.height) * 0.5 + p.cos(time * p.random(3)) * p.height * 0.5
			const s =
				p.random(p.width) *
				0.6 *
				p.random(1) *
				(1 + p.cos(time * p.random(8)) * p.random(0.5))
			const ra = p.random(-1, 1)
			const col1 = p.map(p.cos(time * p.random(40)), -1, 1, 0, 256)
			const col2 = p.map(p.cos(time * p.random(40)), -1, 1, 0, 256)

			const sub = p.floor(p.random(4, 10))
			const ss = s / sub
			p.push()
			p.translate(x, y)
			p.rotate(p.random(p.TWO_PI) + ra * time)
			p.translate(p.random(-s), p.random(-s))
			for (let j = 0; j < sub; j++) {
				for (let i = 0; i < sub; i++) {
					p.fill((i + j) % 2 === 0 ? col1 : col2)
					p.rect(ss * i, ss * j, ss, ss)
				}
			}
			p.pop()
		}
		p.pop()

		// The shader divides gl_FragCoord by the resolution, in device pixels
		const density = p.pixelDensity()
		applyProcessingFilter(p, repeat, {
			resolution: [p.width * density, p.height * density],
		})
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999999))
		},
		algorithmName: "repeat",
	})
}

new p5(sketch)
