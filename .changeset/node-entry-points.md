---
"chartjs-plugin-dragdata": patch
---

In Node.js, `import` now loads the package as an ES module (with Chart.js 4, as Chart.js 3 cannot be imported there) and `require()` gets the same exports. Its typings resolve with the `node16` module resolution of TypeScript.
