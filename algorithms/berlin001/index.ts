import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SPACE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const getColor = (v: number): p5.Color => {
		const value = Math.abs(v) % colors.length
		const c1 = p.color(colors[Math.trunc(value) % colors.length])
		const c2 = p.color(colors[Math.trunc(value + 1) % colors.length])
		return p.lerpColor(c1, c2, (value % 1) ** 2)
	}

	const fillA = (c: string, alpha: number): void => {
		const col = p.color(c)
		col.setAlpha(alpha)
		p.fill(col)
	}

	// Ring from diameter s1 to s2 fading from alp1 to alp2
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		a1: number,
		a2: number,
		col: string,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const cc = Math.trunc(Math.max(2, Math.PI * (Math.max(s1, s2) * 0.1) ** 2))
		p.beginShape(p.QUADS)
		for (let i = 0; i < cc; i++) {
			const ang1 = p.map(i, 0, cc, a1, a2)
			const ang2 = p.map(i + 1, 0, cc, a1, a2)
			fillA(col, alp1)
			p.vertex(x + p.cos(ang1) * r1, y + p.sin(ang1) * r1)
			p.vertex(x + p.cos(ang2) * r1, y + p.sin(ang2) * r1)
			fillA(col, alp2)
			p.vertex(x + p.cos(ang2) * r2, y + p.sin(ang2) * r2)
			p.vertex(x + p.cos(ang1) * r2, y + p.sin(ang1) * r2)
		}
		p.endShape()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(getColor(p.random(colors.length)))

		// Perspective camera with a 60 degree field of view looking at the canvas plane
		const cameraZ = p.height / 2 / p.tan(p.PI / 6)
		p.perspective(p.PI / 3, p.width / p.height, cameraZ / 10, cameraZ * 10)
		p.camera(0, 0, cameraZ, 0, 0, 0, 0, 1, 0)

		const k = p.max(p.width, p.height) / SPACE
		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		p.translate((p.width - SPACE * k) / 2, (p.height - SPACE * k) / 2)
		p.scale(k)
		const width = SPACE
		const height = SPACE

		// Flat layers: drawn in order, the depth buffer is cleared before the flowers
		p.stroke(255, 20)
		for (let j = 0; j <= height; j += 20) {
			for (let i = 0; i <= width; i += 20) {
				p.noFill()
				p.rect(i, j, 20, 20)
				p.fill(rcol())
				p.rect(i + 9, j + 9, 2, 2)
			}
		}

		p.noStroke()
		for (let i = 0; i < 70; i++) {
			let xx = p.random(width)
			let yy = p.random(height)
			const ss = p.random(120, 240) * p.random(0.5, 2)
			xx -= xx % 20
			yy -= yy % 20
			fillA(rcol(), p.random(20, 180))
			p.ellipse(xx, yy, ss, ss)
			p.fill(rcol())
			p.ellipse(xx, yy, ss * 0.2, ss * 0.2)
		}

		for (let i = 0; i < 220; i++) {
			let xx = p.random(width)
			let yy = p.random(height)
			const ss = 20
			xx -= xx % ss
			yy -= yy % ss
			arc2(
				xx,
				yy,
				ss - 2,
				p.random(ss - 2, ss * 2),
				0,
				p.TWO_PI,
				rcol(),
				p.random(0, 50),
				0,
			)
			p.fill(rcol())
			p.ellipse(xx, yy, ss - 2, ss - 2)
			p.fill(rcol())
			p.ellipse(xx, yy, ss * 0.4, ss * 0.4)
		}

		p.clearDepth()

		// Tilted flowers of rotating petals, with a halo pushed back in depth
		for (let i = 0; i < 40; i++) {
			let xx = p.random(width)
			let yy = p.random(height)
			xx -= xx % 40
			yy -= yy % 40

			const cc = Math.trunc(p.random(6, p.random(12, 42)))
			const da = p.TWO_PI / cc
			const hi = p.random(60, 180) * p.random(0.1, 1)
			const ss = hi > 20 ? p.random(20, hi) : 20
			p.push()
			p.translate(xx, yy, -120)
			const outer = p.random(ss * 1.5, ss * 3)
			arc2(xx, yy, ss - 2, outer, 0, p.TWO_PI, rcol(), p.random(80, 150), 0)
			p.pop()

			p.push()
			p.translate(xx, yy)
			p.rotateZ(p.random(p.TWO_PI))
			const maxRot = p.random(0.1, 0.3)
			p.rotateX(p.HALF_PI * p.random(-maxRot, maxRot))
			p.rotateY(p.HALF_PI * p.random(-maxRot, maxRot))
			let col = rcol()
			let ant = rcol()
			for (let n = 0; n < 5; n++) {
				const s2 = n * ss
				for (let j = 0; j < cc; j++) {
					ant = col
					while (ant === col && colors.length > 1) col = rcol()
					p.fill(col)
					p.rotateZ(da)
					p.push()
					p.rotateX(0.1)
					p.rotateZ(p.HALF_PI)
					p.ellipse(ss * 0.6 * s2, 0, ss * s2, ss * 0.6 * s2, 64)
					p.pop()
				}
			}
			p.pop()
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "berlin001",
	})
}

new p5(sketch)
