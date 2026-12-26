import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// How far amp1 swings either way, and how much the wave's phase shifts from one cell to the next
const SWING = 0.12
const WAVE = 0.55

// Moving version of opop: the same grid of gradient squares and crosses, with the inner square
// and the corner squares breathing in turn as a wave travels across the grid diagonally. At time
// 0 it is the still's picture; it loops seamlessly.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ready = false
	let backgroundColor: p5.Color
	let cc = 2
	let c1: p5.Color
	let c2: p5.Color
	let c3: p5.Color
	let c4: p5.Color
	let baseAmp = 0.5
	// The faint rings around the corners, drawn once: each ring stays inside the square around
	// its corner, where it is the last thing drawn, so the layer goes on top of everything
	let rings: p5.Framebuffer | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// WEBGL for per-vertex fill gradients, with the origin moved back to the top-left
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.smooth()
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		backgroundColor = rcol()
		cc = p.floor(p.random(2, 10) * p.random(0.5, 1)) * 2
		c1 = rcol()
		c2 = rcol()
		c3 = rcol()
		c4 = rcol()
		baseAmp = p.random(0.2, 0.8)
		// cc1 to cc4 start as random colors, then get overwritten
		for (let k = 0; k < 4; k++) rcol()

		if (!rings) rings = p.createFramebuffer({ density: 1 })
		const ss = p.width / cc
		const rows = p.ceil(p.height / ss)
		rings.begin()
		p.clear()
		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		for (let j = -1; j <= rows; j++) {
			for (let i = -1; i <= cc; i++) {
				const cc2 =
					(i + j) % 2 === 0
						? p.lerpColor(c1, c2, 0.05)
						: p.lerpColor(c2, c1, 0.05)
				p.stroke(p.red(cc2), p.green(cc2), p.blue(cc2), 20)
				arc2(ss * i, ss * j, 0, ss, 0, p.TAU, c1, 20, 0)
			}
		}
		p.pop()
		rings.end()
		ready = true
	}

	p.draw = (): void => {
		if (!ready) return
		const loop = loopPhase(p)
		p.background(backgroundColor)
		p.push()
		p.translate(-p.width / 2, -p.height / 2)

		const ss = p.width / cc
		const rows = p.ceil(p.height / ss)

		p.noStroke()
		p.rectMode(p.CENTER)
		for (let j = -1; j <= rows; j++) {
			for (let i = -1; i <= cc; i++) {
				const xx = ss * (i + 0.5)
				const yy = ss * (j + 0.5)
				// The wave's offset is zero at time 0
				const phi = (i + j) * WAVE
				const amp1 = p.constrain(
					baseAmp + SWING * (Math.sin(loop + phi) - Math.sin(phi)),
					0.05,
					0.95,
				)
				const amp2 = 1 - amp1
				const even = (i + j) % 2 === 0
				const cc1 = even ? c1 : c2
				const cc2 = even ? p.lerpColor(c1, c2, 0.05) : p.lerpColor(c2, c1, 0.05)
				const cc3 = even ? c3 : c4
				const cc4 = even ? p.lerpColor(c3, c4, 0.05) : p.lerpColor(c4, c3, 0.05)

				quad(xx, yy, ss, ss, cc1, cc2)
				quad(xx, yy, ss * amp1, ss * amp1, cc2, cc1)

				quad(xx - ss * 0.5, yy - ss * 0.5, ss * amp2, ss * amp2, cc4, cc3)
				quad(
					xx - ss * 0.5,
					yy - ss * 0.5,
					ss * amp2 * 0.5,
					ss * amp2 * 0.5,
					cc3,
					cc4,
				)
				p.fill(c1)
				p.noStroke()
				p.ellipse(
					xx - ss * 0.5,
					yy - ss * 0.5,
					ss * amp2 * 0.25,
					ss * amp2 * 0.25,
				)

				p.noFill()
				p.stroke(cc1)
				p.rect(xx - ss * 0.5, yy - ss * 0.5, ss * 0.6, ss * 0.6)
				// The ring comes from the layer; its stroke carries over to the next cell's squares
				p.stroke(p.red(cc2), p.green(cc2), p.blue(cc2), 20)
			}
		}
		if (rings) p.image(rings, 0, 0)
		p.pop()
	}

	const quad = (
		x: number,
		y: number,
		w: number,
		h: number,
		c1: p5.Color,
		c2: p5.Color,
	): void => {
		const mw = w * 0.5
		const mh = h * 0.5
		p.beginShape()
		p.fill(c1)
		p.vertex(x - mw, y - mh)
		p.vertex(x + mw, y - mh)
		p.fill(c2)
		p.vertex(x + mw, y + mh)
		p.vertex(x - mw, y + mh)
		p.endShape(p.CLOSE)
	}

	// Ring of quads fading from alp1 inside to alp2 outside, one shape per call
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		a1: number,
		a2: number,
		col: p5.Color,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const amp = a2 - a1
		const ma = p.map(amp, 0, p.TWO_PI, 0, 1)
		const cc = p.max(1, p.floor(p.max(r1, r2) * p.PI * ma))
		const da = amp / cc
		const r = p.red(col)
		const g = p.green(col)
		const b = p.blue(col)
		p.beginShape(p.TRIANGLES)
		for (let i = 0; i < cc; i++) {
			const ang = a1 + da * i
			const inner1: [number, number] = [
				x + p.cos(ang) * r1,
				y + p.sin(ang) * r1,
			]
			const inner2: [number, number] = [
				x + p.cos(ang + da) * r1,
				y + p.sin(ang + da) * r1,
			]
			const outer2: [number, number] = [
				x + p.cos(ang + da) * r2,
				y + p.sin(ang + da) * r2,
			]
			const outer1: [number, number] = [
				x + p.cos(ang) * r2,
				y + p.sin(ang) * r2,
			]
			p.fill(r, g, b, alp1)
			p.vertex(...inner1)
			p.vertex(...inner2)
			p.fill(r, g, b, alp2)
			p.vertex(...outer2)
			p.fill(r, g, b, alp1)
			p.vertex(...inner1)
			p.fill(r, g, b, alp2)
			p.vertex(...outer2)
			p.vertex(...outer1)
		}
		p.endShape()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "opop/opop_motion",
	})
}

new p5(sketch)
