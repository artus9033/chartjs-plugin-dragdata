import type { Chart, ChartType } from "chart.js";

import type { ChartDataItemType } from "../types";
import { getMagnet } from "./getMagnet";

/**
 * Updates values to the nearest values
 * @param chartInstance the chart instance
 * @param datasetIndex the dataset index
 * @param index the data point index
 * @returns value after applying magnet or unchanged if not magnet is configured
 *
 * @internal
 */
export function applyMagnet<TType extends ChartType>(
	chartInstance: Chart<TType>,
	datasetIndex: number,
	index: number,
): ChartDataItemType<TType> {
	const magnet = getMagnet(chartInstance);
	const data = chartInstance.data.datasets[datasetIndex].data[index];

	if (typeof magnet?.to !== "function") return data;

	chartInstance.data.datasets[datasetIndex].data[index] = magnet.to(data);
	chartInstance.update("none");

	return chartInstance.data.datasets[datasetIndex].data[index];
}
