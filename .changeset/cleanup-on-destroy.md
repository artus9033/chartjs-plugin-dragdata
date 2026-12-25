---
"chartjs-plugin-dragdata": patch
---

When a chart is destroyed, the plugin removes its listeners from the canvas and restores the `touch-action` style of the canvas.
