import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of daaa: the same crossing bands. The noise that sets the width at each end of
// a band is sampled along a small circle, so the bands slowly swell and thin. At time 0 it is the
// still's picture; it loops.
// Drawn in a 960 x 960 space, scaled and centered on the canvas.

// Radius of the circle the noise coordinates follow, in noise units
const FLOW = 0.45

type Band = {
	x1: number
	y1: number
	x2: number
	y2: number
	// Noise coordinates of the width at each end
	n1: [number, number, number]
	n2: [number, number, number]
	c1: p5.Color
	c2: p5.Color
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[]
	let bands: Band[] = []
	let dd = 1
	let ready = false

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)

		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		const bb = 40
		const ss = 960 - bb * 2
		const cc = p.floor(p.random(12, 45))
		dd = ss / cc
		const det1 = p.random(0.01)
		const det2 = p.random(0.01)
		const det3 = p.random(0.01)
		const det4 = p.random(0.01)

		bands = []
		for (let i = 0; i < cc; i++) {
			const dx = bb + dd * (p.floor(p.random(cc)) + 0.5)
			const dy = bb + dd * (p.floor(p.random(cc)) + 0.5)
			bands.push(
				band(
					dx,
					bb,
					dx,
					960 - bb,
					[dx * det1, dy * det1, 0],
					[dx * det2, dy * det2, 1],
				),
			)
			bands.push(
				band(
					bb,
					dy,
					960 - bb,
					dy,
					[dx * det3, dy * det3, 2],
					[dx * det4, dy * det4, 3],
				),
			)
		}
		ready = true
	}

	const band = (
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		n1: [number, number, number],
		n2: [number, number, number],
	): Band => {
		const c1 = p.color(getRandomColor(p, colors))
		const c2 = p.color(getRandomColor(p, colors))
		c1.setAlpha(p.random(255))
		c2.setAlpha(p.random(255))
		return { x1, y1, x2, y2, n1, n2, c1, c2 }
	}

	// The noise at n, moved along a circle that starts at n
	const width = (n: [number, number, number], s: number, c: number): number =>
		p.noise(n[0] + FLOW * s, n[1], n[2] + FLOW * (1 - c)) * dd * 2

	p.draw = (): void => {
		if (!ready) return
		const phase = loopPhase(p)
		const s = Math.sin(phase)
		const c = Math.cos(phase)
		p.background(230)
		p.noStroke()

		const k = p.min(p.width, p.height) / 960
		p.push()
		p.translate(-480 * k, -480 * k)
		p.scale(k)
		p.beginShape(p.TRIANGLES)
		for (const b of bands) {
			const str1 = width(b.n1, s, c)
			const str2 = width(b.n2, s, c)
			const ang = Math.atan2(b.y2 - b.y1, b.x2 - b.x1)
			const h = Math.PI / 2
			const a = [b.x1 + p.cos(ang - h) * str1, b.y1 + p.sin(ang - h) * str1]
			const bt = [b.x1 + p.cos(ang + h) * str1, b.y1 + p.sin(ang + h) * str1]
			const ct = [b.x2 + p.cos(ang + h) * str2, b.y2 + p.sin(ang + h) * str2]
			const d = [b.x2 + p.cos(ang - h) * str2, b.y2 + p.sin(ang - h) * str2]
			for (const [pt, col] of [
				[a, b.c1],
				[bt, b.c1],
				[ct, b.c2],
				[a, b.c1],
				[ct, b.c2],
				[d, b.c2],
			] as [number[], p5.Color][]) {
				p.fill(col)
				p.vertex(pt[0], pt[1])
			}
		}
		p.endShape()
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "daaa/daaa_motion",
	})
}

new p5(sketch)
