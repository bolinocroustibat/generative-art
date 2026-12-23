import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Point = [number, number]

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

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background("#D5DEE3")
		p.strokeWeight(1)

		// The original grid step is 20 px on a 960 px canvas.
		const unit = p.min(p.width, p.height) / 960
		const gg = 20 * unit

		for (let y = 0; y < p.height; y += gg) {
			for (let x = 0; x < p.width; x += gg) {
				const yy = y
				let xx = p.random(p.width)
				xx -= xx % gg

				const ss = gg * p.floor(p.random(1, 4))

				p.noStroke()
				rectShadow(xx - ss * 0.5, yy - ss * 0.5, ss, ss, ss * 0.2, 40)

				p.fill(getRandomColor(p, colors))
				p.rect(xx - ss * 0.5, yy - ss * 0.5, ss, ss)

				if (p.random(1) < 0.5) {
					p.fill(getRandomColor(p, colors))
					const b = ss * p.random(0.01, 0.08)
					const cc = p.floor(p.random(2, 11))
					const s = (ss - b * 2) / cc
					const dx = xx - ss * 0.5 + b
					const dy = yy - ss * 0.5 + b
					p.noStroke()
					if (p.random(1) < 0.5) p.stroke(getRandomColor(p, colors))
					for (let j = 0; j < cc; j++) {
						for (let i = 0; i < cc; i++) {
							p.fill(getRandomColor(p, colors))
							p.rect(dx + s * i, dy + s * j, s, s)
						}
					}
				}
			}
		}

		p.noFill()
		p.stroke(0, 0, 10, 2)
		for (let yy = 0; yy < p.height; yy += gg) {
			for (let xx = 0; xx < p.width; xx += gg) {
				p.rect(xx, yy, gg, gg)
			}
		}

		const cc = p.floor(p.random(10, p.random(30, 80)))
		p.noStroke()
		for (let i = 0; i < cc; i++) {
			let xx = p.random(p.width)
			let yy = p.random(p.height)
			const ss = gg * p.floor(p.random(1, 6))
			xx -= xx % ss
			yy -= yy % ss
			const dx = p.floor(p.random(2)) * 2 - 1
			const dy = p.floor(p.random(2)) * 2 - 1

			const ic = p.random(colors.length)
			const dc = p.random(0.5) * p.random(1)
			const vv = 20 * p.floor(p.random(1, 5))
			for (let j = 0; j < vv; j += 0.5) {
				p.fill(getInterpolatedColor(p, colors, ic + dc * j))
				p.rect(xx + dx * j * unit, yy + dy * j * unit, ss, ss)
			}
		}
	}

	// Four strips around the rect, black at `shadow` alpha on the edge fading to transparent.
	const rectShadow = (
		x: number,
		y: number,
		w: number,
		h: number,
		s: number,
		shadow: number,
	): void => {
		fadeQuad([x, y], [x + w, y], [x + w + s, y - s], [x - s, y - s], shadow)
		fadeQuad(
			[x + w, y],
			[x + w, y + h],
			[x + w + s, y + h + s],
			[x + w + s, y - s],
			shadow,
		)
		fadeQuad(
			[x + w, y + h],
			[x, y + h],
			[x - s, y + h + s],
			[x + w + s, y + h + s],
			shadow,
		)
		fadeQuad([x, y + h], [x, y], [x - s, y - s], [x - s, y + h + s], shadow)
	}

	const fadeQuad = (
		a: Point,
		b: Point,
		c: Point,
		d: Point,
		alpha: number,
	): void => {
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const gradient = ctx.createLinearGradient(
			(a[0] + b[0]) * 0.5,
			(a[1] + b[1]) * 0.5,
			(c[0] + d[0]) * 0.5,
			(c[1] + d[1]) * 0.5,
		)
		gradient.addColorStop(0, `rgba(0,0,0,${alpha / 255})`)
		gradient.addColorStop(1, "rgba(0,0,0,0)")
		ctx.save()
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.moveTo(a[0], a[1])
		ctx.lineTo(b[0], b[1])
		ctx.lineTo(c[0], c[1])
		ctx.lineTo(d[0], d[1])
		ctx.closePath()
		ctx.fill()
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "acum001",
	})
}

new p5(sketch)
