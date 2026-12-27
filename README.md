# chartjs-plugin-dragdata

[![npm version](https://img.shields.io/npm/v/chartjs-plugin-dragdata/latest)](https://www.npmjs.com/package/chartjs-plugin-dragdata)
[![npm downloads](https://img.shields.io/npm/dm/chartjs-plugin-dragdata)](https://www.npmjs.com/package/chartjs-plugin-dragdata)
[![release](https://img.shields.io/github/v/release/artus9033/chartjs-plugin-dragdata?include_prereleases)](https://github.com/artus9033/chartjs-plugin-dragdata/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/artus9033/chartjs-plugin-dragdata/ci.yml)](https://github.com/artus9033/chartjs-plugin-dragdata/actions/workflows/ci.yml)
[![codecov](https://codecov.io/gh/artus9033/chartjs-plugin-dragdata/graph/badge.svg?token=TDRWG9LKG4)](https://codecov.io/gh/artus9033/chartjs-plugin-dragdata)
[![minzipped size](https://img.shields.io/bundlephobia/minzip/chartjs-plugin-dragdata)](https://bundlephobia.com/package/chartjs-plugin-dragdata)
[![Awesome](https://awesome.re/badge-flat2.svg)](https://github.com/chartjs/awesome#plugins)

A [Chart.js](https://www.chartjs.org/) plugin that lets users change the values of a chart by dragging its data points, with a mouse or a finger.

[![A line chart whose points are being dragged](https://user-images.githubusercontent.com/20703207/77322131-8a47f800-6d13-11ea-9ca8-b9fc7f820e85.gif)](https://artus9033.github.io/chartjs-plugin-dragdata/demos/)

**[Try the live demos](https://artus9033.github.io/chartjs-plugin-dragdata/demos/)**

## Installation

Version 3 is a release candidate, published under the `rc` tag:

```bash
npm install chartjs-plugin-dragdata@rc
```

Or load it from a CDN, after Chart.js:

```html
<script src="https://cdn.jsdelivr.net/npm/chartjs-plugin-dragdata@rc/dist/chartjs-plugin-dragdata.min.js"></script>
<script>
	Chart.register(ChartJSDragDataPlugin);
</script>
```

## Quick start

Register the plugin once and set `options.plugins.dragData` in a chart, to `true` or to an options object. The points of that chart can then be dragged along the y-axis.

```js
import Chart from "chart.js/auto";
import ChartJSDragDataPlugin from "chartjs-plugin-dragdata";

Chart.register(ChartJSDragDataPlugin);

new Chart(document.getElementById("chart"), {
	type: "line",
	data: {
		labels: ["Red", "Blue", "Yellow"],
		datasets: [{ label: "Votes", data: [12, 19, 3] }],
	},
	options: {
		scales: { y: { min: 0, max: 25 } },
		plugins: {
			dragData: {
				round: 1,
				onDragEnd: (event, datasetIndex, index, value) => {
					console.log(index, value);
				},
			},
		},
	},
});
```

## Documentation

- [Guide](https://artus9033.github.io/chartjs-plugin-dragdata/guide/getting-started): configuration, callbacks, chart types, React and Vue
- [Demos](https://artus9033.github.io/chartjs-plugin-dragdata/demos/): every supported chart type, live, with its source
- [API reference](https://artus9033.github.io/chartjs-plugin-dragdata/api/)
- [Changelog](CHANGELOG.md)

## Chart.js compatibility

| Chart.js            | chartjs-plugin-dragdata                                                                                 |
| ------------------- | ------------------------------------------------------------------------------------------------------- |
| 4.x, 3.9.1 or later | 2.3 or later                                                                                            |
| 3.x                 | 2.0 – 2.2                                                                                               |
| 2.4 – 2.9           | 1.x, documented on the [v2 branch](https://github.com/artus9033/chartjs-plugin-dragdata/tree/v2#readme) |

## Contributing

Issues and pull requests are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)

The drag gesture handling implementation is based on [d3-drag](https://github.com/d3/d3-drag), licensed under the [ISC license](https://github.com/d3/d3-drag/blob/main/LICENSE).
