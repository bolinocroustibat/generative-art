import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Rgba = [number, number, number, number]
type Vec = { x: number; y: number }

// Fixed sky colors; the palette setting colors stars, planets and blocks
const SKY = ["#B4AFBD", "#8D98B7", "#4772A0", "#2C5D92", "#1D4C7C"]

const BLACK: Rgb = [0, 0, 0]

const lerpRgb = (a: Rgb, b: Rgb, amount: number): Rgb => {
	const t = Math.min(Math.max(amount, 0), 1)
	return [
		a[0] + (b[0] - a[0]) * t,
		a[1] + (b[1] - a[1]) * t,
		a[2] + (b[2] - a[2]) * t,
	]
}

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[] = []
	let sky: Rgb[] = []
	let grain: p5.Image | null = null
	// Pending triangles: x, y, r, g, b, a per vertex, drawn in order with one call
	let mesh: number[] = []
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		const toRgb = (hex: string): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		}
		colors = (await getColorPalette()).map(toRgb)
		sky = SKY.map(toRgb)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		// The original picks the sky color before seeding
		const back = rcol(sky)
		p.randomSeed(seed)
		p.noiseSeed(seed)

		const gl = p.drawingContext as WebGLRenderingContext
		// The sky sits at z = 0 and overlaps in draw order
		gl.disable(gl.DEPTH_TEST)
		p.noLights()
		p.perspective()

		p.background(back[0], back[1], back[2])
		p.push()
		// Keep Processing's top-left origin
		p.translate(-p.width / 2, -p.height / 2)
		p.noStroke()

		// The original was 960 x 960
		unit = p.height / 960
		const w = p.width
		const h = p.height
		const uh = 1.1
		const hh = h * uh

		grain = makeGrain()

		for (let c = 0; c < 4; c++) {
			const haze = lerpRgb(back, rcol(colors), 0.5)
			quad(
				0,
				0,
				[...back, 0],
				w,
				0,
				[...back, 0],
				w,
				hh,
				[...haze, 255],
				0,
				hh,
				[...haze, 255],
			)
			for (let i = 0; i < p.round((2000 * w) / h); i++) {
				const x = p.random(w)
				const y = p.random(hh)
				const s = p.random(2) * p.random(1) * unit
				const star = rcol(colors)
				disc(x, y, s, [...star, p.random(200, 256)])
			}

			for (let i = 0; i < 5; i++) {
				const s = h * p.random(0.1, 0.8) * p.random(1)
				const x = p.random(w)
				const y = p.random(-s, hh + s)
				arc2(x, y, s, s * 2.6, BLACK, 14, 0)
				const col = getColor(colors, p.random(colors.length))
				disc(x, y, s, [...col, 255])
				arc2(x, y, s * 0.4, s, BLACK, 0, 20)
				arc2(x, y, s * 0.0, s, BLACK, 0, 30)
				arc2(x, y, s * 0.8, s, col, 0, 80)
				arc2(x, y, s * 1.1, s, col, 0, 40)
			}

			const fade = p.random(40, 110)
			quad(
				0,
				0,
				[...back, 0],
				w,
				0,
				[...back, 0],
				w,
				hh,
				[...back, fade],
				0,
				hh,
				[...back, fade],
			)
		}

		// Birds
		const birdColor: Rgba = [...lerpRgb(BLACK, back, 0.5), 250]
		const des = p.random(10000)
		const det = p.random(0.01) / unit
		for (let i = 0; i < p.round((400 * w) / h); i++) {
			const x = p.random(w)
			const y = p.random(hh)
			if (p.noise(des + x * det, des + y * det) < 0.6) continue
			const r = p.random(2, 6) * p.random(0.1, 1) * unit
			const ang = p.random(-0.3, 0.3)
			const hdx = p.cos(ang) * r
			const hdy = p.sin(ang) * r
			const vdx = p.cos(ang + p.HALF_PI) * r
			const vdy = p.sin(ang + p.HALF_PI) * r
			const dy = p.random(-0.2, 0.2)
			const a: Vec = { x: x - hdx, y: y - hdy }
			const b: Vec = { x: x - hdx * 0.5, y: y - hdy * 0.5 }
			const c: Vec = { x: x + vdx * (0.15 + dy), y: y + vdy * (0.15 + dy) }
			const d: Vec = { x: x + hdx * 0.5, y: y + hdy * 0.5 }
			const e: Vec = { x: x + hdx, y: y + hdy }
			const f: Vec = {
				x: x + hdx * 0.5 + vdx * 0.05,
				y: y + hdy * 0.5 + vdy * 0.05,
			}
			const g: Vec = { x: x + vdx * (0.3 + dy), y: y + vdy * (0.3 + dy) }
			const k: Vec = {
				x: x - hdx * 0.5 + vdx * 0.05,
				y: y - hdy * 0.5 + vdy * 0.05,
			}
			tri(a, b, k, birdColor)
			tri(b, c, g, birdColor)
			tri(b, g, k, birdColor)
			tri(c, d, f, birdColor)
			tri(c, f, g, birdColor)
			tri(d, e, f, birdColor)
		}

		flush()
		p.pop()

		// Floating fields of blocks, seen through a random lens
		const fov = p.PI / p.random(1.4, 2.4)
		const cameraZ = h / 2.0 / p.tan(fov / 2.0)
		p.perspective(fov, w / h, cameraZ / 100.0, cameraZ * 1000.0)
		gl.enable(gl.DEPTH_TEST)

		p.push()
		p.translate(p.random(w) - w / 2, 0)
		p.rotateX(-p.PI * p.random(0.09, 0.11))
		p.rotateY(p.random(-0.1, 0.1))
		p.rotateZ(p.random(-0.1, 0.1))

		p.ambientLight(128, 128, 128)
		p.directionalLight(128, 128, 128, 0, 0.8, -1)

		for (let c = 0; c < 80; c++) {
			const cw = p.floor(p.random(4, 20))
			const ch = p.floor(p.random(p.random(4, 10), 40))
			const dd = (w * p.random(0.4, 1.2)) / p.max(cw, ch)
			const ox = -cw * dd * 0.5 + p.random(-w * 3, w * 3)
			const oy = -ch * dd * 0.5 + p.random(-h * 3, h * 3)
			const oz = p.random(-2000, 1000) * unit
			const lift = p.random(-100, 100) * unit
			const amp = p.random(0.4, 0.9)
			const field = p.buildGeometry(() => {
				p.noStroke()
				for (let j = -ch; j <= 0; j++) {
					for (let i = 0; i <= cw; i++) {
						p.push()
						p.translate(i * dd, lift, j * dd)
						const col = rcol(colors)
						p.fill(col[0], col[1], col[2])
						p.box(dd * amp)
						p.pop()
					}
				}
			})
			p.push()
			p.translate(ox, oy, oz)
			p.noStroke()
			p.model(field)
			p.pop()
			p.freeGeometry(field)
		}
		p.pop()

		// Grain over everything, flat on the screen
		p.noLights()
		p.perspective()
		gl.disable(gl.DEPTH_TEST)
		if (grain) {
			p.push()
			p.translate(-w / 2, -h / 2)
			p.tint(255, 18)
			p.image(grain, 0, 0, w, h)
			p.noTint()
			p.pop()
		}
	}

	const makeGrain = (): p5.Image => {
		const gw = p.width * 2
		const gh = p.height * 2
		const img = p.createImage(gw, gh)
		img.loadPixels()
		let state = p.floor(p.random(2 ** 31))
		const pixels = img.pixels
		for (let i = 0; i < gw * gh; i++) {
			// xorshift: millions of values, cheaper than p.random
			state ^= state << 13
			state ^= state >>> 17
			state ^= state << 5
			const v = 140 + ((state >>> 0) % 116)
			const index = i * 4
			pixels[index] = v
			pixels[index + 1] = v
			pixels[index + 2] = v
			pixels[index + 3] = 255
		}
		img.updatePixels()
		return img
	}

	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: Rgb,
		shd1: number,
		shd2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const cc = p.constrain(p.floor((p.max(r1, r2) / unit) * p.PI), 1, 160)
		const da = p.TWO_PI / cc
		const inner: Rgba = [...col, shd1]
		const outer: Rgba = [...col, shd2]
		for (let i = 0; i < cc; i++) {
			const ang = da * i
			const c1 = p.cos(ang)
			const s1a = p.sin(ang)
			const c2 = p.cos(ang + da)
			const s2a = p.sin(ang + da)
			quad(
				x + c1 * r1,
				y + s1a * r1,
				inner,
				x + c2 * r1,
				y + s2a * r1,
				inner,
				x + c2 * r2,
				y + s2a * r2,
				outer,
				x + c1 * r2,
				y + s1a * r2,
				outer,
			)
		}
	}

	const disc = (x: number, y: number, s: number, col: Rgba): void => {
		const r = s * 0.5
		const cc = p.constrain(p.floor((r / unit) * p.PI), 6, 160)
		const da = p.TWO_PI / cc
		for (let i = 0; i < cc; i++) {
			fan(
				x + p.cos(da * i) * r,
				y + p.sin(da * i) * r,
				col,
				x + p.cos(da * (i + 1)) * r,
				y + p.sin(da * (i + 1)) * r,
				col,
				x,
				y,
				col,
			)
		}
	}

	const tri = (a: Vec, b: Vec, c: Vec, col: Rgba): void => {
		fan(a.x, a.y, col, b.x, b.y, col, c.x, c.y, col)
	}

	const fan = (
		ax: number,
		ay: number,
		ca: Rgba,
		bx: number,
		by: number,
		cb: Rgba,
		cx: number,
		cy: number,
		cc: Rgba,
	): void => {
		mesh.push(ax, ay, ...ca, bx, by, ...cb, cx, cy, ...cc)
	}

	// Quad a-b-c-d with a color per corner, as two triangles
	const quad = (
		ax: number,
		ay: number,
		ca: Rgba,
		bx: number,
		by: number,
		cb: Rgba,
		cx: number,
		cy: number,
		cc: Rgba,
		dx: number,
		dy: number,
		cd: Rgba,
	): void => {
		fan(ax, ay, ca, bx, by, cb, cx, cy, cc)
		fan(ax, ay, ca, cx, cy, cc, dx, dy, cd)
	}

	const flush = (): void => {
		if (mesh.length === 0) return
		p.beginShape(p.TRIANGLES)
		let last = ""
		for (let i = 0; i < mesh.length; i += 6) {
			const key = `${mesh[i + 2]},${mesh[i + 3]},${mesh[i + 4]},${mesh[i + 5]}`
			if (key !== last) {
				p.fill(mesh[i + 2], mesh[i + 3], mesh[i + 4], mesh[i + 5])
				last = key
			}
			p.vertex(mesh[i], mesh[i + 1])
		}
		p.endShape()
		mesh = []
	}

	const rcol = (palette: Rgb[]): Rgb => {
		return palette[p.floor(p.random(palette.length))]
	}

	const getColor = (palette: Rgb[], value: number): Rgb => {
		const v = Math.abs(value) % palette.length
		const c1 = palette[Math.floor(v) % palette.length]
		const c2 = palette[Math.floor(v + 1) % palette.length]
		return lerpRgb(c1, c2, v % 1)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "desertspace",
	})
}

new p5(sketch)
