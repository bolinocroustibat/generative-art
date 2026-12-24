import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.clear()

		// The original is 6500 px square: sizes follow the canvas width
		const size = p.width

		// Vertical gradient background
		const top = rcol()
		const bottom = rcol()
		const background = ctx.createLinearGradient(0, 0, 0, p.height)
		background.addColorStop(0, rgba(top, 255))
		background.addColorStop(1, rgba(bottom, 255))
		ctx.fillStyle = background
		ctx.fillRect(0, 0, p.width, p.height)

		// Consumed by the original, never used
		p.floor(p.random(10, p.random(20, 1200)))
		for (let i = 0; i < 50; i++) {
			let x = p.random(p.width)
			let y = p.random(p.height)
			const w = p.random(size * 2) * p.random(1)
			const h = w * p.random(0.015, 0.1)

			ctx.save()
			ctx.translate(x, y)
			ctx.rotate(p.HALF_PI * 0.5 * p.floor(p.random(8)))

			const left = rcol()
			const right = rcol()
			const bar = ctx.createLinearGradient(-w * 0.5, 0, w * 0.5, 0)
			bar.addColorStop(0, rgba(left, 255))
			bar.addColorStop(1, rgba(right, 255))
			ctx.fillStyle = bar
			ctx.fillRect(-w * 0.5, -h * 0.5, w, h)

			srect(w, h, Math.min(w, h) * 1.8, rcol(), 20, 0)
			ctx.restore()

			x = p.random(p.width)
			y = p.random(p.height)
			const s = p.random(size / 2) * p.random(1) * p.random(1)
			ctx.fillStyle = rgba(rcol(), 255)
			ctx.beginPath()
			ctx.arc(x, y, s * 0.5, 0, p.TAU)
			ctx.fill()
			arc2(x, y, s, s * 1.8, rcol(), 30, 0)
		}
	}

	// Shadow around a centered w x h rectangle: four trapezoids fading from alp1 to alp2
	const srect = (
		w: number,
		h: number,
		s: number,
		col: Rgb,
		alp1: number,
		alp2: number,
	): void => {
		const hw = w * 0.5
		const hh = h * 0.5
		const sides: [number, number, number, number][] = [
			// [inner x, inner y, outer x, outer y] gradient endpoints
			[-hw, 0, -hw - s, 0],
			[0, hh, 0, hh + s],
			[hw, 0, hw + s, 0],
			[0, -hh, 0, -hh - s],
		]
		const quads: [number, number][][] = [
			[
				[-hw, -hh],
				[-hw, hh],
				[-hw - s, hh + s],
				[-hw - s, -hh - s],
			],
			[
				[-hw, hh],
				[hw, hh],
				[hw + s, hh + s],
				[-hw - s, hh + s],
			],
			[
				[hw, hh],
				[hw, -hh],
				[hw + s, -hh - s],
				[hw + s, hh + s],
			],
			[
				[hw, -hh],
				[-hw, -hh],
				[-hw - s, -hh - s],
				[hw + s, -hh - s],
			],
		]
		for (let i = 0; i < 4; i++) {
			const [x1, y1, x2, y2] = sides[i]
			const gradient = ctx.createLinearGradient(x1, y1, x2, y2)
			gradient.addColorStop(0, rgba(col, alp1))
			gradient.addColorStop(1, rgba(col, alp2))
			ctx.fillStyle = gradient
			ctx.beginPath()
			for (const [vx, vy] of quads[i]) ctx.lineTo(vx, vy)
			ctx.closePath()
			ctx.fill()
		}
	}

	// Ring between diameters s1 (alpha alp1) and s2 (alpha alp2), with a linear fade
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: Rgb,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = Math.abs(s1) * 0.5
		const r2 = Math.abs(s2) * 0.5
		if (r1 === r2) return
		const inner = Math.min(r1, r2)
		const outer = Math.max(r1, r2)
		const gradient = ctx.createRadialGradient(x, y, inner, x, y, outer)
		gradient.addColorStop(0, rgba(col, r1 < r2 ? alp1 : alp2))
		gradient.addColorStop(1, rgba(col, r1 < r2 ? alp2 : alp1))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, outer, 0, p.TAU)
		if (inner > 0) ctx.arc(x, y, inner, p.TAU, 0, true)
		ctx.fill()
	}

	const rgba = (col: Rgb, alpha: number): string => {
		return `rgba(${col[0]},${col[1]},${col[2]},${alpha / 255})`
	}

	const rcol = (): Rgb => {
		return rgbColors[p.floor(p.random(rgbColors.length))]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "toys",
	})
}

new p5(sketch)
