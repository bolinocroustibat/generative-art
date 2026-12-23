import type p5 from "p5"

// Turns a Processing texture shader (filter(PShader)) into a p5 filter shader.
// Keep the sketch's own GLSL next to its port and import it with "?raw":
//   import postSource from "./post.frag?raw"
//   post = createProcessingFilter(p, postSource)
//   applyProcessingFilter(p, post)
//
// Renamed: texture -> tex0, texOffset -> texelSize, vertTexCoord -> vTexCoord,
// vertColor -> white. A "resolution" uniform gets the canvas size.
// WebGL GLSL is stricter than Processing's: write float literals as 200.0, not 200.
export const toFilterShaderSource = (source: string): string => {
	let glsl = source
		.replace(/^\s*#define\s+PROCESSING_\w+\s*$/gm, "")
		.replace(
			/^\s*uniform\s+sampler2D\s+texture\s*;\s*$/m,
			"uniform sampler2D tex0;",
		)
		.replace(
			/^\s*uniform\s+vec2\s+texOffset\s*;\s*$/m,
			"uniform vec2 texelSize;",
		)
		.replace(
			/^\s*varying\s+vec4\s+vertTexCoord\s*;\s*$/m,
			"varying vec2 vTexCoord;",
		)
		.replace(/^\s*varying\s+vec4\s+vertColor\s*;\s*$/m, "")
		.replace(/\bvertTexCoord\.(st|xy)\b/g, "vTexCoord")
		.replace(/\bvertTexCoord\.(s|x)\b/g, "vTexCoord.x")
		.replace(/\bvertTexCoord\.(t|y)\b/g, "vTexCoord.y")
		.replace(/\bvertTexCoord\b/g, "vec4(vTexCoord, 0.0, 1.0)")
		.replace(/\bvertColor\b/g, "vec4(1.0)")
		.replace(/\btexOffset\b/g, "texelSize")
		.replace(/\btexture\b(?!\s*\()/g, "tex0")
	if (!/precision\s+\w+\s+float/.test(glsl)) {
		glsl = `precision highp float;\n${glsl}`
	}
	if (!/uniform\s+vec2\s+texelSize/.test(glsl)) {
		glsl = glsl.replace(
			/(precision\s+\w+\s+float\s*;)/,
			"$1\nuniform vec2 texelSize;",
		)
	}
	return glsl
}

export const createProcessingFilter = (p: p5, source: string): p5.Shader => {
	return p.createFilterShader(toFilterShaderSource(source))
}

// Sets the uniforms, then applies the shader to the whole canvas, like filter(shader).
export const applyProcessingFilter = (
	p: p5,
	shader: p5.Shader,
	uniforms: Record<string, number | number[] | boolean> = {},
): void => {
	shader.setUniform("resolution", [p.width, p.height])
	for (const [name, value] of Object.entries(uniforms)) {
		shader.setUniform(name, value)
	}
	p.filter(shader)
}
