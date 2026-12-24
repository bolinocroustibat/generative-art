import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		const gl = (p.drawingContext as WebGLRenderingContext) ?? null
		// Flat layers drawn in order: later shapes always cover earlier ones
		gl?.disable(gl.DEPTH_TEST)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const fillA = (c: p5.Color | number, a?: number): void => {
		if (typeof c === "number") {
			p.fill(c, a ?? 255)
			return
		}
		p.fill(p.red(c), p.green(c), p.blue(c), a ?? 255)
	}

	// A square split into stripes that fade toward the center, a fan per side.
	// The first three sides are drawn twice, which darkens them a little.
	const rectSub = (
		x: number,
		y: number,
		w: number,
		h: number,
		sub: number,
		c1: p5.Color,
		c2: p5.Color,
	): void => {
		const mw = w * 0.5
		const mh = h * 0.5
		for (let i = 0; i < sub; i++) {
			const v1 = p.map(i, 0, sub, -mw, mw)
			const v2 = p.map(i + 1, 0, sub, -mw, mw)
			const c = i % 2 === 0 ? c1 : c2
			const sides: [number, number, number, number][] = [
				[x + v1, y - mh, x + v2, y - mh],
				[x + mw, y + v1, x + mw, y + v2],
				[x - v1, y + mh, x - v2, y + mh],
			]
			const fan = (a: [number, number, number, number]): void => {
				fillA(c)
				p.vertex(a[0], a[1])
				p.vertex(a[2], a[3])
				fillA(0, 0)
				p.vertex(x, y)
			}
			p.beginShape(p.TRIANGLES)
			for (const s of sides) fan(s)
			for (const s of sides) fan(s)
			fan([x - mw, y - v1, x - mw, y - v2])
			p.endShape()
		}
	}

	// A triangle whose first vertex has one fill and the other two another
	const shade = (
		pts: [number, number][],
		c: number,
		a1: number,
		a2: number,
	): void => {
		p.beginShape()
		fillA(c, a1)
		p.vertex(pts[0][0], pts[0][1])
		fillA(c, a2)
		p.vertex(pts[1][0], pts[1][1])
		p.vertex(pts[2][0], pts[2][1])
		p.endShape(p.CLOSE)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(rcol())
		p.resetMatrix()

		const cc = p.floor(p.random(40, 90) * 0.09)
		const size = 960 * 0.5
		const ss = (size * 0.9) / cc

		// Drawn in a space whose shorter side is 960, scaled to the canvas
		const unit = Math.min(p.width, p.height) / 960
		p.scale(unit)
		p.rotate(p.HALF_PI * 0.5)
		const sca = p.random(0.9, 1.2)
		p.scale(sca)

		// A 3 x 3 grid of tiles on a square canvas, more rings of tiles on wider ones
		const reach = Math.hypot(p.width, p.height) / (2 * unit * sca)
		const ring = Math.max(1, Math.ceil((reach - size * 0.5) / size))
		p.noStroke()
		p.rectMode(p.CENTER)
		p.strokeCap(p.SQUARE)
		p.strokeWeight(0.8)
		const hor = p.random(1) < 0.7
		const ver = p.random(1) < 0.7
		for (let l = -ring; l <= ring; l++) {
			for (let k = -ring; k <= ring; k++) {
				p.randomSeed(seed)
				p.push()
				p.translate(k * size, l * size)

				// Stripes and the white panel get a faint outline
				p.stroke(0, 20)
				p.strokeWeight(1.2)
				rectSub(0, 0, size, size, p.floor(p.random(10, 18)) * 2, rcol(), rcol())
				p.strokeWeight(1)
				p.fill(255)
				p.rect(0, 0, ss * cc, ss * cc)
				p.noStroke()
				const ms = ss * 0.5
				for (let j = 0; j < cc; j++) {
					for (let i = 0; i < cc; i++) {
						const xx = ss * (i - cc * 0.5 + 0.5)
						const yy = ss * (j - cc * 0.5 + 0.5)
						const mb = ss * 0.48
						shade(
							[
								[xx - mb, yy - mb],
								[xx + mb, yy - mb],
								[xx - mb, yy + mb],
							],
							0,
							20,
							0,
						)
						shade(
							[
								[xx - mb, yy - mb],
								[xx + mb, yy - mb],
								[xx + mb, yy + mb],
							],
							0,
							20,
							0,
						)
						shade(
							[
								[xx + mb, yy + mb],
								[xx + mb, yy - mb],
								[xx - mb, yy + mb],
							],
							255,
							80,
							0,
						)

						if (p.random(1) < 0.2) {
							p.fill(rcol())
							p.ellipse(xx, yy, ss * 0.8, ss * 0.8)
						}

						if ((hor && i % 2 === 0) || (ver && j % 2 === 0)) {
							p.stroke(rcol())
							if (hor && p.random(1) < 0.5) p.line(xx, yy - ms, xx, yy + ms)
							if (ver && p.random(1) < 0.5) p.line(xx - ms, yy, xx + ms, yy)
							p.noStroke()
							p.fill(0, 14)
							const sss = p.random(1)
							const dd = sss * ss * 0.08
							p.ellipse(
								xx + dd,
								yy + dd,
								ss * (0.1 + sss * 0.1),
								ss * (0.1 + sss * 0.1),
							)
							p.fill(rcol())
							p.ellipse(xx, yy, ss * 0.1, ss * 0.1)
						} else {
							p.fill(rcol())
							p.rect(xx, yy, ss, ss)
							const sss = ss * p.random(0.3, 0.5) * 0.8
							const dd = p.random(1) * sss * 0.6
							p.noStroke()
							p.fill(0, 20)
							p.rect(xx + dd, yy + dd, sss, sss)
							p.fill(rcol())
							p.rect(xx, yy, sss, sss)
							p.fill(rcol())
							p.rect(xx, yy, sss * 0.1, sss * 0.1)
							shade(
								[
									[xx + ss * 0.5, yy + ss * 0.5],
									[xx + ss * 0.5, yy - ss * 0.5],
									[xx - ss * 0.5, yy + ss * 0.5],
								],
								255,
								80,
								0,
							)
						}
					}
				}
				p.pop()
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "corbata2",
	})
}

new p5(sketch)
