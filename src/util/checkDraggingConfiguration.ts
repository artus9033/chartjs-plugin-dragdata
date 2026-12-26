import type { BubbleDataPoint, ChartType, Point } from "chart.js";
import type { Chart } from "chart.js";

import ChartJSDragDataPlugin from "../plugin";
import type { DragDataState } from "../types";
import type {
	AxisDraggingOptions,
	OptionalPluginConfiguration,
} from "../types/Configuration";
import type { DraggingConfiguration } from "../types/DraggingConfiguration";

/** @internal */
export function checkDraggingConfiguration<TType extends ChartType>(
	chartInstance: Chart<TType>,
	datasetIndex: number,
	dataPointIndex: number,
	state: DragDataState | undefined = ChartJSDragDataPlugin.statesStore.get(
		chartInstance.id,
	),
): DraggingConfiguration {
	if (!state)
		return {
			chartDraggingDisabled: true,
			datasetDraggingDisabled: true,
			xAxisDraggingDisabled: true,
			yAxisDraggingDisabled: true,
			dataPointDraggingDisabled: true,
		};

	const dataset = chartInstance.data.datasets[datasetIndex];
	const dataPoint = dataset.data[dataPointIndex] as
		Point | BubbleDataPoint | null | undefined;
	const pluginOptions = chartInstance.config.options?.plugins
		?.dragData as OptionalPluginConfiguration<TType>;
	const scalesOptions = chartInstance.config.options?.scales;

	/** per-chart option */
	const chartDraggingDisabled =
		chartInstance.config.options?.plugins?.dragData === false;

	/** per-dataset option */
	const datasetDraggingDisabled =
		chartDraggingDisabled || dataset.dragData === false;

	/** per-data-point option */
	const dataPointDraggingDisabled =
		datasetDraggingDisabled || dataPoint?.dragData === false;

	/** the `dragX` / `dragY` option set in the data point's object, else in the dataset's object */
	const axisOverride = (axisOption: keyof AxisDraggingOptions) =>
		(dataPoint?.dragData as AxisDraggingOptions | undefined)?.[axisOption] ??
		(dataset.dragData as AxisDraggingOptions | undefined)?.[axisOption];

	/** x-axis option; dragging on the x-axis is disabled by default */
	const xAxisScaleOption = scalesOptions?.[state.xAxisID]?.dragData;
	const xAxisDraggingDisabled =
		datasetDraggingDisabled ||
		xAxisScaleOption === false ||
		!(
			axisOverride("dragX") ??
			(xAxisScaleOption === true || pluginOptions?.dragX === true)
		);

	/** y-axis option; dragging on the y-axis is enabled by default */
	const yAxisDraggingDisabled =
		datasetDraggingDisabled ||
		scalesOptions?.[state.yAxisID]?.dragData === false ||
		!(axisOverride("dragY") ?? pluginOptions?.dragY !== false);

	return {
		chartDraggingDisabled,
		datasetDraggingDisabled,
		xAxisDraggingDisabled,
		yAxisDraggingDisabled,
		dataPointDraggingDisabled,
	};
}
