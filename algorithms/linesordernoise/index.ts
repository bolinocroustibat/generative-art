import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Point = { x: number; y: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(getRandomColor(p, colors))

		// Processing sketch was 960 x 960
		const unit = p.min(p.width, p.height) / 960
		const cc = 60
		const cg = 5
		const gs = p.min(p.width, p.height) / (cc * cg)

		const bb = 40 * unit
		const tw = p.width - bb * 2
		const th = p.height - bb * 2
		const ss = th / cc

		ctx.fillStyle = "rgba(0,0,0,0.47)"
		for (let j = 0; j < p.height; j += gs) {
			for (let i = 0; i < p.width; i += gs) {
				ctx.fillRect(i - unit * 0.5, j - unit * 0.5, unit, unit)
			}
		}

		p.strokeWeight(unit)
		p.stroke(0, 40)
		p.fill(255, 4)
		p.rect(bb - 2 * unit, bb - 2 * unit, tw + 4 * unit, th + 4 * unit)
		p.noFill()
		let det = p.random(0.01) / unit
		const mountains: Point[][] = []
		for (let i = 0; i < cc; i++) {
			p.stroke(0, 40)
			p.fill(255, p.random(8))
			p.rect(bb, bb + ss * i, tw, ss)
			p.line(bb, bb + (i + 0.5 - 2) * ss, p.width - bb, bb + (i + 0.5) * ss)

			const mountain: Point[] = []
			let lx = bb
			let ly = bb + (i + 0.5) * ss
			det *= p.random(0.99, 1.01)
			for (let iter = 0; iter < 1100; iter++) {
				const ang = p.map(
					p.noise(lx * det, ly * det),
					0,
					1,
					p.PI * 1.5,
					p.PI * 2.5,
				)
				lx += p.cos(ang) * unit
				ly += p.sin(ang) * unit
				mountain.push({ x: lx, y: ly })
			}

			// Rotate and stretch the walk so it spans the band from end to end
			const fp = mountain[0]
			const lp = mountain[mountain.length - 1]
			const dis = p.dist(fp.x, fp.y, lp.x, lp.y)
			const ang = p.atan2(lp.y - fp.y, lp.x - fp.x)
			const cos = p.cos(-ang)
			const sin = p.sin(-ang)
			const k = tw / dis
			mountains.push(
				mountain.map((pt) => {
					const dx = pt.x - fp.x
					const dy = pt.y - fp.y
					return {
						x: fp.x + (dx * cos - dy * sin) * k,
						y: fp.y + (dx * sin + dy * cos) * k,
					}
				}),
			)
		}

		ctx.lineWidth = unit
		ctx.strokeStyle = "rgba(0,0,0,0.706)"
		for (let i = 0; i < mountains.length - 1; i++) {
			// Colors for the original's commented-out ribbons, still drawn from the random stream
			p.random(colors.length)
			p.random(1)
			p.random(100)
			if (p.random(1) < 0.1) p.random(10)

			// beginShape(QUADS) with no fill: each group of 4 points is a closed outline
			const mountain = mountains[i]
			ctx.beginPath()
			for (let j = 0; j + 3 < mountain.length; j += 4) {
				ctx.moveTo(mountain[j].x, mountain[j].y)
				ctx.lineTo(mountain[j + 1].x, mountain[j + 1].y)
				ctx.lineTo(mountain[j + 2].x, mountain[j + 2].y)
				ctx.lineTo(mountain[j + 3].x, mountain[j + 3].y)
				ctx.closePath()
			}
			ctx.stroke()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "linesordernoise",
	})
}

new p5(sketch)
