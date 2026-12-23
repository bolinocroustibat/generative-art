import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// studio: non-overlapping circles packed around the center, each drawn as a ring of arcs cut at
// random angles, every arc in another palette color. The Processing sketch was 960 x 960.

const REF = 960

type Circle = { x: number; y: number; s: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let back = ""

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	// getColor() of the original returns the palette color itself (its lerp is unused)
	const getColor = (v: number): string => {
		const n = colors.length
		return colors[p.floor(((v % n) + n) % n) % n]
	}

	const colorCircle = (
		x: number,
		y: number,
		s: number,
		a: number,
		seg: number,
	): void => {
		const dd = [0, 1]
		for (let i = 0; i < seg; i++) dd.push(p.random(1))
		dd.sort((u, v) => u - v)
		let a1 = a
		p.noFill()
		for (let i = 1; i < seg + 2; i++) {
			const a2 = a + dd[i] * p.TWO_PI
			let col = getColor(p.random(colors.length))
			for (let k = 0; k < 100 && col === back; k++) {
				col = getColor(p.random(colors.length))
			}
			p.stroke(col)
			p.arc(x, y, s, s, a1, a2)
			a1 = a2
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const unit = p.min(p.width, p.height) / REF
		const W = p.width / unit
		const H = p.height / unit

		p.noStroke()
		back = getColor(p.random(colors.length))
		p.background(back)
		p.push()
		p.scale(unit)

		const cx = W / 2
		const cy = H / 2
		// The original spreads circles up to 1.5 half-widths from the center
		const spread = (p.max(W, H) / 2) * 1.5

		const points: Circle[] = []
		const cc = p.floor(p.random(100000 * p.random(1)))
		for (let i = 0; i < cc; i++) {
			const s = p.random(320)
			const d = p.random(spread - s)
			const a = p.random(p.TWO_PI)
			const x = cx + p.cos(a) * d
			const y = cy + p.sin(a) * d
			let add = true
			for (const pt of points) {
				const dx = x - pt.x
				const dy = y - pt.y
				const r = (s + pt.s) * 0.5
				if (dx * dx + dy * dy < r * r) {
					add = false
					break
				}
			}
			if (add) points.push({ x, y, s })
		}

		for (const pt of points) {
			const seg = p.floor(p.random(3, 9))
			const ang = p.random(p.TWO_PI)
			p.noStroke()
			p.fill(getColor(p.random(colors.length)))
			const ss = p.max(1, pt.s * p.random(0.01, 0.08))
			p.strokeWeight(ss)
			colorCircle(pt.x, pt.y, p.abs(pt.s - ss), ang, seg)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "studio",
	})
}

new p5(sketch)
