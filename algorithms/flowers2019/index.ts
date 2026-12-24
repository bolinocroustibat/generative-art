import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, seen from a camera 400 units away
const BASE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
	}

	p.draw = (): void => {
		if (colors.length === 0) return
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(255)
		const fov = p.PI / 3
		const span = p.min(p.width, p.height)
		p.perspective(fov, p.width / p.height, 1, 10000)
		p.camera(0, 0, 400, 0, 0, 0, 0, 1, 0)
		p.orbitControl()
		// keep the framing of a square canvas whatever its shape
		p.scale(span / p.height)
		flower()
	}

	const getColor = (value: number): p5.Color => {
		const v = Math.abs(value) % colors.length
		const c1 = p.color(colors[Math.floor(v) % colors.length])
		const c2 = p.color(colors[Math.floor(v + 1) % colors.length])
		return p.lerpColor(c1, c2, (v % 1) ** 2)
	}

	const flower = (): void => {
		const s = BASE * 0.4
		const r = s * 0.5
		const turns = p.random(5, 9)
		const sub = 300
		const div = 8
		const da = (p.TWO_PI * turns) / sub
		const hh = s / div
		const ic1 = p.random(colors.length)
		const ic2 = p.random(colors.length)
		const dc1 = p.random(0.08) * p.random(0.6, 1)
		const dc2 = p.random(0.08) * p.random(0.6, 1)
		p.noStroke()
		for (let j = 0; j < div; j++) {
			p.beginShape(p.QUAD_STRIP)
			const ddr1 = p.map(j, 0, div, 0, 1) ** 1.8
			const ddr2 = p.map(j + 1, 0, div, 0, 1) ** 1.8
			for (let i = 0; i < sub; i++) {
				const base = p.map(i, sub, 0, 0, 1) ** 1.4
				const r1 = base ** 2 * r * ddr1
				const r2 = base ** 2 * r * ddr2
				const hh1 = p.map(i, 0, sub, 0.9, 1) ** 1.8 * hh
				const hh2 = p.map(i + 1, 0, sub, 0.9, 1) ** 1.8 * hh
				const ang = da * i
				p.fill(getColor(ic1 + dc1 * i + ic2 + dc2 * j))
				p.vertex(p.cos(ang) * r1, p.sin(ang) * r1, hh1 * j)
				p.fill(getColor(ic1 + dc1 * i + ic2 + dc2 * (j + 1)))
				p.vertex(p.cos(ang) * r2, p.sin(ang) * r2, hh2 * (j + 1))
			}
			p.endShape()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
		},
		algorithmName: "flowers2019",
	})
}

new p5(sketch)
