import type { Chart, ChartType } from "chart.js";

import type { OptionalPluginConfiguration } from "../types";

/**
 * Returns the magnet configuration of the chart.
 *
 * It is read from the raw config options on purpose: Chart.js treats functions accessed through the
 * resolved options (`chartInstance.options`) as scriptable options and invokes them.
 */
export function getMagnet<TType extends ChartType>(
	chartInstance: Chart<TType>,
) {
	return (
		chartInstance.config.options?.plugins
			?.dragData as OptionalPluginConfiguration<TType>
	)?.magnet;
}
