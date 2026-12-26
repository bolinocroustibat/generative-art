import p5 from "p5"
import { createCaritas } from "../../helpers/caritas.ts"

const sketch = createCaritas(1, "caritas_frames")

new p5(sketch)
