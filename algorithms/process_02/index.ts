import p5 from "p5"
import {
	applyProcessingFilter,
	createProcessingFilter,
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import postSource from "./post.frag?raw"

type Cell = { x: number; y: number; z: number }

// Background colors of the original, separate from the palette
const BACKS = ["#2CB4F2", "#E63B68", "#F0C6B6", "#D8D8D8"]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let post: p5.Shader | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		post = createProcessingFilter(p, postSource)
		seed = p.floor(p.random(999999))
	}

	// The city turns slowly, so it is rebuilt every frame like the original
	p.draw = (): void => {
		if (colors.length === 0) return
		generate()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const generate = (): void => {
		const time = p.millis() * 0.0002
		const size = p.min(p.width, p.height)
		const unit = size / 720

		p.randomSeed(seed)
		p.background(getRandomColor(p, BACKS))

		p.ambientLight(240, 240, 240)
		p.directionalLight(20, 20, 20, 0, 1, 0)
		p.directionalLight(10, 10, 20, -1, 0, 0)
		p.noStroke()
		p.push()
		p.ortho(
			-p.width / 2,
			p.width / 2,
			-p.height / 2,
			p.height / 2,
			-size * 10,
			size * 10,
		)
		p.rotateX(p.HALF_PI - p.atan(1 / p.sqrt(2)))
		p.rotateZ(-p.HALF_PI * 0.5 - time)

		const ss = size * 0.6
		const minS = ss / 128
		const rects: Cell[] = [{ x: 0, y: 0, z: ss }]
		const sub = p.floor(p.random(4, p.random(80)))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(rects.length * p.random(1)))
			const r = rects[ind]
			const ms = r.z * 0.5
			if (ms <= minS) continue
			const mm = ms * 0.5
			rects.push({ x: r.x - mm, y: r.y - mm, z: ms })
			rects.push({ x: r.x + mm, y: r.y - mm, z: ms })
			rects.push({ x: r.x + mm, y: r.y + mm, z: ms })
			rects.push({ x: r.x - mm, y: r.y + mm, z: ms })
			rects.splice(ind, 1)
		}

		const det = p.random(0.1)
		const des = p.random(100000)
		const amp = p.random(0.3, 0.5)
		for (const r of rects) {
			const noi = p.noise(des + (r.x / unit) * det, des + (r.y / unit) * det)
			if (noi < amp) continue
			p.push()
			p.translate(r.x, r.y, -80 * unit)
			p.fill(rcol())
			const s = r.z
			boxColors(s, s, minS)

			const rnd = p.floor(p.random(8))

			if (rnd === 0) {
				const cc = p.floor(p.map(noi, 0, 1, 1, 12))
				const a = p.random(0.5)
				const hh = minS * p.random(1, 4)
				for (let j = 1; j < cc; j++) {
					p.translate(0, 0, hh)
					const sss = p.map(j, 0, cc, s, 0)
					boxRound(sss, sss, hh, a, unit)
				}
			}

			if (rnd === 1) {
				const sss = s * p.random(0.1, 0.5)
				const h = sss * p.random(1.5)
				p.random(1)
				p.fill(rcol())
				p.translate(0, 0, h)
				p.sphere(sss)
			}

			if (rnd === 2) {
				const cc = p.floor(p.map(noi, 0, 1, 1, 8))
				const sss = s * p.random(0.1, p.random(0.8))
				const sep = p.random(1, 1.4)
				p.translate(0, 0, sss * 0.5 + minS)
				for (let j = 1; j < cc; j++) {
					boxColors(sss, sss, sss)
					p.translate(0, 0, sss * sep)
				}
			}

			if (rnd === 3) {
				const cw = p.floor(p.random(2, p.random(2, 10)))
				const ch = p.floor(p.random(2, p.random(2, 10)))
				const bb = s * p.random(0.05, 0.1)
				const dw = (s - bb * 2) / cw
				const dh = (s - bb * 2) / ch
				const ww = dw * p.random(0.3, 1)
				const hh = dh * p.random(0.3, 1)
				const dd = p.min(ww, hh) * p.random(0.5, p.random(2))

				for (let j = 0; j < ch; j++) {
					for (let k = 0; k < cw; k++) {
						p.push()
						p.translate(
							bb + dw * (k + 0.5) - s * 0.5,
							bb + dh * (j + 0.5) - s * 0.5,
							(minS + dd) * 0.5,
						)
						boxColors(ww, hh, dd)
						p.pop()
					}
				}
			}

			p.pop()
		}
		p.pop()

		if (post) applyProcessingFilter(p, post)
	}

	// A box with a random palette color on each face
	const boxColors = (w: number, h: number, d: number): void => {
		const mw = w * 0.5
		const mh = h * 0.5
		const md = d * 0.5
		const faces: [number, number, number][][] = [
			[
				[-mw, -mh, -md],
				[-mw, mh, -md],
				[-mw, mh, md],
				[-mw, -mh, md],
			],
			[
				[-mw, mh, -md],
				[mw, mh, -md],
				[mw, mh, md],
				[-mw, mh, md],
			],
			[
				[-mw, -mh, md],
				[mw, -mh, md],
				[mw, mh, md],
				[-mw, mh, md],
			],
			[
				[mw, -mh, -md],
				[mw, mh, -md],
				[mw, mh, md],
				[mw, -mh, md],
			],
			[
				[-mw, -mh, -md],
				[mw, -mh, -md],
				[mw, -mh, md],
				[-mw, -mh, md],
			],
			[
				[-mw, -mh, -md],
				[mw, -mh, -md],
				[mw, mh, -md],
				[-mw, mh, -md],
			],
		]
		for (const face of faces) {
			p.fill(rcol())
			p.beginShape()
			for (const [x, y, z] of face) p.vertex(x, y, z)
			p.endShape(p.CLOSE)
		}
	}

	// A rounded-corner slab: the top keeps the current fill, the sides get a new one
	const boxRound = (
		w: number,
		h: number,
		d: number,
		rou: number,
		unit: number,
	): void => {
		const mw = w * 0.5
		const mh = h * 0.5
		const md = d * 0.5
		const r = p.min(w, h) * rou
		const res = p.floor(p.max(4, (r / unit) * p.HALF_PI * 0.2))
		const da = p.HALF_PI / res
		const sqrt2 = p.sqrt(2)
		const points: { x: number; y: number }[] = []
		for (let i = 0; i < 4; i++) {
			const ang = i * p.HALF_PI
			const xx = (mw - r) * p.cos(ang + p.HALF_PI * 0.5) * sqrt2
			const yy = (mh - r) * p.sin(ang + p.HALF_PI * 0.5) * sqrt2
			for (let j = 0; j < res; j++) {
				const ang2 = ang + da * j
				points.push({ x: xx + p.cos(ang2) * r, y: yy + p.sin(ang2) * r })
			}
		}

		p.beginShape()
		for (const pt of points) p.vertex(pt.x, pt.y, md)
		p.endShape(p.CLOSE)

		p.fill(rcol())
		p.beginShape(p.QUADS)
		for (let i = 0; i < points.length; i++) {
			const p1 = points[i]
			const p2 = points[(i + 1) % points.length]
			p.vertex(p1.x, p1.y, -md)
			p.vertex(p1.x, p1.y, md)
			p.vertex(p2.x, p2.y, md)
			p.vertex(p2.x, p2.y, -md)
		}
		p.endShape()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
		},
		algorithmName: "process_02",
	})
}

new p5(sketch)
