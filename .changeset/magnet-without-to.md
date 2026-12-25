---
"chartjs-plugin-dragdata": patch
---

A `magnet` without a `to` function is now ignored. `onDragEnd` used to receive `null` instead of the dragged value.
