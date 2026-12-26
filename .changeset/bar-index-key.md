---
"chartjs-plugin-dragdata": patch
---

Dragging a bar no longer overwrites the index key of an object data point, such as the `y` of a horizontal `{ x, y }` bar, with the index of a category.
