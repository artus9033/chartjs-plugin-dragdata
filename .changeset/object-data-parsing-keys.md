---
"chartjs-plugin-dragdata": major
---

Object data points are dragged under the keys of the Chart.js `parsing` option, including nested keys, the `{ r }` objects of radar and polar area charts and object floating and stacked bars. They keep their other properties and are no longer replaced by a number, so the callbacks and `magnet.to` receive the object: see [What's new in v3](https://artus9033.github.io/chartjs-plugin-dragdata/guide/whats-new-in-v3#object-data-points-with-custom-keys-stay-objects).
