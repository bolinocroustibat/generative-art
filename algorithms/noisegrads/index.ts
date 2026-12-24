import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// WEBGL for the per-vertex colors of the gradient strips
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)

		p.push()
		// Keep the Processing origin at the top-left
		p.translate(-p.width / 2, -p.height / 2)
		const [br, bg, bb0] = rcol()
		p.background(br, bg, bb0)

		const cc = 60
		const cg = 5
		const gs = p.width / (cc * cg)

		const bb = 0
		// Strips run across the width; rows fill the height
		const ts = p.width - bb * 2
		const ss = (p.height - bb * 2) / cc
		// The Processing sketch was 960 x 960: the flow walk runs in its units
		const ss0 = 960 / cc

		p.stroke(0, 120)
		p.strokeWeight(1)
		p.beginShape(p.POINTS)
		for (let j = 0; j < p.height; j += gs) {
			for (let i = 0; i < p.width; i += gs) {
				p.vertex(i, j)
			}
		}
		p.endShape()

		p.stroke(0, 40)
		p.fill(255, 4)
		p.rect(bb - 2, bb - 2, ts + 4, p.height + 4)
		p.noFill()
		const cor = 16
		let det = p.random(0.01)
		const mountains: [number, number][][] = []
		for (let i = -cor / 2; i < cc + cor / 2; i++) {
			p.stroke(0, 40)
			p.fill(255, p.random(8))
			p.rect(bb, bb + ss * i, ts, ss)
			p.strokeWeight(1)
			p.line(bb, bb + (i + 0.5 - 2) * ss, p.width - bb, bb + (i + 0.5) * ss)

			const mountain: [number, number][] = []
			let lx = 0
			let ly = (i + 0.5) * ss0
			det *= p.random(0.99, 1.01)
			for (let iter = 0; iter < 1100; iter++) {
				const ang = p.map(
					p.noise(lx * det, ly * det),
					0,
					1,
					p.PI * 1.5,
					p.PI * 2.5,
				)
				lx += p.cos(ang)
				ly += p.sin(ang)
				mountain.push([lx, ly])
			}

			// Stretch the walk so it runs from the left edge to the right edge
			const [fx, fy] = mountain[0]
			const [lpx, lpy] = mountain[mountain.length - 1]
			const dis = p.dist(fx, fy, lpx, lpy)
			const ang = p.atan2(lpy - fy, lpx - fx)
			const ca = p.cos(-ang)
			const sa = p.sin(-ang)
			// Horizontal stretch to the width, vertical amplitude kept relative to the height
			const sc = ts / dis
			const scy = p.height / dis
			const sy = bb + (i + 0.5) * ss
			for (const pt of mountain) {
				const dx = pt[0] - fx
				const dy = pt[1] - fy
				pt[0] = bb + (dx * ca - dy * sa) * sc
				pt[1] = sy + (dx * sa + dy * ca) * scy
			}
			mountains.push(mountain)
		}

		p.noStroke()
		for (let i = 0; i < mountains.length - 1; i++) {
			const mountain1 = mountains[i]
			const mountain2 = mountains[i + 1]

			const ic = p.random(colors.length)
			let vc = p.random(1) * p.random(100)
			if (p.random(1) < 0.1) vc *= p.random(10)

			p.beginShape(p.QUADS)
			for (let j = 0; j < mountain1.length - 1; j++) {
				const p1 = mountain1[j]
				const p2 = mountain1[j + 1]
				const p3 = mountain2[j + 1]
				const p4 = mountain2[j]
				const c1 = getColor(ic + vc * j)
				p.fill(c1[0], c1[1], c1[2])
				p.vertex(p1[0], p1[1])
				p.vertex(p2[0], p2[1])
				const c2 = getColor(ic + vc * (j + 1))
				p.fill(c2[0], c2[1], c2[2], 180)
				p.vertex(p3[0], p3[1])
				p.vertex(p4[0], p4[1])
			}
			p.endShape()
		}
		p.pop()
	}

	const rcol = (): Rgb => rgbColors[p.floor(p.random(rgbColors.length))]

	const getColor = (v: number): Rgb => {
		const value = Math.abs(v) % rgbColors.length
		const c1 = rgbColors[p.floor(value) % rgbColors.length]
		const c2 = rgbColors[p.floor(value + 1) % rgbColors.length]
		const t = value % 1
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "noisegrads",
	})
}

new p5(sketch)
