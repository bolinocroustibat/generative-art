import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	triangulate,
} from "../../helpers/index.ts"

// Metro-map lines on an eight-direction grid, darkest-blended.
// Drawn in a space whose short side is 960, scaled to the canvas.

type Spot = { x: number; y: number; z: number }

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

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const withAlpha = (hex: string, alpha: number): p5.Color => {
		const c = p.color(hex)
		c.setAlpha(alpha)
		return c
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.push()
		p.blendMode(p.BLEND)
		p.background(250)
		const k = p.min(p.width, p.height) / 960
		const W = p.width / k
		const H = p.height / k
		p.scale(k)
		p.rectMode(p.CENTER)
		p.blendMode(p.DARKEST)

		const ss = 960 / 80
		const points: Spot[] = []
		for (let i = 0; i < 280; i++) {
			const s = ss * p.floor(2 ** p.floor(p.random(6) * p.random(0.5, 1)))
			let xx = p.random(s, W - s)
			let yy = p.random(s, H - s)
			xx -= xx % (ss * 4)
			yy -= yy % (ss * 4)
			points.push({ x: xx + ss * 0.5, y: yy + ss * 0.5, z: s })
		}

		const angDiv = 8
		const spots: Spot[] = []
		const pps: Spot[] = []
		for (const pt of points) {
			const da = p.TWO_PI / angDiv
			let dir = p.floor(p.random(angDiv))
			const det = p.random(0.006, 0.008) * 0.6
			const des = p.random(1000)
			const col = rcol()
			const alp = p.random(190, 280) * p.random(0.5, 1)
			let xx = pt.x
			let yy = pt.y
			if (p.random(1) < 0.3) dir += p.floor(p.random(2)) * 2 - 1

			p.strokeWeight(p.random(0.6, 1.6))
			for (let j = 0; j < 320; j++) {
				const ax = xx
				const ay = yy
				const noi = p.noise(des + xx * det, des + yy * det) ** 0.8
				const amp = p.floor(1 + noi * 4)
				const ang = da * dir
				xx += p.cos(ang) * ss * amp
				yy += p.sin(ang) * ss * amp
				if (p.random(1) >= 0.2) {
					const turn = p.random(1) < 0.5 ? da : -da
					xx += p.cos(ang + turn) * ss * amp
					yy += p.sin(ang + turn) * ss * amp
				}

				p.stroke(withAlpha(col, p.min(alp, 255)))
				p.line(xx, yy, ax, ay)

				const cx = (ax + xx) * 0.5
				const cy = (ay + yy) * 0.5
				p.noStroke()
				p.fill(rcol())
				const sss = ss * p.random(0.18, 0.25)
				p.ellipse(cx, cy, sss, sss)

				if (p.random(1) < 0.02) spots.push({ x: cx, y: cy, z: ss })
				if (p.random(1) < 0.02) {
					pps.push({ x: cx, y: cy, z: ss * noi * p.random(0.5, 1) })
				}
			}
		}

		p.strokeWeight(1)
		for (const pt of pps) {
			const sub = p.floor(p.random(1, 5))
			p.fill(withAlpha(rcol(), p.random(200, 250) * p.random(1)))
			p.ellipse(pt.x, pt.y, pt.z * sub, pt.z * sub)
			p.ellipse(pt.x, pt.y, pt.z * 2 * sub, pt.z * 2 * sub)
			p.noStroke()
			rcol()
			p.random(20)
		}

		// Translucent Delaunay triangles between spots, fading per corner
		const maxAlp = 80
		for (const t of triangulate(spots)) {
			if (p.random(1) < 0.6) continue
			const col = rcol()
			const alphas = [p.random(maxAlp), p.random(maxAlp), p.random(maxAlp)]
			p.stroke(withAlpha(col, 20))
			p.fill(withAlpha(col, (alphas[0] + alphas[1] + alphas[2]) / 3))
			const [a, b, c] = t.map((index) => spots[index])
			p.triangle(a.x, a.y, b.x, b.y, c.x, c.y)
		}

		for (const spt of spots) {
			if (p.random(1) > 0.1) continue
			const sub = p.floor(p.random(1, 5))
			p.stroke(rcol())
			p.fill(withAlpha(rcol(), p.random(10) * p.random(1)))
			p.ellipse(spt.x, spt.y, spt.z * 2.5 * sub, spt.z * 2.5 * sub)
			p.noStroke()
			p.fill(withAlpha(rcol(), p.random(40) * p.random(1) * p.random(1)))
			p.ellipse(spt.x, spt.y, spt.z * 5 * sub, spt.z * 5 * sub)
		}
		p.blendMode(p.BLEND)
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "metro",
	})
}

new p5(sketch)
