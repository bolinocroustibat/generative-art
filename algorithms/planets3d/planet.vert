// displaceVert.glsl as a p5 shader hook: pushes each vertex of the unit sphere out
// along its normal by the brightness of the displacement map (mixed between the
// current and next planet while they morph)
(Vertex inputs) {
	vec4 dv = mix(TEXTURE(displacementMap0, inputs.texCoord), TEXTURE(displacementMap1, inputs.texCoord), mixValue);
	float df = 0.30 * dv.r + 0.59 * dv.g + 0.11 * dv.b;
	inputs.position += inputs.normal * df * displaceStrength;
	return inputs;
}
