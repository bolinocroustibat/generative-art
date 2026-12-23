precision mediump float;

varying vec4 vertColor;

float rand(vec2 co){
    return fract(sin(dot(co.xy ,vec2(12.9898,78.233))) * 43758.5453);
}

void main() {
    vec4 color = vertColor;
    color.a = vertColor.a*(0.001+pow(rand(gl_FragCoord.xy*0.001), 0.4));

    // p5 blends premultiplied colors
    gl_FragColor = vec4(color.rgb * color.a, color.a);
}
