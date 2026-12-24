(vec4 color, vec2 texCoord) {
	// Brightens and thins the fill with a per-pixel hash
	vec2 co = (gl_FragCoord.xy + displace) * 0.001;
	float r = fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
	float noi = pow(1.0 - pow(r, 0.7), 0.8);
	float alpha = color.a;
	color.rgb += noi * 0.1;
	color.a = pow(alpha, 1.8) * (0.7 - noi * 0.4);
	return color;
}
