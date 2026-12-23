import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Disc = { x: number; y: number; s: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(250)

		// The Processing sketch was 960 x 960
		const span = p.min(p.width, p.height)
		const u = span / 960
		const step = 10 * u

		const castles: Disc[] = []
		for (let i = 0; i < 1000; i++) {
			let x = p.random(-0.5, 1.5) * p.width
			let y = p.random(-0.5, 1.5) * p.height
			x -= x % step
			y -= y % step
			const s = span * p.random(0.8)
			let add = true
			for (const c of castles) {
				if (p.dist(x, y, c.x, c.y) < (s + c.s) * 0.5) {
					add = false
					break
				}
			}
			if (add) castles.push({ x, y, s })
		}

		p.noStroke()
		// Noise frequencies are per pixel of the 960 px canvas
		const det = (p.random(0.008, 0.01) * 0.4) / u
		const des = p.random(1000)
		const amp = p.random(0.6, 1)
		const rad1 = 0.8
		const rad2 = 1.1

		const points: Disc[] = []
		p.fill(getRandomColor(p, colors))
		for (let i = 0; i < 10000; i++) {
			let s = span * p.random(0.008, 0.01)
			const x = p.random(1) * (p.width + s) - s * 0.5
			const y = p.random(1) * (p.height + s) - s * 0.5
			s *= p.pow(p.noise(des + x * det, des + y * det), amp)
			let add = true
			for (const other of points) {
				if (p.dist(x, y, other.x, other.y) < (s + other.s) * 0.5) {
					add = false
					break
				}
			}
			if (!add) continue

			let ss = s * 0.5
			for (const c of castles) {
				const dis = p.dist(x, y, c.x, c.y) - ss
				if (dis < c.s * rad2) {
					const ampDis = p.constrain(
						p.map(dis, c.s * rad1 * 0.5, c.s * rad2 * 0.5, 0, 1),
						0,
						1,
					)
					ss *= ampDis
				}
				if (ss <= 0) add = false
			}
			if (add) {
				points.push({ x, y, s })
				p.ellipse(x, y, ss, ss)
			}
		}

		p.fill(0)
		const sub = 30
		for (const c of castles) {
			// Processing truncates the cell to whole pixels of the 960 px canvas
			const ss = p.floor((c.s * 0.5) / (sub - 2) / u) * u
			for (let k = 0; k < sub; k++) {
				for (let j = 0; j < sub; j++) {
					if (p.random(1) < 0.1) continue
					const xx = c.x + (j - sub * 0.5 - 0.5) * ss
					const yy = c.y + (k - sub * 0.5 - 0.5) * ss
					const dis = p.constrain(p.dist(c.x, c.y, xx, yy) / (c.s * 0.5), 0, 1)
					if (dis > 0.8) {
						p.rect(xx, yy, ss * 0.1, ss * 0.1)
						continue
					}
					p.rect(xx, yy, ss * 0.8, ss * 0.8)
				}
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "castles",
	})
}

new p5(sketch)
