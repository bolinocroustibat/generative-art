import p5 from "p5"
import { kaiovodo } from "./kaiovodo.ts"

// kaiovodo00 (2015): the 3508 x 3508 print version, with a white frame
const sketch = kaiovodo({
	baseWidth: 3508,
	baseHeight: 3508,
	frame: true,
	algorithmName: "kaiovodo/kaiovodo00",
})

new p5(sketch)
