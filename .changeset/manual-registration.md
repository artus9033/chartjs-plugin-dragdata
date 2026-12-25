---
"chartjs-plugin-dragdata": major
---

The plugin no longer registers itself on import: call `Chart.register(ChartJSDragDataPlugin)`, or pass it in the `plugins` of a chart. See [What's new in v3](https://artus9033.github.io/chartjs-plugin-dragdata/guide/whats-new-in-v3#the-plugin-has-to-be-registered).
