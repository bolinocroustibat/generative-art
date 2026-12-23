import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

// Pixels of a canvas region, where millions of 1 px points are blended by hand
type PointLayer = {
	image: ImageData
	x0: number
	y0: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let density = 2
	let layer: PointLayer | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		density = p.pixelDensity()
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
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

		const back = rgbColors[rcol()]
		p.background(
			p.lerp(240, back[0], 0.2),
			p.lerp(240, back[1], 0.2),
			p.lerp(240, back[2], 0.2),
		)

		beginPoints(0, 0, p.width, p.height)
		for (let i = 0; i < p.width * p.height; i++) {
			const v = p.random(256)
			const alpha = p.random(16)
			point(p.random(p.width), p.random(p.height), [v, v, v], alpha)
		}

		const cw = p.floor(p.random(8, 33))
		const ch = p.floor(p.random(8, 33))
		const ww = p.width / cw
		const hh = p.height / ch
		const ar = ww * hh
		const white: Rgb = [255, 255, 255]
		for (let j = 0; j <= ch; j++) {
			for (let i = 0; i <= cw; i++) {
				const c1 = rcol()
				let c2 = rcol()
				let guard = 0
				while (sameColor(c1, c2) && guard++ < 50) c2 = rcol()
				fillRect(i * ww, j * hh, ww, hh, rgbColors[c1])
				for (let k = 0; k < ar; k++) {
					const alpha = p.random(60)
					const xx = (i + p.random(1) * p.random(0.5, 1)) * ww
					const yy = (j + p.random(0.5) * p.random(0.5, 1)) * hh
					point(xx, yy, white, alpha)
				}
				for (let k = 0; k < ar * 3; k++) {
					const alpha = p.random(120)
					const xx = (i + p.random(1)) * ww
					const yy = (j + p.random(p.random(1), 1)) * hh
					point(xx, yy, rgbColors[c2], alpha)
				}
			}
		}
		endPoints()

		// The Processing sketch was 960 x 960
		const size = p.min(p.width, p.height)
		const black: Rgb = [0, 0, 0]
		for (let i = 0; i < 30; i++) {
			const cx = p.random(p.width)
			const cy = p.random(p.height)
			const s = size * p.random(0.05, 0.2)
			const col = rgbColors[rcol()]

			pelis(cx, cy, s, p.random(p.TAU))

			ctx.fillStyle = rgba(col, 255)
			ctx.beginPath()
			ctx.arc(cx, cy, s * 0.5, 0, p.TAU)
			ctx.fill()
			arc2(cx, cy, s, s * 1.6, black, 12, 0)
			arc2(cx, cy, s, s * 1.1, black, 4, 0)

			const area = s * s * 0.5 * p.PI
			beginPoints(cx - s - 2, cy - s - 2, s * 2 + 4, s * 2 + 4)
			for (let j = 0; j < area; j++) {
				const a = p.random(p.TAU)
				const r1 = p.sqrt(p.random(p.random(1), 1))
				const d = s * r1 * 0.5
				point(cx + p.cos(a) * d, cy + p.sin(a) * d, black, p.random(40))
			}
			for (let j = 0; j < area; j++) {
				const a = p.random(p.TAU)
				const r1 = 1 + (1 - p.sqrt(p.random(1))) * 0.5
				const d = s * r1 * 0.5
				point(cx + p.cos(a) * d, cy + p.sin(a) * d, col, p.random(40))
			}
			endPoints()

			arc2(cx, cy, s * 1.5, s * 2, white, 0, 40)
			beginPoints(cx - s - 2, cy - s - 2, s * 2 + 4, s * 2 + 4)
			for (let j = 0; j < area * 2; j++) {
				const a = p.random(p.TAU)
				const r1 = 1 + p.sqrt(p.random(p.random(1), 1))
				const d = s * r1 * 0.5
				const tone = p.random(1) < 0.5 ? black : white
				point(cx + p.cos(a) * d, cy + p.sin(a) * d, tone, p.random(40))
			}
			endPoints()
		}
	}

	// Fan of faint lines from the center, each ending in a tiny dot
	const pelis = (x: number, y: number, r: number, ang: number): void => {
		const aa = p.random(0.2, 0.44)
		const c1 = rgbColors[rcol()]
		const c2 = rgbColors[rcol()]
		const area = p.PI * r * r * p.map(aa * p.PI, 0, p.PI, 0, 1)
		const lineStyle = rgba(c1, 20)
		const dotStyle = rgba(c2, 255)
		ctx.lineWidth = 1
		ctx.lineCap = "round"
		for (let i = 0; i < area * 0.2; i++) {
			const a = p.PI * p.random(-aa, aa) + ang
			const dd = p.sqrt(p.random(1)) * r
			const x1 = x + p.cos(a) * dd
			const y1 = y + p.sin(a) * dd
			const ss = p.random(2) * p.random(1)
			ctx.strokeStyle = lineStyle
			ctx.beginPath()
			ctx.moveTo(x, y)
			ctx.lineTo(x1, y1)
			ctx.stroke()
			ctx.fillStyle = dotStyle
			ctx.beginPath()
			ctx.arc(x1, y1, ss * 0.5, 0, p.TAU)
			ctx.fill()
		}
	}

	// Ring between diameters s1 and s2, fading from alpha alp1 to alp2
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: Rgb,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const gradient = ctx.createRadialGradient(x, y, r1, x, y, r2)
		gradient.addColorStop(0, rgba(col, alp1))
		gradient.addColorStop(1, rgba(col, alp2))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, r2, 0, p.TAU)
		ctx.arc(x, y, r1, p.TAU, 0, true)
		ctx.fill()
	}

	const beginPoints = (x: number, y: number, w: number, h: number): void => {
		const cw = p.width * density
		const chh = p.height * density
		const x0 = p.constrain(Math.floor(x * density), 0, cw - 1)
		const y0 = p.constrain(Math.floor(y * density), 0, chh - 1)
		const x1 = p.constrain(Math.ceil((x + w) * density), x0 + 1, cw)
		const y1 = p.constrain(Math.ceil((y + h) * density), y0 + 1, chh)
		layer = { image: ctx.getImageData(x0, y0, x1 - x0, y1 - y0), x0, y0 }
	}

	const endPoints = (): void => {
		if (!layer) return
		ctx.putImageData(layer.image, layer.x0, layer.y0)
		layer = null
	}

	// A 1 px point, density x density device pixels, blended over the layer
	const point = (x: number, y: number, col: Rgb, alpha: number): void => {
		if (!layer) return
		const { image, x0, y0 } = layer
		const t = alpha / 255
		const px = Math.round(x * density - density * 0.5) - x0
		const py = Math.round(y * density - density * 0.5) - y0
		const data = image.data
		for (let dy = 0; dy < density; dy++) {
			const yy = py + dy
			if (yy < 0 || yy >= image.height) continue
			for (let dx = 0; dx < density; dx++) {
				const xx = px + dx
				if (xx < 0 || xx >= image.width) continue
				const index = (yy * image.width + xx) * 4
				data[index] += (col[0] - data[index]) * t
				data[index + 1] += (col[1] - data[index + 1]) * t
				data[index + 2] += (col[2] - data[index + 2]) * t
			}
		}
	}

	// Opaque rectangle written straight into the layer
	const fillRect = (
		x: number,
		y: number,
		w: number,
		h: number,
		col: Rgb,
	): void => {
		if (!layer) return
		const { image, x0, y0 } = layer
		const data = image.data
		const xs = Math.max(0, Math.round(x * density) - x0)
		const xe = Math.min(image.width, Math.round((x + w) * density) - x0)
		const ys = Math.max(0, Math.round(y * density) - y0)
		const ye = Math.min(image.height, Math.round((y + h) * density) - y0)
		for (let yy = ys; yy < ye; yy++) {
			for (let xx = xs; xx < xe; xx++) {
				const index = (yy * image.width + xx) * 4
				data[index] = col[0]
				data[index + 1] = col[1]
				data[index + 2] = col[2]
			}
		}
	}

	const rgba = (col: Rgb, alpha: number): string => {
		return `rgba(${col[0]},${col[1]},${col[2]},${alpha / 255})`
	}

	const rcol = (): number => {
		return p.floor(p.random(colors.length))
	}

	const sameColor = (i: number, j: number): boolean => {
		return (
			colors.length > 1 && colors[i].toLowerCase() === colors[j].toLowerCase()
		)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "aires",
	})
}

new p5(sketch)
