import type { ChartType } from "chart.js";
import type { Chart } from "chart.js";

import ChartJSDragDataPlugin from "../plugin";
import type {
	DragDataEvent,
	DragDataState,
	OptionalPluginConfiguration,
} from "../types";
import { checkDraggingConfiguration } from "../util/checkDraggingConfiguration";
import { calcCartesian, calcRadialLinear } from "./calc";
import { calcArc, isArcChartType } from "./calc/arc";
import { updatePolarBoundary } from "./calc/polarBoundary";
import { getMagnet } from "./getMagnet";
import {
	getBarValue,
	getCoordinateKeys,
	getValueAxisKey,
	isObjectDataPoint,
	setObjectKey,
} from "./objectKey";
import { resolveReplacementValue } from "./resolveReplacementValue";
import { resolveRound } from "./resolveRound";
import { roundValue } from "./roundValue";

/** @internal */
export function updateData<TType extends ChartType>(
	event: DragDataEvent,
	chartInstance: Chart<TType>,
	state: DragDataState | undefined = ChartJSDragDataPlugin.statesStore.get(
		chartInstance.id,
	),
) {
	if (!state) return;

	const pluginOptions = chartInstance.options?.plugins
		?.dragData as OptionalPluginConfiguration<TType>;

	const callback = pluginOptions?.onDrag;

	if (state.element) {
		state.curDatasetIndex = state.element.datasetIndex;
		state.curIndex = state.element.index;

		state.isDragging = true;

		if (state.boundaryDrag) {
			updatePolarBoundary(event, chartInstance, state);
			return;
		}

		let dataPoint =
			chartInstance.data.datasets[state.curDatasetIndex].data[state.curIndex]!;

		const draggingConfiguration = checkDraggingConfiguration(
			chartInstance,
			state.curDatasetIndex,
			state.curIndex,
		);

		if (isArcChartType(state.type)) {
			dataPoint = calcArc(
				event,
				chartInstance,
				state.curDatasetIndex,
				state.curIndex,
				state,
			)!;
		} else if (state.type === "radar" || state.type === "polarArea") {
			const value = calcRadialLinear(
				event,
				chartInstance,
				state.curIndex,
				state.rAxisID,
				state,
			);

			dataPoint = isObjectDataPoint(dataPoint)
				? setObjectKey(dataPoint, getCoordinateKeys(state)[0], value)
				: value;
		} else if (state.stacked && !state.floatingBar) {
			// (floating bars are dragged by their own values, as on scales that are not stacked)
			let cursorPos = calcCartesian(
				event,
				chartInstance,
				dataPoint,
				draggingConfiguration,
				state,
			);
			const value = roundValue(
				(getBarValue(state, cursorPos) as number) - state.initValue,
				resolveRound(
					// as everywhere else, `round` is read from the options of the chart, not from `Chart.defaults`
					(
						chartInstance.config.options?.plugins
							?.dragData as OptionalPluginConfiguration<TType>
					)?.round,
					// the value axis: horizontal for horizontal (indexAxis: "y") bars
					state.valueAxis === "x" ? "x" : "y",
				),
			);

			dataPoint = isObjectDataPoint(cursorPos)
				? setObjectKey(cursorPos, getValueAxisKey(state), value)
				: value;
		} else {
			dataPoint = calcCartesian(
				event,
				chartInstance,
				dataPoint,
				draggingConfiguration,
				state,
			);
		}

		// optionally, snap the value to the magnet already during the drag (it is applied on drag end anyway)
		const magnet = getMagnet(chartInstance);
		if (magnet?.applyDuringDrag && typeof magnet.to === "function") {
			// a `to` that returns nothing leaves the value as it is
			dataPoint = magnet.to(dataPoint) ?? dataPoint;
		}

		const result =
			typeof callback === "function"
				? callback(event, state.curDatasetIndex, state.curIndex, dataPoint)
				: undefined;

		// onDrag may have ended the drag, by disabling dragging or destroying the chart
		if (result !== false && state.element) {
			// a value returned by onDrag is stored as is: it is not rounded, clipped or snapped
			chartInstance.data.datasets[state.curDatasetIndex].data[state.curIndex] =
				resolveReplacementValue(result, dataPoint, getCoordinateKeys(state));
			chartInstance.update("none");
		}
	}
}
