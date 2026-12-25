---
"chartjs-plugin-dragdata": major
---

`onDrag` and `onDragEnd` can return a data point of the same shape as the dragged one, which is stored instead of the dragged value, e.g. to stop a point at a limit. Such return values used to be ignored: see [What's new in v3](https://artus9033.github.io/chartjs-plugin-dragdata/guide/whats-new-in-v3#ondrag-and-ondragend-can-replace-the-value).
