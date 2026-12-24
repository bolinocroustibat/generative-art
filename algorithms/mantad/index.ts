import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import noiseHook from "./noiseFrag.frag?raw"

// Drawn in a 960 x 960 space centered on the origin, scaled to the short side of the canvas.
const SPACE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let noiseShader: p5.Shader

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		noiseShader = p.baseColorShader().modify({
			uniforms: { "float displace": 543 },
			"vec4 getFinalColor": noiseHook,
		})
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => p.color(getRandomColor(p, colors))

	const withAlpha = (c: p5.Color, alpha: number): p5.Color => {
		const out = p.color(c.toString())
		out.setAlpha(alpha)
		return out
	}

	const hex = (x: number, y: number, s: number): void => {
		const r = s * 0.5
		const da = p.TWO_PI / 3
		const dd = da * p.floor(p.random(0, 2))
		for (let i = 0; i < 3; i++) {
			const col = rcol()
			p.beginShape()
			p.fill(p.lerpColor(col, p.color(255), p.random(0.14)))
			p.vertex(x, y)
			p.fill(col)
			p.vertex(
				x + p.cos(da * (i - 0.5) + dd) * r,
				y + p.sin(da * (i - 0.5) + dd) * r,
			)
			p.vertex(x + p.cos(da * i + dd) * r, y + p.sin(da * i + dd) * r)
			p.vertex(
				x + p.cos(da * (i + 0.5) + dd) * r,
				y + p.sin(da * (i + 0.5) + dd) * r,
			)
			p.endShape()
		}
	}

	const hexShadow = (x: number, y: number, s: number): void => {
		const r = s * 0.5
		const da = p.TWO_PI / 6
		const a1 = da * p.floor(p.random(0, 7))
		const a2 = a1 + da
		const col = rcol()
		p.beginShape()
		p.fill(p.lerpColor(col, p.color(255), p.random(0.14)))
		p.vertex(x, y)
		p.fill(withAlpha(col, p.random(120, 220) * 0.4))
		p.vertex(x + p.cos(a1) * r, y + p.sin(a1) * r)
		p.vertex(x + p.cos(a2) * r, y + p.sin(a2) * r)
		p.fill(withAlpha(col, 0))
		const dx = p.cos(a1) * r * 6
		const dy = p.sin(a1) * r * 6
		p.vertex(x + p.cos(a2) * r + dx, y + p.sin(a2) * r + dy)
		p.vertex(x + p.cos(a1) * r + dx, y + p.sin(a1) * r + dy)
		p.endShape(p.CLOSE)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(rcol())
		p.push()
		p.scale(p.min(p.width, p.height) / SPACE)
		p.rotate(p.TWO_PI / 12)
		p.noStroke()

		const dd = 8
		const s3 = Math.sqrt(3)
		for (let i = 0; i < 180; i++) {
			const ss = (4 * p.floor(p.random(1, p.random(5, 14)))) / 1.3
			const ix = Math.trunc(p.random(-1, SPACE / dd) - (SPACE * 0.5) / dd + 1)
			const iy = Math.trunc(p.random(-1, SPACE / dd) - (SPACE * 0.5) / dd + 1)
			let xx = ix * dd * s3
			xx += (iy + 1) % 2 === 0 ? s3 * dd : (dd * s3) / 2
			const yy = (dd * 3.0 * iy) / 2

			p.shader(noiseShader)
			for (let k = 0; k < 6; k++) hexShadow(xx, yy, ss * 18)
			p.resetShader()
			p.blendMode(p.ADD)
			hex(xx, yy, ss * 4)
			p.random()
			p.blendMode(p.BLEND)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "mantad",
	})
}

new p5(sketch)
