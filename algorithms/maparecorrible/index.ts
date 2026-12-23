import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 800 x 400
const DESIGN_HEIGHT = 400
const IDLE_MS = 2000

// A map of noise drawn as a grid of rings: blue water, brown land, dragged with the mouse.
// Without input the map drifts on its own.
const sketch = (p: p5) => {
	let seed: number
	const ns1 = 0.003
	let posX = 0
	let posY = 0
	let lastInput = Number.NEGATIVE_INFINITY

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
		posX = 0
		posY = 0
	}

	p.draw = (): void => {
		const unit = p.height / DESIGN_HEIGHT
		if (p.millis() - lastInput > IDLE_MS) {
			const t = p.millis() * 0.0002
			posX += p.cos(t) * 1.2
			posY += p.sin(t * 0.7) * 0.6
		}
		const tam = 10
		p.background(252)
		p.noStroke()
		const cols = p.ceil(p.width / unit / tam)
		const rows = p.ceil(p.height / unit / tam)
		p.push()
		p.scale(unit)
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				const x = i * tam + tam / 2
				const y = j * tam + tam / 2
				let val = p.noise((x + posX) * ns1, (y + posY) * ns1)
				if (val < 0.5) val = p.sin(val * p.PI) * 0.5
				if (val > 0.5) val = 0.5 - p.sin(val * p.PI) * 0.5
				const dim = p.map(val, 0, 1, tam, 0)
				if (val > 0.3) p.fill(20, 120, 255)
				else p.fill(80, 40, 4)
				p.ellipse(x, y, dim, dim)
				p.fill(252)
				p.ellipse(x, y, dim / 3, dim / 3)
			}
		}
		p.pop()
	}

	p.mouseDragged = (): void => {
		lastInput = p.millis()
		const unit = p.height / DESIGN_HEIGHT
		posX += (p.pmouseX - p.mouseX) / unit
		posY += (p.pmouseY - p.mouseY) / unit
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "maparecorrible",
	})
}

new p5(sketch)
