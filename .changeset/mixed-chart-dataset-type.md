---
"chartjs-plugin-dragdata": patch
---

In a chart that mixes dataset types, a data point is dragged as the type of its dataset, not as the type of the chart. Stacked and floating bars of a `bar` dataset in a chart of another type are dragged as bars, and dragging a point of another dataset after a floating bar no longer fails.
