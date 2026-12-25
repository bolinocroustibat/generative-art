import p5 from "p5"
import { kaiovodo } from "./kaiovodo.ts"

// kaiovodo01 (2015): the 851 x 315 banner version, without a frame
const sketch = kaiovodo({
	baseWidth: 851,
	baseHeight: 315,
	frame: false,
	algorithmName: "kaiovodo",
})

new p5(sketch)
