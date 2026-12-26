import p5 from "p5"
import { createCaritas } from "../../helpers/caritas.ts"

const sketch = createCaritas(2, "caritas_mosaic")

new p5(sketch)
