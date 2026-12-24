import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Drawn in a 960-wide space, scaled to the canvas
const SPACE = 960

type House = { x: number; y: number; s: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (value: number): p5.Color => {
		const v = Math.abs(value) % colors.length
		const c1 = p.color(colors[p.floor(v) % colors.length])
		const c2 = p.color(colors[p.floor(v + 1) % colors.length])
		return p.lerpColor(c1, c2, (v % 1) ** 0.2)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(255)
		const u = p.width / SPACE
		const w = SPACE
		const h = p.height / u
		p.push()
		p.scale(u)

		const det = p.random(0.002, 0.003) * 1.8
		const det2 = p.random(0.002, 0.003) * 0.5
		const offset = p.random(1000)

		const houses: House[] = []
		for (let i = 0; i < 50000; i++) {
			const x = p.random(w)
			const y = p.random(h)
			let noi =
				(simplexNoise(offset + x * det, y * det) * 0.5 + 0.5) ** 1.9 *
				p.random(0.8, 1)
			noi = Math.abs(p.cos(noi * p.TWO_PI * 12)) % 1
			const noi2 =
				(simplexNoise(x * det2, offset + y * det2) * 0.5 + 0.5) ** 1.4 *
				p.random(0.8, 1)
			const s = w * p.map(noi * noi2, 0, 1, 0.002, 0.2)
			let add = true
			for (const o of houses) {
				const dx = x - o.x
				const dy = y - o.y
				const r = (s + o.s) * 0.5
				if (dx * dx + dy * dy < r * r) {
					add = false
					break
				}
			}
			if (add) houses.push({ x, y, s })
		}

		p.noStroke()
		for (const o of houses) {
			if (p.random(1) < 0.5) continue
			p.random(1)
			const s = o.s * 2.2
			p.fill(getColor(Math.sqrt(s) * 0.4))
			p.beginShape()
			p.vertex(o.x - s * 0.5, o.y - s)
			p.vertex(o.x - s * 0.5, o.y)
			p.vertex(o.x + s * 0.5, o.y)
			p.vertex(o.x + s * 0.5, o.y - s)
			p.vertex(o.x, o.y - s * 1.3)
			p.endShape(p.CLOSE)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "hogar",
	})
}

new p5(sketch)
