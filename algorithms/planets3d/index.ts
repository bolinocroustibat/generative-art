import p5 from "p5"
import {
	applyProcessingFilter,
	createProcessingFilter,
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import planetFrag from "./planet.frag?raw"
import planetVert from "./planet.vert?raw"
import postSource from "./post.frag?raw"

// Processing sketch was 800 x 600 (P3D)
const BASE_H = 600
const TEX_W = 1024
const TEX_H = 512
const TIME_CHANGE = 10

type Rgb = [number, number, number]

type Planet = { tam: number; texture: p5.Image; normals: p5.Image }

// Processing HSB with every channel on 0-256 (out-of-range values clamp)
const hsb = (h: number, s: number, b: number): Rgb => {
	const clamp = (v: number): number => Math.min(Math.max(v, 0), 256) / 256
	const hh = clamp(h) * 6
	const ss = clamp(s)
	const v = clamp(b) * 255
	const i = Math.floor(hh) % 6
	const f = hh - Math.floor(hh)
	const pp = v * (1 - ss)
	const q = v * (1 - ss * f)
	const t = v * (1 - ss * (1 - f))
	const table: Rgb[] = [
		[v, t, pp],
		[q, v, pp],
		[pp, v, t],
		[pp, q, v],
		[t, pp, v],
		[v, pp, q],
	]
	return table[i]
}

// Processing's lerpColor clamps the amount
const lerpRgb = (a: Rgb, b: Rgb, t: number): Rgb => {
	const k = Math.min(Math.max(t, 0), 1)
	return [
		a[0] + (b[0] - a[0]) * k,
		a[1] + (b[1] - a[1]) * k,
		a[2] + (b[2] - a[2]) * k,
	]
}

// planets3d (2015): a noise planet with oceans, displaced in relief, turning under a
// red point light and a white directional light that follow the mouse, through a soft
// scanlined post pass. Any key morphs it into the next planet. The displacement and
// texture-mix shaders become p5 shader hooks; without a mouse a wandering virtual
// cursor moves the lights.
const sketch = (p: p5) => {
	let planet: Planet
	let nextPlanet: Planet
	let material: p5.Shader
	let post: p5.Shader
	let ready = false
	let time = 0
	let mouseMoved = false

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		material = p.baseMaterialShader().modify({
			uniforms: {
				"sampler2D colorMap0": null,
				"sampler2D colorMap1": null,
				"sampler2D displacementMap0": null,
				"sampler2D displacementMap1": null,
				"float mixValue": 0,
				"float displaceStrength": 0.2,
			},
			"Vertex getObjectInputs": planetVert,
			"Inputs getPixelInputs": planetFrag,
		})
		post = createProcessingFilter(p, postSource)
		planet = newPlanet()
		nextPlanet = newPlanet()
		ready = true
	}

	p.mouseMoved = (): void => {
		mouseMoved = true
	}

	const newPlanet = (): Planet => {
		const c = p.floor(p.random(256))
		const cwater = hsb((c + 128) % 256, p.random(200), p.random(50, 100))
		const c1 = hsb(c, p.random(200, 255), p.random(200, 256))
		const c2 = hsb(c + p.random(-20, 20), p.random(120), p.random(10, 100))
		const white: Rgb = [255, 255, 255]
		const texture = p.createImage(TEX_W, TEX_H)
		const normals = p.createImage(TEX_W, TEX_H)
		texture.loadPixels()
		normals.loadPixels()
		p.noiseSeed(p.floor(p.random(9999999)))
		const det = p.random(0.01, 0.02)
		for (let j = 0; j < TEX_H; j++) {
			for (let i = 0; i < TEX_W; i++) {
				let n = p.noise(i * det + 100, j * det)
				// Blend into the start of the row so the seam wraps
				if (i > TEX_W * 0.9) {
					const mix = p.map(i, TEX_W * 0.9, TEX_W, 0, 1)
					n = p.lerp(n, p.noise((i - TEX_W) * det + 100, j * det), mix)
				}
				// Java's pow of a negative base is NaN, which every test below rejects
				n = (n * 2 - 1) ** 1.2
				let col: Rgb
				if (n < 1) {
					if (n < 0.01) {
						col = lerpRgb(cwater, c1, (n * 100) ** 1.5)
						n *= 10
					} else {
						n += 0.1
						col = lerpRgb(c1, c2, n)
					}
				} else {
					n = 0
					col = lerpRgb(cwater, white, (n - 1) / 5)
				}
				const k = (j * TEX_W + i) * 4
				texture.pixels[k] = col[0]
				texture.pixels[k + 1] = col[1]
				texture.pixels[k + 2] = col[2]
				texture.pixels[k + 3] = 255
				const g = 255 * n ** 1.2
				normals.pixels[k] = g
				normals.pixels[k + 1] = g
				normals.pixels[k + 2] = g
				normals.pixels[k + 3] = 255
			}
		}
		texture.updatePixels()
		normals.updatePixels()
		return { tam: p.random(180, 280), texture, normals }
	}

	const change = (): void => {
		if (time === 0) time = TIME_CHANGE
	}

	p.draw = (): void => {
		if (!ready) return
		const unit = p.height / BASE_H
		p.background(10)

		// The mouse, or a wandering virtual cursor until it moves
		const t = p.millis() * 0.0002
		const mx = mouseMoved ? p.mouseX : p.width * p.noise(t, 3)
		const my = mouseMoved ? p.mouseY : p.height * p.noise(t, 17)
		const dirX = (mx / p.width - 0.5) * 2
		const dirY = (my / p.height - 0.5) * 2
		p.pointLight(255, 80, 80, mx * 2 - p.width, my * 2 - p.height, 500 * unit)
		p.directionalLight(204, 204, 204, -dirX, -dirY, -1)
		p.ambientLight(14, 14, 34)

		p.noStroke()
		p.shader(material)
		const mixValue = time > 0 ? 1 - time / TIME_CHANGE : 0
		material.setUniform("colorMap0", planet.texture)
		material.setUniform("colorMap1", nextPlanet.texture)
		material.setUniform("displacementMap0", planet.normals)
		material.setUniform("displacementMap1", nextPlanet.normals)
		material.setUniform("mixValue", mixValue)
		material.setUniform("displaceStrength", 0.2)

		const tam =
			time > 0
				? p.map(time, TIME_CHANGE, 0, planet.tam, nextPlanet.tam)
				: planet.tam
		p.push()
		p.scale(unit)
		p.translate(0, 0, -300)
		p.rotateY((p.PI * p.frameCount) / 1000)
		p.scale(tam)
		p.sphere(1, 40, 40)
		p.pop()
		p.resetShader()

		if (time > 0) {
			time--
			if (time === 0) {
				planet = nextPlanet
				nextPlanet = newPlanet()
			}
		}

		applyProcessingFilter(p, post, {
			iResolution: [p.width, p.height],
			iGlobalTime: p.millis() / 1000,
		})
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: change,
		algorithmName: "planets3d",
	})
}

new p5(sketch)
