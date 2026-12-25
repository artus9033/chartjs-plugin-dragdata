---
"chartjs-plugin-dragdata": patch
---

Disabling dragging during a drag, in `onDrag` for example, now cancels the drag: the point stays where it is and `onDragEnd` is not called.
