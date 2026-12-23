import p5 from "p5"
import {
	applyProcessingFilter,
	createProcessingFilter,
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import postSource from "./post.frag?raw"

type Circle = { x: number; y: number; s: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let post: p5.Shader

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// WEBGL for per-vertex fill gradients, with the origin moved back to the top-left
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.smooth()
		p.pixelDensity(2)
		colors = await getColorPalette()
		post = createProcessingFilter(p, postSource)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(0)
		p.push()
		p.translate(-p.width / 2, -p.height / 2)

		const span = p.min(p.width, p.height)
		const points: Circle[] = []
		for (let i = 0; i < 10000; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = span * p.random(0.8)
			let add = true
			for (const ant of points) {
				if (p.dist(x, y, ant.x, ant.y) < (s + ant.s) * 0.5) {
					add = false
					break
				}
			}
			if (add) points.push({ x, y, s })
		}

		p.noStroke()
		for (const pt of points) {
			const r = pt.s * 0.5
			const sub = p.max(4, p.floor(p.PI * r * 0.5))
			const da = p.TAU / sub
			const des = p.random(p.TAU)
			const ic1 = p.random(colors.length)
			const ic2 = p.random(colors.length)
			const dc1 = p.random(colors.length) * p.random(0.4, 1)
			const dc2 = p.random(colors.length) * p.random(0.4, 1)
			p.beginShape(p.TRIANGLES)
			for (let j = 0; j < sub; j++) {
				const ang = j * da
				const rr = r * p.pow(p.map(p.cos(des + ang), -1, 1, 0, 1), 0.3)
				p.fill(getColor(ic1 + j * dc1))
				p.vertex(pt.x + p.cos(ang) * rr, pt.y + p.sin(ang) * rr)
				p.fill(getColor(ic1 + (j + 1) * dc1))
				p.vertex(pt.x + p.cos(ang + da) * rr, pt.y + p.sin(ang + da) * rr)
				p.fill(getColor(ic2 + j * dc2))
				p.vertex(pt.x, pt.y)
			}
			p.endShape()
		}
		p.pop()

		applyProcessingFilter(p, post)
	}

	const getColor = (value: number): p5.Color => {
		const v = Math.abs(value) % colors.length
		const c1 = p.color(colors[p.floor(v) % colors.length])
		const c2 = p.color(colors[p.floor(v + 1) % colors.length])
		return p.lerpColor(c1, c2, v % 1)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "ostracity",
	})
}

new p5(sketch)
