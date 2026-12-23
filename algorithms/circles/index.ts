import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

// Segments of each half-circle shadow, as in the original
const RES = 60
// Shadow alpha, as in the original
const SHADOW_ALPHA = 200

// The original draws each shadow through noiseShadowFrag.glsl, a fragment shader that scales
// the alpha of every pixel by 0.001 + pow(rand(gl_FragCoord.xy * 0.001), 0.4). The same grain
// is precomputed as a mask: each shadow is drawn on a scratch canvas, masked with it, then
// drawn on the sketch. Its vertex-color fades become gradients.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let palette: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let shadow: HTMLCanvasElement
	let shadowCtx: CanvasRenderingContext2D
	let grain: HTMLCanvasElement

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		shadow = document.createElement("canvas")
		shadowCtx = context2d(shadow)
		grain = document.createElement("canvas")
		colors = await getColorPalette()
		palette = colors.map((hex): Rgb => {
			const color = p.color(hex)
			return [p.red(color), p.green(color), p.blue(color)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const context2d = (canvas: HTMLCanvasElement): CanvasRenderingContext2D => {
		const context = canvas.getContext("2d")
		if (!context) throw new Error("2D canvas context unavailable")
		return context
	}

	// rand() of the shader, evaluated for every device pixel
	const buildGrain = (width: number, height: number): void => {
		if (grain.width === width && grain.height === height) return
		grain.width = width
		grain.height = height
		const grainCtx = context2d(grain)
		const image = grainCtx.createImageData(width, height)
		const data = image.data
		for (let y = 0; y < height; y++) {
			// gl_FragCoord starts at the bottom-left pixel center
			const fy = (height - y - 0.5) * 0.001
			for (let x = 0; x < width; x++) {
				const fx = (x + 0.5) * 0.001
				const value = Math.sin(fx * 12.9898 + fy * 78.233) * 43758.5453
				const rand = value - Math.floor(value)
				const index = (y * width + x) * 4
				data[index] = 255
				data[index + 1] = 255
				data[index + 2] = 255
				data[index + 3] = Math.min(255, (0.001 + rand ** 0.4) * 255)
			}
		}
		grainCtx.putImageData(image, 0, 0)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(255)

		const density = p.pixelDensity()
		const bufferWidth = Math.ceil(p.width * density)
		const bufferHeight = Math.ceil(p.height * density)
		shadow.width = bufferWidth
		shadow.height = bufferHeight
		buildGrain(bufferWidth, bufferHeight)

		// The original is 960 px square: sizes follow the short side, the count follows the area
		const span = p.min(p.width, p.height)
		const count = p.round((60 * p.width * p.height) / (span * span))

		p.noStroke()
		for (let c = 0; c < count; c++) {
			const ss = span * p.random(0.3) * p.random(1) * p.random(0.5, 1)
			const xx = p.random(p.width)
			const yy = p.random(p.height)
			const cols = rcols(4)
			const ang = p.random(p.TWO_PI)

			const r1 = ss * 0.5
			const r2 = r1 * p.random(0.5, 10)
			const amp = p.random(0.1) * p.random(1)
			// shw, overwritten with 200 in the original
			p.random(200)
			p.random(1)

			drawShadow(xx, yy, ang, r1, r2, amp, cols[0])

			p.push()
			p.translate(xx, yy)
			p.rotate(ang)
			fillRgb(cols[0])
			p.ellipse(0, 0, ss, ss)
			const s2 = ss * p.random(0.1, 0.8)
			fillRgb(cols[1 % cols.length])
			p.ellipse(0, 0, s2, s2)
			p.pop()
		}
	}

	// Half circle of quads stretched away from the circle, fading from SHADOW_ALPHA to 0
	const drawShadow = (
		xx: number,
		yy: number,
		ang: number,
		r1: number,
		r2: number,
		amp: number,
		col: Rgb,
	): void => {
		const density = p.pixelDensity()
		const cos = Math.cos(ang)
		const sin = Math.sin(ang)
		let minX = Number.POSITIVE_INFINITY
		let minY = Number.POSITIVE_INFINITY
		let maxX = Number.NEGATIVE_INFINITY
		let maxY = Number.NEGATIVE_INFINITY
		const extend = (x: number, y: number): void => {
			const wx = xx + x * cos - y * sin
			const wy = yy + x * sin + y * cos
			minX = Math.min(minX, wx)
			minY = Math.min(minY, wy)
			maxX = Math.max(maxX, wx)
			maxY = Math.max(maxY, wy)
		}

		const base = new DOMMatrix([density, 0, 0, density, 0, 0])
			.translate(xx, yy)
			.rotate((ang * 180) / Math.PI)
		const opaque = `rgba(${col[0]},${col[1]},${col[2]},${SHADOW_ALPHA / 255})`
		const clear = `rgba(${col[0]},${col[1]},${col[2]},0)`
		for (let i = 0; i < RES; i++) {
			const a1 = p.map(i, 0, RES, -p.HALF_PI, p.HALF_PI)
			const a2 = p.map(i + 1, 0, RES, -p.HALF_PI, p.HALF_PI)
			const x1 = Math.cos(a1) * r1
			const y1 = Math.sin(a1) * r1
			const x2 = Math.cos(a2) * r1
			const y2 = Math.sin(a2) * r1
			const ox1 = x1 + Math.cos(a1 * amp) * r2
			const oy1 = y1 + Math.sin(a1 * amp) * r2
			const ox2 = x2 + Math.cos(a2 * amp) * r2
			const oy2 = y2 + Math.sin(a2 * amp) * r2
			extend(x1, y1)
			extend(ox1, oy1)
			extend(ox2, oy2)

			shadowCtx.setTransform(base)
			shadowCtx.beginPath()
			shadowCtx.moveTo(x2, y2)
			shadowCtx.lineTo(x1, y1)
			shadowCtx.lineTo(ox1, oy1)
			shadowCtx.lineTo(ox2, oy2)
			shadowCtx.closePath()
			// The gradient runs from the inner edge (v = 0) to the outer edge (v = 1): map the
			// unit square onto the quad's parallelogram and fill in that space
			const ex = x2 - x1
			const ey = y2 - y1
			const dx = (ox1 - x1 + ox2 - x2) * 0.5
			const dy = (oy1 - y1 + oy2 - y2) * 0.5
			if (Math.abs(ex * dy - ey * dx) < 1e-9) continue
			shadowCtx.transform(ex, ey, dx, dy, x1, y1)
			const gradient = shadowCtx.createLinearGradient(0, 0, 0, 1)
			gradient.addColorStop(0, opaque)
			gradient.addColorStop(1, clear)
			shadowCtx.fillStyle = gradient
			shadowCtx.fill()
		}
		shadowCtx.setTransform(1, 0, 0, 1, 0, 0)

		const left = Math.max(0, Math.floor(minX * density) - 2)
		const top = Math.max(0, Math.floor(minY * density) - 2)
		const right = Math.min(shadow.width, Math.ceil(maxX * density) + 2)
		const bottom = Math.min(shadow.height, Math.ceil(maxY * density) + 2)
		if (right <= left || bottom <= top) {
			shadowCtx.clearRect(0, 0, shadow.width, shadow.height)
			return
		}
		const w = right - left
		const h = bottom - top
		shadowCtx.globalCompositeOperation = "destination-in"
		shadowCtx.drawImage(grain, left, top, w, h, left, top, w, h)
		shadowCtx.globalCompositeOperation = "source-over"

		ctx.save()
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(shadow, left, top, w, h, left, top, w, h)
		ctx.restore()
		shadowCtx.clearRect(left, top, w, h)
	}

	const fillRgb = (col: Rgb): void => {
		p.fill(col[0], col[1], col[2])
	}

	const rcol = (): Rgb => palette[p.floor(p.random(palette.length))]

	const sameColor = (c1: Rgb, c2: Rgb): boolean =>
		c1[0] === c2[0] && c1[1] === c2[1] && c1[2] === c2[2]

	// Up to cc different palette colors, drawn at random
	const rcols = (cc: number): Rgb[] => {
		const distinct = palette.filter(
			(col, index) =>
				palette.findIndex((other) => sameColor(col, other)) === index,
		).length
		const total = p.constrain(cc, 1, distinct)
		const aux: Rgb[] = [rcol()]
		for (let i = 1; i < total; i++) {
			let col = rcol()
			while (aux.some((other) => sameColor(col, other))) col = rcol()
			aux.push(col)
		}
		return aux
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "circles",
	})
}

new p5(sketch)
