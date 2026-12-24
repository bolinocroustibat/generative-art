import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const def = (
		x: number,
		y: number,
		z: number,
		det: number,
		amp: number,
	): [number, number, number] => {
		const a1 = simplexNoise(x * det, y * det, z * det) * p.TWO_PI * 2
		const a2 = simplexNoise(x * det, y * det, z * det) * p.TWO_PI * 2
		const a = simplexNoise(z * det, y * det, x * det) * amp
		return [
			x + Math.cos(a1) * Math.cos(a2) * a,
			y + Math.sin(a1) * Math.cos(a2) * amp,
			z + Math.sin(a2) * a,
		]
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(250)
		const fov = p.PI / 2.6
		const cameraZ = p.height / 2 / Math.tan(fov / 2)
		p.perspective(fov, p.width / p.height, cameraZ / 10, cameraZ * 10)
		p.push()
		// Drawn in a space 960 units tall, scaled to the canvas
		p.scale(1.2 * (p.height / 960))
		const w = 960
		p.strokeWeight(1)
		for (let k = 0; k < 30; k++) {
			const x1 = w * p.random(-0.5, 0.5)
			const x2 = x1 + p.random(200)
			const y1 = w * p.random(-0.5, 0.5)
			const det = p.random(0.001) * 20 * p.random(1)
			const amp = p.random(200)
			const col = rcol()
			p.beginShape(p.POINTS)
			for (let i = 0; i < 5000; i++) {
				const v = p.random(1)
				const [x, y, z] = def(p.lerp(x1, x2, v), y1, 0, det, amp)
				col.setAlpha(p.random(190))
				p.stroke(col)
				p.vertex(x, y, z)
			}
			p.endShape()
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "crayon",
	})
}

new p5(sketch)
