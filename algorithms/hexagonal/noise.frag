precision mediump float;

varying vec4 vertColor;

uniform float displace;

float rand(vec2 co){
    return fract(sin(dot(co.xy ,vec2(12.9898,78.233))) * 43758.5453);
}

void main() {
    vec4 color = vertColor;
    float noi = pow((1.0-pow(rand((gl_FragCoord.xy+displace)*0.001), 0.7)), 0.8);
    color.rgb += noi*0.1;
    color.a = pow(vertColor.a, 1.8)*(0.7-noi*0.4);

    // p5 blends premultiplied colors
    gl_FragColor = vec4(color.rgb * color.a, color.a);
}
