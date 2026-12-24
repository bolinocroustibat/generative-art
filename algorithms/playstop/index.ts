import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const hexes = await getColorPalette()
		colors = hexes.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const css = (c: Rgb, a = 255): string =>
		`rgba(${c[0]},${c[1]},${c[2]},${p.constrain(a, 0, 255) / 255})`

	const rcol = (): Rgb => colors[p.floor(p.random(colors.length))]

	// Filled pie, like Processing's arc() without stroke
	const arc = (
		x: number,
		y: number,
		s: number,
		a1: number,
		a2: number,
		col: Rgb,
	): void => {
		ctx.fillStyle = css(col)
		ctx.beginPath()
		if (a2 - a1 < p.TWO_PI) ctx.moveTo(x, y)
		ctx.arc(x, y, s * 0.5, a1, a2)
		ctx.closePath()
		ctx.fill()
	}

	// Ring sector whose alpha goes from alp1 at diameter s1 to alp2 at diameter s2
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		a1: number,
		a2: number,
		col: Rgb,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		if (r1 === r2) return
		const inner = Math.min(r1, r2)
		const outer = Math.max(r1, r2)
		const gradient = ctx.createRadialGradient(x, y, inner, x, y, outer)
		gradient.addColorStop(0, css(col, r1 < r2 ? alp1 : alp2))
		gradient.addColorStop(1, css(col, r1 < r2 ? alp2 : alp1))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, outer, a1, a2)
		ctx.arc(x, y, inner, a2, a1, true)
		ctx.closePath()
		ctx.fill()
	}

	// Angles of a circle: whole, or cut in half / in a quarter on the cell borders
	const angles = (des: boolean, i: number, j: number): [number, number] => {
		let a1 = 0
		let a2 = p.TWO_PI
		if (des) {
			if (i === 0) {
				a1 = p.PI * 1.5
				a2 = p.PI * 2.5
			}
			if (j === 0) {
				a1 = 0
				a2 = p.PI
				if (i === 0) a2 = p.PI * 0.5
			}
		}
		return [a1, a2]
	}

	const generate = (): void => {
		ctx.globalCompositeOperation = "source-over"
		ctx.fillStyle = "#fff"
		ctx.fillRect(0, 0, p.width, p.height)

		p.randomSeed(seed)

		// Square cells sized on the short side, repeated to cover the canvas
		const cc = p.floor(p.random(2, 17))
		const ss = p.min(p.width, p.height) / cc
		const cols = p.ceil(p.width / ss - 1e-6)
		const rows = p.ceil(p.height / ss - 1e-6)

		for (let jj = 0; jj < rows; jj++) {
			for (let ii = 0; ii < cols; ii++) {
				const xx = ii * ss
				const yy = jj * ss
				ctx.fillStyle = css(rcol())
				ctx.fillRect(xx, yy, ss, ss)

				let c = p.floor(p.random(1, 13))
				const s = ss / c

				const des = p.random(1) < 0.5
				if (des) c += 1
				const off = des ? 0 : 0.5

				const amp = p.random(0.5, 1)
				for (let i = 0; i < c; i++) {
					for (let j = 0; j < c; j++) {
						const [a1, a2] = angles(des, i, j)
						arc2(
							xx + s * (i + off),
							yy + s * (j + off),
							s * amp,
							s * amp * 1.4,
							a1,
							a2,
							[0, 0, 0],
							10,
							0,
						)
					}
				}

				const col2 = rcol()
				const amp2 = amp * p.random(0.1, 0.9)
				for (let i = 0; i < c; i++) {
					for (let j = 0; j < c; j++) {
						const [a1, a2] = angles(des, i, j)
						const x = xx + s * (i + off)
						const y = yy + s * (j + off)
						arc(x, y, s * amp, a1, a2, col2)
						arc(x, y, s * amp2, a1, a2, rcol())
					}
				}
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "playstop",
	})
}

new p5(sketch)
