// displaceFrag.glsl and textureMixFrag.glsl as a p5 shader hook: the color map,
// mixed between the current and next planet, lit by p5's lights
(Inputs inputs) {
	vec4 col = mix(TEXTURE(colorMap0, inputs.texCoord), TEXTURE(colorMap1, inputs.texCoord), mixValue);
	inputs.color = col;
	inputs.ambientMaterial = col.rgb;
	return inputs;
}
