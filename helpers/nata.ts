import type p5 from "p5"
import { triangulatePoints } from "./delaunay.ts"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "./index.ts"
import { simplexNoise } from "./simplexNoise.ts"

// nata: 30 noise trails with a few satellite branches, faded halos, Delaunay lines
// natalaba: 2 short trails whose orbiting dots spread into wide fans
// natalata: 30 trails with wide orbiting dots, colored halos with white rims
// natan: 600 short trails driven by value noise, without branches
export type NataVersion = "nata" | "natalaba" | "natalata" | "natan"

type Rgb = [number, number, number]
type Point = { x: number; y: number }

// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 200
// Drawn in a 960 x 960 space, scaled to the canvas
const SPACE = 960

export const createNata =
	(version: NataVersion, algorithmName: string) =>
	(p: p5): void => {
		let seed: number
		let palette: Rgb[] = []
		let ctx: CanvasRenderingContext2D
		let running: Generator<void> | null = null

		p.setup = async (): Promise<void> => {
			const dimensions = getCanvasDimensions(p)
			p.createCanvas(dimensions.width, dimensions.height, p.P2D)
			p.pixelDensity(2)
			ctx = p.drawingContext as CanvasRenderingContext2D
			const colors = await getColorPalette()
			palette = colors.map((hex): Rgb => {
				const c = p.color(hex)
				return [p.red(c), p.green(c), p.blue(c)]
			})
			seed = p.floor(p.random(999999))
			generate()
		}

		p.draw = (): void => {
			if (!running) return
			const start = performance.now()
			setTransform()
			while (performance.now() - start < FRAME_BUDGET) {
				if (running.next().done) {
					running = null
					ctx.canvas.dataset.done = "true"
					p.noLoop()
					return
				}
			}
		}

		const setTransform = (): void => {
			const unit = p.max(p.width, p.height) / SPACE
			const density = p.pixelDensity()
			ctx.setTransform(
				unit * density,
				0,
				0,
				unit * density,
				(p.width - SPACE * unit) * 0.5 * density,
				(p.height - SPACE * unit) * 0.5 * density,
			)
		}

		const generate = (): void => {
			p.randomSeed(seed)
			p.noiseSeed(seed)
			ctx.canvas.dataset.done = "false"
			running = paint()
			p.loop()
		}

		const rgba = (c: Rgb, a: number): string =>
			`rgba(${c[0]},${c[1]},${c[2]},${a / 255})`

		const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
			a[0] + (b[0] - a[0]) * t,
			a[1] + (b[1] - a[1]) * t,
			a[2] + (b[2] - a[2]) * t,
		]

		const rcol = (): Rgb => palette[p.floor(p.random(palette.length))]

		const getColorAt = (value: number): Rgb => {
			const n = palette.length
			const v = Math.abs(value) % n
			const c1 = palette[Math.floor(v) % n]
			const c2 = palette[Math.floor(v + 1) % n]
			return mix(c1, c2, (v % 1) ** 2)
		}

		const getColor = (): Rgb => getColorAt(p.random(palette.length))

		const dot = (x: number, y: number, d: number): void => {
			ctx.beginPath()
			ctx.arc(x, y, Math.abs(d) * 0.5, 0, Math.PI * 2)
			ctx.fill()
		}

		const ring = (x: number, y: number, d: number): void => {
			ctx.beginPath()
			ctx.arc(x, y, Math.abs(d) * 0.5, 0, Math.PI * 2)
			ctx.stroke()
		}

		// Full ring fading from alpha1 at diameter s1 to alpha2 at diameter s2
		const halo = (
			x: number,
			y: number,
			s1: number,
			s2: number,
			col: Rgb,
			alpha1: number,
			alpha2: number,
		): void => {
			const r1 = s1 * 0.5
			const r2 = s2 * 0.5
			const inner = Math.min(r1, r2)
			const outer = Math.max(r1, r2)
			const gradient = ctx.createRadialGradient(x, y, inner, x, y, outer)
			const atInner = r1 < r2 ? alpha1 : alpha2
			const atOuter = r1 < r2 ? alpha2 : alpha1
			gradient.addColorStop(0, rgba(col, atInner))
			gradient.addColorStop(1, rgba(col, atOuter))
			ctx.fillStyle = gradient
			ctx.beginPath()
			ctx.arc(x, y, outer, 0, Math.PI * 2)
			ctx.arc(x, y, inner, 0, Math.PI * 2, true)
			ctx.fill()
		}

		function* paint(): Generator<void> {
			const gray = (v: number): Rgb => [v, v, v]
			let back: Rgb
			if (version === "natan") {
				back = mix([0xe1, 0xe8, 0xe0], getColor(), p.random(0.05))
			} else {
				back = mix([0xfb, 0x98, 0x45], getColor(), p.random(0.05))
				if (version === "nata") back = gray(240)
			}
			setTransform()
			ctx.fillStyle = rgba(version === "natan" ? back : gray(240), 255)
			ctx.fillRect(-SPACE, -SPACE, SPACE * 3, SPACE * 3)

			if (version !== "natan") {
				for (let i = 0; i < 200; i++) {
					let x = p.random(SPACE)
					x -= x % 20
					let y = p.random(SPACE)
					y -= y % 20
					const s = p.random(20) * p.random(0.4)
					ctx.fillStyle = rgba(rcol(), p.random(180) * p.random(0.4, 1))
					dot(x, y, s)
				}
			}

			if (version === "nata" || version === "natalata") {
				const circles = version === "nata" ? 4 : 3
				for (let i = 0; i < circles; i++) {
					const xx = p.random(SPACE)
					const yy = p.random(SPACE)
					const ss = p.random(SPACE)
					ctx.fillStyle = rgba(rcol(), version === "nata" ? 20 : 90)
					dot(xx, yy, ss)
					halo(xx, yy, ss, ss * 0.96, gray(60), p.random(8, 20), 0)
					halo(xx, yy, ss, ss * 0.8, gray(40), p.random(8, 20), 0)
					if (version === "natalata") {
						halo(xx, yy, ss, ss * 1.4, gray(240), p.random(30, 60), 0)
					}
				}
				yield
			}

			if (version !== "natan") {
				ctx.fillStyle = rgba([255, 255, 255], 60)
				for (let j = 0; j <= SPACE; j += 10) {
					for (let i = 0; i <= SPACE; i += 10) {
						ctx.fillRect(i - 0.5, j - 0.5, 1, 1)
					}
				}
			}

			const points: Point[] = []
			const count = version === "natalaba" ? 2 : version === "natan" ? 600 : 30
			const simplex = version !== "natan"
			const noise2 = (x: number, y: number): number =>
				simplex ? simplexNoise(x, y) : p.noise(x, y)

			for (let i = 0; i < count; i++) {
				let x = SPACE * p.random(-0.2, 1.2)
				let y = SPACE * p.random(-0.2, 1.2)
				const scale = simplex
					? p.random(0.8, 1.4) * 0.6 * p.random(0.4, 1)
					: p.random(0.8, 1.8)
				const minSize = SPACE * p.random(0.04, 0.2) * scale
				const maxSize = minSize * p.random(1, 3) * scale * 0.5
				const des1 = p.random(10000)
				const det1 = simplex ? p.random(0.001) * p.random(2) : p.random(0.001)
				const des2 = p.random(10000)
				const det2 = simplex ? p.random(0.001) * p.random(2) : p.random(0.001)
				const ic = p.random(100)
				const dc = simplex
					? p.random(0.004) * p.random(0.2, 1) * p.random(0.5, 1)
					: p.random(0.012) * p.random(0.2, 1) * p.random(0.1, 1) * 90
				const da = simplex
					? p.random(0.004, 0.006) * (p.random(1) < 0.5 ? -1 : 1) * 0.8
					: p.random(0.004, 0.01) * (p.random(1) < 0.5 ? -1 : 1)

				let cc = 800
				if (version === "natalaba") cc = 200
				else if (simplex) cc = p.floor(p.random(2000, 2800))
				const ccc = p.floor(simplex ? p.random(4, 7) : p.random(2, 7))
				const dd = p.TWO_PI / ccc
				const ia = p.random(p.TWO_PI)
				const rrr = simplex ? p.random(0.04, 0.08) : p.random(0.04, 0.12)
				const black =
					version === "nata"
						? p.random(0.4) * p.random(1)
						: p.random(0.02) * p.random(1)
				const branch = version === "nata" ? 0.06 : 0.006

				for (let j = 0; j < cc; j++) {
					const a = noise2(des1 + x * det1, des1 + y * det1) * 2 * p.TWO_PI
					const amp = 0.5 + Math.sin((j * Math.PI) / cc) ** 2 * 0.5
					const s =
						(simplex ? 0.3 : 0.18) *
						p.lerp(minSize, maxSize, noise2(des2 + x * det2, des2 + y * det2)) *
						amp
					let col = mix(
						back,
						getColorAt(ic + dc * j),
						0.2 + ((i * 1) / count) ** 0.2 * 0.8,
					)
					col = mix(col, [0, 0, 0], black)
					ctx.fillStyle = rgba(col, 250)
					dot(x, y, s)

					if (simplex && p.random(1) < 0.0001) {
						ctx.strokeStyle = rgba(col, 160)
						ctx.lineWidth = 1
						ring(x, y, s * 5)
						ctx.fillStyle = rgba(col, 80)
						dot(x, y, s * 4)
						points.push({ x, y })
					}

					x += Math.cos(a) * 0.4 * scale
					y += Math.sin(a) * 0.4 * scale

					if (simplex && p.random(1) < branch) {
						const a2 = p.random(p.TWO_PI)
						const xx = x + Math.cos(a2) * s
						const yy = y + Math.sin(a2) * s
						const ss = s * p.random(0.01, 0.08)
						ctx.strokeStyle = rgba(col, 160)
						ctx.lineWidth = s * 0.02
						ctx.beginPath()
						ctx.moveTo(xx, yy)
						ctx.lineTo(x, y)
						ctx.stroke()
						dot(xx, yy, ss)
						ctx.fillStyle = rgba([255, 255, 255], 40)
						dot(xx, yy, ss * 0.9)
						if (p.random(1) < 0.005) {
							ctx.strokeStyle = rgba(col, 220)
							ring(xx, yy, ss * 5)
						}
					}
					ctx.lineWidth = 1

					const fade = 0.2 + ((i * 1) / count) ** 1.2 * 0.8
					if (version === "nata" || version === "natan") {
						const amprad =
							Math.sin((j * Math.PI) / cc) ** 0.4 * (simplex ? 0.2 : 1)
						ctx.fillStyle = rgba(
							mix(back, getColorAt(ic + dc * j + 2), fade),
							240,
						)
						for (let k = 0; k < ccc; k++) {
							const aa = ia + dd * k + da * j
							const r = s * (1 - rrr * 0.5) * (simplex ? 2.4 : 0.8) * scale
							dot(x + Math.cos(aa) * r, y + Math.sin(aa) * r, s * rrr * amprad)
						}
					} else {
						const fade2 = 0.1 + ((i * 1) / count) ** 1.2 * 0.8
						const amp3 = p.random(10) * p.random(0.5, 1)
						const amprad = Math.sin((j * Math.PI) / cc) ** 0.4 * 10.2
						const layers =
							version === "natalaba"
								? Math.max(4, Math.floor(s * Math.PI * 0.1))
								: 1
						const ddcc = version === "natalaba" ? p.random(1) : 0
						for (let l = 0; l < layers; l++) {
							ctx.fillStyle = rgba(
								mix(back, getColorAt(ic + dc * j + 2 + l * ddcc), fade2),
								240,
							)
							const shrink =
								version === "natalaba" ? p.map(l, 0, layers, 1, 0) : 1
							for (let k = 0; k < ccc; k++) {
								const aa = ia + dd * k + da * j
								const r = s * (1 - rrr * 0.5) * 2.4 * scale * amp3 * shrink
								dot(
									x + Math.cos(aa) * r,
									y + Math.sin(aa) * r,
									s * rrr * amprad,
								)
							}
						}
					}
					if (j % 50 === 0) yield
				}
			}

			if (version === "nata" || version === "natalata") {
				ctx.lineWidth = 1
				// Vertices of all triangles joined in consecutive pairs, each pair in the color of its first vertex
				const vertices: { point: Point; color: string }[] = []
				for (const triangle of triangulatePoints(points)) {
					for (const point of triangle) {
						vertices.push({ point, color: rgba(rcol(), p.random(40)) })
					}
				}
				for (let v = 0; v + 1 < vertices.length; v += 2) {
					const a = vertices[v].point
					const b = vertices[v + 1].point
					ctx.strokeStyle = vertices[v].color
					ctx.beginPath()
					ctx.moveTo(a.x, a.y)
					ctx.lineTo(b.x, b.y)
					ctx.stroke()
				}
			}

			ctx.fillStyle =
				version === "natan" ? rgba([0, 0, 0], 255) : rgba([250, 250, 250], 80)
			for (const point of points) dot(point.x, point.y, 2)
		}

		p.keyPressed = setupKeyboardControls(p, {
			generateFn: () => {
				seed = p.floor(p.random(999999))
				generate()
			},
			algorithmName,
		})
	}
