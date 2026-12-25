import p5 from "p5"
import { tratraSketch } from "../../helpers/tratra.ts"

const sketch = tratraSketch({ name: "tratrab", colorMode: "scattered" })

new p5(sketch)
