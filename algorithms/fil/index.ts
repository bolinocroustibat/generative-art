import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Broken rings and spoked faces, drawn in a 960 x 960 space scaled to cover the canvas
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

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const getColor = (v: number): p5.Color => {
		const n = colors.length
		const value = Math.abs(v) % n
		const c1 = p.color(colors[Math.floor(value) % n])
		const c2 = p.color(colors[Math.floor(value + 1) % n])
		return p.lerpColor(c1, c2, (value % 1) ** 0.4)
	}

	// Polygon through a random tenth of the points of a circle
	const cir = (x: number, y: number, s: number, rr: number): void => {
		const r = s * 0.5
		const res = Math.trunc(r * p.PI * rr)
		const da = p.TAU / res
		const id = p.random(p.TAU)
		const vertices: [number, number][] = []
		for (let i = 0; i < res; i++) {
			if (p.random(1) < 0.1) {
				const a = da * i + id
				vertices.push([x + p.cos(a) * r, y + p.sin(a) * r])
			}
		}
		if (vertices.length < 3) return
		p.beginShape()
		for (const [vx, vy] of vertices) p.vertex(vx, vy)
		p.endShape(p.CLOSE)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(getColor(p.random(colors.length)))
		p.push()
		p.translate(p.width / 2, p.height / 2)
		p.scale(p.max(p.width, p.height) / 960)
		p.translate(-480, -480)
		const black = p.color(0)
		p.noStroke()
		for (let i = 0; i < 100; i++) {
			const x = p.random(960)
			const y = p.random(960)
			const s = p.random(5, 10) * 120 * p.map(y, 0, 960, 0.4, 1)
			const col = p.lerpColor(rcol(), black, p.random(1 * p.random(0.2, 1)))
			col.setAlpha(p.random(256))
			p.fill(col)
			cir(x, y, s, 0.25)
		}

		p.random(colors.length)
		const dc = p.random(-1, 1) * 0.004
		const dark = p.color("#0D110F")

		// Faces: a broken disc, a ring of spokes with dots, and a smaller disc
		for (let i = 0; i < 25; i++) {
			const x = p.random(960)
			const y = p.random(960)
			let s = p.random(5, 10) * 44 * p.map(y, 0, 960, 0.4, 1)
			s *= p.random(0.5, 1)
			const n = p.noise(x * dc, y * dc)
			const col = p.lerpColor(rcol(), getColor(n), p.random(1))
			p.fill(p.lerpColor(col, dark, p.random(1 * p.random(0.1, 1))))
			cir(x, y, s, 0.5)
			p.fill(rcol())
			const r = s * p.random(0.3, 0.5)
			const cc = Math.trunc(p.random(12, 40) * p.random(1))
			const da = p.TAU / cc
			const coco = rcol()
			for (let k = 0; k < cc; k++) {
				const a = da * (k + p.random(1))
				p.stroke(coco)
				p.line(x, y, x + p.cos(a) * r, y + p.sin(a) * r)
				p.fill(coco)
				p.noStroke()
				p.ellipse(x + p.cos(a) * r, y + p.sin(a) * r, 3, 3)
			}
			p.noStroke()
			cir(x, y, s * p.random(0.3, 0.7), 0.5)
			if (p.random(1) < 0.1) p.fill(rcol())
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "fil",
	})
}

new p5(sketch)
