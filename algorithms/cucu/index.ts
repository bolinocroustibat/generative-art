import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled and centered on the canvas.
const SPACE = 960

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

	const getColor = (value: number): p5.Color => {
		const v = Math.abs(value) % colors.length
		const c1 = p.color(colors[p.floor(v) % colors.length])
		const c2 = p.color(colors[p.floor(v + 1) % colors.length])
		return p.lerpColor(c1, c2, p.pow(v % 1, 0.5))
	}

	const withAlpha = (c: p5.Color, a: number): p5.Color =>
		p.color(p.red(c), p.green(c), p.blue(c), a)

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.blendMode(p.BLEND)
		p.background(0)

		const k = p.min(p.width, p.height) / SPACE
		p.push()
		p.translate((p.width - SPACE * k) / 2, (p.height - SPACE * k) / 2)
		p.scale(k)

		const det1 = p.random(0.002, 0.003) * 1.8
		const det2 = p.random(0.002, 0.003) * 0.6
		p.blendMode(p.ADD)

		// Rejection sampling; a coarse grid keeps the neighbor search local
		const points: { x: number; y: number; z: number }[] = []
		const cell = 40
		const cols = Math.ceil(SPACE / cell)
		const buckets: number[][] = Array.from({ length: cols * cols }, () => [])
		for (let i = 0; i < 40000; i++) {
			const x = p.random(SPACE)
			const y = p.random(SPACE)
			let noi =
				p.pow(simplexNoise(x * det1, y * det1, seed * 0.01) * 0.5 + 0.5, 1.9) *
				p.random(0.8, 1)
			noi = p.cos(noi * p.TWO_PI * 4)
			noi = Math.abs(noi) % 1
			const noi2 =
				p.pow(simplexNoise(x * det2, y * det2, seed * 0.01) * 0.5 + 0.5, 1.6) *
				p.random(0.8, 1)
			const s = SPACE * p.map(noi * noi2, 0, 1, 0.002, 0.09)
			const cx = Math.floor(x / cell)
			const cy = Math.floor(y / cell)
			let add = true
			for (let gy = cy - 1; gy <= cy + 1 && add; gy++) {
				for (let gx = cx - 1; gx <= cx + 1 && add; gx++) {
					if (gx < 0 || gy < 0 || gx >= cols || gy >= cols) continue
					for (const index of buckets[gy * cols + gx]) {
						const o = points[index]
						if (Math.hypot(x - o.x, y - o.y) < (s + o.z) * 0.2) {
							add = false
							break
						}
					}
				}
			}
			if (add) {
				buckets[cy * cols + cx].push(points.length)
				points.push({ x, y, z: s })
			}
		}

		const detRotX = p.random(0.002, 0.003) * 0.2
		const detRotY = p.random(0.002, 0.003)
		const detCol = p.random(0.005, 0.01) * 0.1
		const detLig = p.random(0.005, 0.01) * 5.2

		p.noStroke()
		for (const pt of points) {
			const ncol =
				p.sqrt(pt.z) * 0.3 +
				p.noise(pt.x * detCol, pt.y * detCol) * colors.length
			const col = getColor(ncol * 2)
			const light = p.lerp(20, 200, p.noise(pt.x * detLig, pt.y * detLig)) * 0.8
			p.fill(withAlpha(col, light))
			p.push()
			p.translate(pt.x, pt.y)
			const rotx = p.noise(pt.x * detRotX, pt.y * detRotX) * p.TWO_PI * 5
			const roty = p.noise(pt.x * detRotY, pt.y * detRotY) * p.TWO_PI * 5
			p.rotate(rotx)
			// Turning around the Y axis in an orthographic view squeezes x by cos(angle)
			p.scale(p.cos(roty), 1)
			const ww = pt.z * 2
			const hh = pt.z * p.cos(roty)
			p.ellipse(0, 0, ww * 1.25, hh * 0.3)
			p.ellipse(0, 0, ww * 0.25, hh * 0.3)
			if (p.random(1) < 0.1) p.fill(withAlpha(rcol(), light))
			p.ellipse(0, 0, ww * 0.27, hh * 0.35)
			p.pop()
		}
		p.pop()
		p.blendMode(p.BLEND)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "cucu",
	})
}

new p5(sketch)
