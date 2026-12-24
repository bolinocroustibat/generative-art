#ifdef GL_ES
precision highp float;
precision mediump int;
#endif

uniform sampler2D tex0;
uniform vec2 texelSize;
uniform vec2 direction;
uniform sampler2D mask;

varying vec2 vTexCoord;

// Thirteen-tap gaussian blur along direction
vec4 blur13(sampler2D image, vec2 st, vec2 dir) {
    vec4 color = vec4(0.0);
    vec2 off1 = vec2(1.411764705882353) * dir;
    vec2 off2 = vec2(3.2941176470588234) * dir;
    vec2 off3 = vec2(5.176470588235294) * dir;
    color += texture2D(image, st) * 0.1964825501511404;
    color += texture2D(image, st + off1) * 0.2969069646728344;
    color += texture2D(image, st - off1) * 0.2969069646728344;
    color += texture2D(image, st + off2) * 0.09447039785044732;
    color += texture2D(image, st - off2) * 0.09447039785044732;
    color += texture2D(image, st + off3) * 0.010381362401148057;
    color += texture2D(image, st - off3) * 0.010381362401148057;
    return color;
}

// Each channel is blurred by the matching channel of the mask, read from its top-left quarter
void main(void) {
    vec2 st = vTexCoord;
    vec4 mrgb = texture2D(mask, st * 0.5);
    float r = blur13(tex0, st, direction * mrgb.r).r;
    float g = blur13(tex0, st, direction * mrgb.g).g;
    float b = blur13(tex0, st, direction * mrgb.b).b;
    gl_FragColor = vec4(r, g, b, 1.0);
}
