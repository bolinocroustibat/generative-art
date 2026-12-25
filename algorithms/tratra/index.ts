import p5 from "p5"
import { tratraSketch } from "../../helpers/tratra.ts"

const sketch = tratraSketch({ name: "tratra", colorMode: "cluster" })

new p5(sketch)
