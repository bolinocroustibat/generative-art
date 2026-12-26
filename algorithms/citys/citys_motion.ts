import p5 from "p5"
import {
	getCanvasDimensions,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn for a picture 960 px tall: the default camera sits this far from the picture plane
const EYE_Z = 480 / Math.tan(Math.PI / 6)

type Rect = { x: number; y: number; w: number; h: number }

// Moving version of citys: the same grid of city blocks turns on its ground, a full turn per loop,
// as if the camera circled the city, while the camera swings a little up and down. At time 0 it
// is the still's picture; it loops seamlessly.
const sketch = (p: p5) => {
	let seed: number
	let geometry: p5.Geometry | undefined
	let fov = 1
	let depth = 0
	let tiltX = 0
	let tiltY = 0
	let direction = 1
	let swing = 0
	let swingPhase = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		if (geometry) p.freeGeometry(geometry)
		geometry = undefined
		p.randomSeed(seed)

		fov = p.PI / p.random(1.01, 1.8)
		depth = p.random(300, 800)
		tiltX = p.random(-p.HALF_PI * 0.4, p.HALF_PI * 0.4)
		tiltY = p.random(-p.HALF_PI * 0.4, p.HALF_PI * 0.4)

		geometry = p.buildGeometry(() => {
			const size = 2000
			p.strokeWeight(1)
			p.stroke(130)
			p.fill(80)
			p.box(size, size, 5)

			const sub = 8
			const ss = size / sub
			const dx = size * 0.5 - ss * 0.5
			const dy = size * 0.5 - ss * 0.5
			for (let j = 0; j < sub; j++) {
				for (let i = 0; i < sub; i++) {
					p.push()
					p.translate(i * ss - dx, j * ss - dy, 3)
					p.box(ss * 0.95, ss * 0.95, 1)
					manzana(ss * 0.9)
					p.pop()
				}
			}
		})

		// Motion only, after every draw of the still
		direction = p.random(1) < 0.5 ? -1 : 1
		swing = p.random(0.1, 0.25)
		swingPhase = p.random(p.TWO_PI)
	}

	// A block split into lots, each with one building
	const manzana = (s: number): void => {
		const pp = p.floor(p.random(1, p.random(1, p.random(10, 50))))

		const rects: Rect[] = [{ x: 0, y: 0, w: s, h: s }]
		const sub = p.floor(p.random(1, 8))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			const mw = p.random(0.3, 0.7)
			const mh = p.random(0.3, 0.7)
			const w = r.w * 0.5
			const h = r.h * 0.5
			const w1 = r.w * mw
			const h1 = r.h * mh
			const w2 = r.w * (1 - mw)
			const h2 = r.h * (1 - mh)
			rects.push({ x: r.x - w + w1 * 0.5, y: r.y - h + h1 * 0.5, w: w1, h: h1 })
			rects.push({ x: r.x + w - w2 * 0.5, y: r.y - h + h1 * 0.5, w: w2, h: h1 })
			rects.push({ x: r.x + w - w2 * 0.5, y: r.y + h - h2 * 0.5, w: w2, h: h2 })
			rects.push({ x: r.x - w + w1 * 0.5, y: r.y + h - h2 * 0.5, w: w1, h: h2 })
			rects.splice(ind, 1)
		}

		for (const r of rects) {
			p.push()
			p.translate(r.x, r.y)
			edi(r.w, r.h, s * p.random(pp * 0.1, pp * 0.12), pp)
			p.pop()
		}
	}

	// A building: stacked floor slabs, a core, and vertical and horizontal fins
	const edi = (w: number, h: number, d: number, pis: number): void => {
		const dd = d / pis

		p.fill(0)
		for (let i = 0; i < pis; i++) {
			p.translate(0, 0, dd)
			p.box(w, h, dd * 0.12)
		}

		p.translate(0, 0, -d * 0.5)
		p.box(w * p.random(0.94, 1), h * p.random(0.94, 1), d)

		const cw = p.floor(p.random(2, 10))
		const ww = w / cw
		for (let i = 0; i < cw; i++) {
			p.push()
			p.translate((i - cw * 0.5 + 0.5) * ww, 0, 0)
			p.box(ww * 0.1, h * 0.99, d - 4)
			p.pop()
		}

		const ch = p.floor(p.random(2, 10))
		const hh = h / ch
		for (let i = 0; i < ch; i++) {
			p.push()
			p.translate(0, (i - ch * 0.5 + 0.5) * hh, 0)
			p.box(w * 0.99, hh * 0.1, d - 4)
			p.pop()
		}
	}

	p.draw = (): void => {
		if (!geometry) return
		const loop = loopPhase(p)

		p.background(0)
		const cameraZ = 480 / p.tan(fov / 2)
		p.camera(0, 0, EYE_Z, 0, 0, 0, 0, 1, 0)
		p.perspective(fov, p.width / p.height, cameraZ / 100, cameraZ * 1000)

		p.push()
		p.translate(0, 0, depth)
		p.rotateX(
			tiltX + (Math.sin(loop + swingPhase) - Math.sin(swingPhase)) * swing,
		)
		p.rotateY(tiltY)
		p.rotateZ(direction * loop)
		// The geometry keeps its fills, not its single stroke color
		p.strokeWeight(1)
		p.stroke(130)
		p.model(geometry)
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "citys/citys_motion",
	})
}

new p5(sketch)
