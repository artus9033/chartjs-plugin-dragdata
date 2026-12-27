import type { ChartType } from "chart.js";
import type { Chart } from "chart.js";

import ChartJSDragDataPlugin from "../plugin";
import type {
	DragDataEvent,
	DragDataState,
	OptionalPluginConfiguration,
} from "../types";
import { applyMagnet } from "./applyMagnet";
import { getCoordinateKeys } from "./objectKey";
import { resolveReplacementValue } from "./resolveReplacementValue";

/** @internal */
export function dragEndCallback<TType extends ChartType>(
	event: DragDataEvent,
	chartInstance: Chart<TType>,
	state: DragDataState | undefined = ChartJSDragDataPlugin.statesStore.get(
		chartInstance.id,
	),
) {
	if (!state) return;

	const callback = (
		chartInstance.options?.plugins
			?.dragData as OptionalPluginConfiguration<TType>
	)?.onDragEnd;

	state.curIndex = undefined;
	state.isDragging = false;

	// re-enable the tooltip animation
	if (chartInstance.config.options?.plugins?.tooltip) {
		chartInstance.config.options.plugins.tooltip.animation =
			state.eventSettings;
		chartInstance.update("none");
	}

	if (!state.element) {
		return;
	}

	if (state.boundaryDrag) {
		const { datasetIndex, leftIndex, rightIndex, angles } = state.boundaryDrag;
		state.boundaryDrag = undefined;

		return (
			chartInstance.options?.plugins
				?.dragData as OptionalPluginConfiguration<TType>
		)?.onBoundaryDragEnd?.(event, datasetIndex, leftIndex, rightIndex, [
			angles[leftIndex],
			angles[rightIndex],
		]);
	}

	const datasetIndex = state.element.datasetIndex;
	const index = state.element.index;
	const value = applyMagnet(chartInstance, datasetIndex, index);

	if (typeof callback === "function") {
		const result = callback(event, datasetIndex, index, value);
		// a value returned by onDragEnd is final: the magnet has been applied already
		const finalValue = resolveReplacementValue(
			result,
			value,
			getCoordinateKeys(state),
		);

		// onDragEnd may have destroyed the chart, which then has no context to draw on
		if (finalValue !== value && chartInstance.ctx) {
			chartInstance.data.datasets[datasetIndex].data[index] = finalValue;
			chartInstance.update("none");
		}

		return result;
	}
}
