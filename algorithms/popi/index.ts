import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { paletteRgb, type Rgb, toRgb } from "../../helpers/rgbPalette.ts"

// Squares growing from thirty black dots, their outlines piling up frame after
// frame, drawn in a 960 x 960 space centered on the canvas
const SPACE = 960

const sketch = (p: p5) => {
	let seed: number
	let rgb: Rgb[] = []
	let points: Array<{ x: number; y: number; z: number }> = []
	let frame = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		rgb = toRgb(p, await getColorPalette())
		seed = p.floor(p.random(999999))
		generate()
	}

	const toSpace = (): void => {
		const scale = Math.min(p.width, p.height) / SPACE
		p.translate((p.width - SPACE * scale) / 2, (p.height - SPACE * scale) / 2)
		p.scale(scale)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(190)
		frame = 0
		points = []
		p.push()
		toSpace()
		p.stroke(0)
		p.fill(0)
		for (let i = 0; i < 30; i++) {
			const x = p.random(SPACE)
			const y = p.random(SPACE)
			p.ellipse(x, y, 20, 20)
			points.push({ x, y, z: 2 })
		}
		p.pop()
	}

	p.draw = (): void => {
		if (points.length === 0) return
		frame++
		p.push()
		toSpace()
		p.rectMode(p.CENTER)
		p.noFill()
		const [r, g, b] = paletteRgb(rgb, frame * 0.2, 1.8)
		for (const pt of points) {
			pt.z += 0.008
			pt.z *= 1.003
			p.stroke(r, g, b, p.random(120))
			p.rect(pt.x, pt.y, pt.z, pt.z)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "popi",
	})
}

new p5(sketch)
