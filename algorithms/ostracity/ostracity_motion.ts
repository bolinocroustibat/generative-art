import p5 from "p5"
import {
	applyProcessingFilter,
	createProcessingFilter,
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import postSource from "./post.frag?raw"

type Circle = { x: number; y: number; s: number }
type RGB = [number, number, number]

type Fan = {
	x: number
	y: number
	geometry: p5.Geometry
	// +1 or -1: one full turn per loop, clockwise or counterclockwise
	direction: number
}

// Moving version of ostracity: the same packed discs of colour fans, each spinning on its centre
// by one full turn per loop, clockwise or counterclockwise. At time 0 it is the still's picture;
// it loops seamlessly.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let palette: RGB[] = []
	let post: p5.Shader
	let fans: Fan[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// WEBGL for per-vertex fill gradients, with the origin moved back to the top-left
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.smooth()
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		palette = colors.map((hex) => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		post = createProcessingFilter(p, postSource)
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		for (const fan of fans) p.freeGeometry(fan.geometry)
		fans = []
		p.randomSeed(seed)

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

		for (const pt of points) {
			const r = pt.s * 0.5
			const sub = p.max(4, p.floor(p.PI * r * 0.5))
			const da = p.TAU / sub
			const des = p.random(p.TAU)
			const ic1 = p.random(colors.length)
			const ic2 = p.random(colors.length)
			const dc1 = p.random(colors.length) * p.random(0.4, 1)
			const dc2 = p.random(colors.length) * p.random(0.4, 1)
			// Around the disc's centre, so the fan turns in place
			const geometry = p.buildGeometry(() => {
				p.noStroke()
				p.beginShape(p.TRIANGLES)
				for (let j = 0; j < sub; j++) {
					const ang = j * da
					const rr = r * p.pow(p.map(p.cos(des + ang), -1, 1, 0, 1), 0.3)
					fill(getColor(ic1 + j * dc1))
					p.vertex(p.cos(ang) * rr, p.sin(ang) * rr, 0)
					fill(getColor(ic1 + (j + 1) * dc1))
					p.vertex(p.cos(ang + da) * rr, p.sin(ang + da) * rr, 0)
					fill(getColor(ic2 + j * dc2))
					p.vertex(0, 0, 0)
				}
				p.endShape()
			})
			fans.push({ x: pt.x, y: pt.y, geometry, direction: 1 })
		}

		// Motion only, after every draw of the still
		for (const fan of fans) {
			fan.direction = p.random(1) < 0.5 ? -1 : 1
		}
	}

	const fill = (c: RGB): void => {
		p.fill(c[0], c[1], c[2])
	}

	// Palette lerp without p5.Color objects: thousands of vertices per image
	const getColor = (value: number): RGB => {
		const v = Math.abs(value) % palette.length
		const c1 = palette[Math.floor(v) % palette.length]
		const c2 = palette[Math.floor(v + 1) % palette.length]
		const t = v % 1
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	p.draw = (): void => {
		if (fans.length === 0) return

		const loop = loopPhase(p)
		p.background(0)
		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		p.noStroke()
		for (const fan of fans) {
			p.push()
			p.translate(fan.x, fan.y)
			p.rotate(fan.direction * loop)
			p.model(fan.geometry)
			p.pop()
		}
		p.pop()

		applyProcessingFilter(p, post)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "ostracity/ostracity_motion",
	})
}

new p5(sketch)
