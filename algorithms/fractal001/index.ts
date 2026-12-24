import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import gradientUrl from "./pal.png?url"
import fractalSource from "./shader.frag?raw"

// A fixed fractal: the colors come from the 256 x 1 gradient image, not from a palette
const sketch = (p: p5) => {
	let gradient: p5.Image
	let fractal: p5.Shader

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		gradient = await p.loadImage(gradientUrl)
		fractal = p.createFilterShader(fractalSource)
		render()
	}

	// The picture does not change over time, so it is drawn once
	const render = (): void => {
		p.background(0)
		fractal.setUniform("grad", gradient)
		p.filter(fractal)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: render,
		algorithmName: "fractal001",
	})
}

new p5(sketch)
