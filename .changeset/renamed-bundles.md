---
"chartjs-plugin-dragdata": major
---

`dist/chartjs-plugin-dragdata.js` is now a CommonJS bundle instead of UMD, the ES module bundle is renamed to `dist/chartjs-plugin-dragdata.mjs`, the `ChartJSDragDataPlugin` global of the `<script>` bundle is the plugin itself, and `package.json` no longer has a `browser` field. See [What's new in v3](https://artus9033.github.io/chartjs-plugin-dragdata/guide/whats-new-in-v3#the-bundles-are-renamed).
