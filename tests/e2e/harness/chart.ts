/**
 * Stands in for `chart.js/auto` in the bundle of the E2E harness (see rollup.config.js), so that the chart of a demo
 * is constructed with the options of the running test on top of its own.
 */
import type { ChartConfiguration } from "chart.js";
import { Chart as ChartJS, registerables } from "chart.js";

ChartJS.register(...registerables);

export * from "chart.js";

/** Set by `setupChart()` before it creates the chart of a demo. */
export const test = {} as { options: TestChartSetupOptions };

export const Chart = new Proxy(ChartJS, {
	construct(target, [canvas, config]: [HTMLCanvasElement, ChartConfiguration]) {
		const {
			draggableAxis,
			disablePlugin,
			magnetImplSerialized,
			roundingPrecision,
		} = test.options;
		const options = (config.options ??= {});
		const plugins = (options.plugins ??= {});

		options.animation = false;
		plugins.dragData = disablePlugin
			? false
			: {
					// the plugin is tested with callbacks, unless the demo has its own
					onDragStart() {},
					onDrag() {},
					onDragEnd() {},
					...(typeof plugins.dragData === "object" ? plugins.dragData : {}),
					dragX: draggableAxis !== "y",
					dragY: draggableAxis !== "x",
					round: roundingPrecision,
					showTooltip: true,
					magnet: magnetImplSerialized
						? // the test serialized its function to pass it to the page
							{ to: new Function(`return ${magnetImplSerialized}`)() }
						: undefined,
				};

		return new target(canvas, config);
	},
});

export default Chart;
