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
	let des = 0
	let det = 0
	let amplitude = 8

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.background(0)
		p.randomSeed(seed)

		// The original is 960 px and keeps Processing's default perspective camera,
		// which p5 shares: scale the scene with the canvas height
		const sc = p.height / 960
		const spread = p.max(p.width, p.height)

		p.push()
		p.rotateX(p.random(p.TAU))
		p.rotateY(p.random(p.TAU))
		p.rotateZ(p.random(p.TAU))

		des = p.random(1000)
		det = (p.random(0.006, 0.008) * 0.5) / sc
		amplitude = 8 * sc

		const size = 80 * sc
		const r = (): number => p.random(-size, size)

		p.noStroke()
		for (let i = 0; i < 1800; i++) {
			const x = p.random(-spread, spread)
			const y = p.random(-spread, spread)
			const z = p.random(-spread, spread)
			const corners: [number, number, number][] = []
			for (let k = 0; k < 4; k++) corners.push([x + r(), y + r(), z + r()])
			p.beginShape()
			for (const [cx, cy, cz] of corners) {
				const [dx, dy, dz] = deform(cx, cy, cz)
				const col = getColor(p.random(colors.length))
				col.setAlpha(p.random(255))
				p.fill(col)
				p.vertex(dx, dy, dz)
			}
			p.endShape(p.CLOSE)
		}
		p.pop()
	}

	// The original reads the same noise for both angles and the distance
	const deform = (
		x: number,
		y: number,
		z: number,
	): [number, number, number] => {
		const n = simplexNoise(des + x * det, des + y * det)
		const a1 = n * p.TAU
		const a2 = n * p.TAU
		const dd = n * amplitude
		return [
			x + Math.cos(a2) * Math.cos(a1) * dd,
			y + Math.cos(a2) * Math.sin(a1) * dd,
			z + Math.sin(a2) * dd,
		]
	}

	// Palette position in [0, 1), wrapping around
	const getColor = (value: number): p5.Color => {
		const n = colors.length
		const v = Math.abs(value) % 1
		const ind1 = p.floor(v * n)
		const ind2 = (ind1 + 1) % n
		return p.lerpColor(
			p.color(colors[ind1]),
			p.color(colors[ind2]),
			(v * n) % 1,
		)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "tristin",
	})
}

new p5(sketch)
